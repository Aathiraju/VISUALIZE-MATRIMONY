"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { buildStoryProfile } from "@/lib/story-profile";
import { STORY_STYLE_EVENT, storyUrl } from "@/lib/story-style";

import { INTRO_REOPEN_KEY, IntroChoiceSheet, preloadIntroChoiceImages, OTP_VERIFIED_KEY } from "./intro-choice-sheet";

// Shows a register page one field at a time ("one question per screen").
//
// Every field stays mounted inside the same <form>, only the current one is
// visible. That keeps the existing field components working unchanged: caste
// still listens to religion / mother tongue, city to state, age to gender, and
// the whole page is still saved and submitted in one go by StepForm.
//
// Steps are found from the form itself: each distinct field `name`, in page
// order, is one step (or one [data-wz-group] wrapper, e.g. skin tone + avatar). Fields a component hides (income for "Not working", the
// gender question when "Myself" decides it, children for "Never married", the
// home-town state/city unless "No") are skipped automatically.
//
// Each step gets its own URL (?q=<field>) so the browser Back button goes to
// the previous question. Only the Next button (or Enter) moves forward.

type Props = {
  /** Header progress at the first and the last question of this page. */
  progressFrom: number;
  progressTo: number;
  /** e.g. "{pct}% Complete" */
  progressTemplate: string;
  nextLabel: string;
  submitLabel: string;
  backLabel: string;
  counterTemplate: string; // e.g. "Question {n} of {total}"
  /**
   * The counter runs across register/1 and register/2 ("Question 12 of 16"):
   * questions asked on earlier pages and still to come on later ones.
   */
  counterBefore?: number;
  counterAfter?: number;
  /**
   * Live video preview above the question (3/4 of the screen). `page` says
   * which saved answers this form replaces ("jodii:p1" / "jodii:p2"); `scenes`
   * maps a field name to the animation scene that shows it.
   */
  preview?: {
    page: "jodii:p1" | "jodii:p2";
    scenes: Record<string, string>;
    title: string;
    /** Questions shown without the video (it stays loaded, just hidden). */
    hideFor?: string[];
  };
  /** Step name after which the intro-style sheet is shown (the OTP step). */
  introChoiceAfter?: string;
  children: ReactNode;
};

type Step = { name: string; controls: HTMLElement[]; wrappers: HTMLElement[]; group: boolean };

const NAMED = "input[name]:not([type=hidden]), select[name], textarea[name]";

function controlsIn(el: Element): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(NAMED));
}

function nameOf(el: HTMLElement) {
  return (el as HTMLInputElement).name;
}

// Fields inside a [data-wz-group] wrapper are asked together on one screen.
function stepOf(el: HTMLElement) {
  return el.closest<HTMLElement>("[data-wz-group]")?.dataset.wzGroup ?? nameOf(el);
}

// A control is "shown by its component" unless the component hid its .field.
function isAvailable(el: HTMLElement) {
  const field = el.closest<HTMLElement>(".field");
  return !(field && field.hidden) && !(el as HTMLInputElement).disabled;
}

function readSteps(root: HTMLElement): Step[] {
  const steps: Step[] = [];
  const byName = new Map<string, Step>();
  for (const el of controlsIn(root)) {
    const name = stepOf(el);
    let step = byName.get(name);
    if (!step) {
      step = { name, controls: [], wrappers: [], group: name !== nameOf(el) };
      byName.set(name, step);
      steps.push(step);
    }
    step.controls.push(el);
  }
  for (const step of steps) {
    for (const el of step.controls) {
      // Climb to the largest ancestor that holds only this field, so its
      // label, error text and extras (e.g. the age warning) go with it.
      let w: HTMLElement = el;
      while (w.parentElement && w.parentElement !== root) {
        const p = w.parentElement;
        if (controlsIn(p).some((c) => stepOf(c) !== step.name)) break;
        w = p;
      }
      if (!step.wrappers.includes(w)) step.wrappers.push(w);
    }
  }
  return steps.filter((s) => s.controls.some(isAvailable));
}

// Silent check: checkValidity() would fire every field's `invalid` handler and
// show its error before the user has answered.
function isValid(c: HTMLElement) {
  return (c as HTMLInputElement).validity.valid;
}

function stepValid(step: Step) {
  return step.controls.every((c) => !isAvailable(c) || isValid(c));
}

function showErrors(step: Step) {
  // reportValidity fires each component's own `invalid` handler (inline
  // error messages); for radios one call covers the whole group.
  const bad = step.controls.find((c) => isAvailable(c) && !isValid(c));
  (bad as HTMLInputElement | undefined)?.reportValidity();
}

function urlStep() {
  return new URLSearchParams(window.location.search).get("q");
}

// Navigation API (Chrome / Edge / Android WebView; not every browser).
type NavEntry = { url: string | null; index: number };
type NavApi = { currentEntry: NavEntry | null; entries(): NavEntry[] };

// Is the previous history entry this page showing question `name`? Then Back
// can simply step back in history. Checked on the real entry list because
// Next.js rewrites history.state after a reload, which drops our marker.
// Returns undefined when the browser has no Navigation API.
function prevEntryIs(name: string, isFirst: boolean): boolean | undefined {
  const nav = (window as Window & { navigation?: NavApi }).navigation;
  const cur = nav?.currentEntry;
  if (!nav || !cur) return undefined;
  const url = nav.entries()[cur.index - 1]?.url;
  if (!url) return false;
  const u = new URL(url);
  if (u.origin !== window.location.origin || u.pathname !== window.location.pathname) return false;
  const q = u.searchParams.get("q");
  return q === name || (isFirst && q === null);
}

export function FieldWizard({
  progressFrom,
  progressTo,
  progressTemplate,
  nextLabel,
  submitLabel,
  backLabel,
  counterTemplate,
  counterBefore = 0,
  counterAfter = 0,
  preview,
  introChoiceAfter,
  children,
}: Props) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [current, setCurrent] = useState<string | null>(null);

  const index = Math.max(
    0,
    steps.findIndex((s) => s.name === current),
  );
  const step = steps[index];
  const isLast = index === steps.length - 1;

  // Re-read the steps whenever fields appear / disappear.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const refresh = () => setSteps(readSteps(root));
    refresh();
    const mo = new MutationObserver(refresh);
    mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "disabled"] });
    return () => mo.disconnect();
  }, []);

  // First screen: the question in the URL (coming Back from the next page),
  // but never past a question that still needs an answer.
  const started = useRef(false);
  const [force, setForce] = useState(false);
  useEffect(() => {
    if (started.current || steps.length === 0) return;
    // Back from /record-intro: return to the OTP step with the intro-style
    // sheet open. Waits until the saved answers are restored (step valid).
    if (introChoiceAfter && sessionStorage.getItem(INTRO_REOPEN_KEY) === "1") {
      const choiceStep = steps.find((s) => s.name === introChoiceAfter);
      // The code is never restored, so the step cannot be "valid" again: the
      // OTP flag (set when the code was accepted) is what lets us reopen.
      if (choiceStep && sessionStorage.getItem(OTP_VERIFIED_KEY) === "1") {
        started.current = true;
        sessionStorage.removeItem(INTRO_REOPEN_KEY);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCurrent(choiceStep.name);
        setSheetOpen(true);
        return;
      }
    }
    // After a reload the saved answers are put back a moment after the first
    // render. Wait for them (the first text box shows its saved value), so we
    // open the question the user was on instead of the first screen.
    if (!force) {
      const form = rootRef.current?.closest("form");
      const key = form?.dataset.storageKey;
      let savedData: Record<string, string> | null = null;
      try {
        savedData = key ? JSON.parse(sessionStorage.getItem(key) ?? "null") : null;
      } catch {
        savedData = null;
      }
      if (savedData) {
        const box = steps
          .flatMap((s) => s.controls)
          .find((c) => c.tagName === "INPUT" && ["text", "tel"].includes((c as HTMLInputElement).type) && savedData![nameOf(c)]);
        if (box && (box as HTMLInputElement).value !== savedData[nameOf(box)]) {
          setTimeout(() => setForce(true), 500); // never wait for ever
          return;
        }
      }
    }
    started.current = true;
    const wanted = urlStep();
    const firstOpen = steps.find((s) => !stepValid(s));
    const target = steps.find((s) => s.name === wanted);
    const pick =
      target && (!firstOpen || steps.indexOf(target) <= steps.indexOf(firstOpen)) ? target : (firstOpen ?? steps[0]);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrent(pick.name);
    // keep the address in step with the question really shown
    if (wanted && wanted !== pick.name) {
      const params = new URLSearchParams(window.location.search);
      params.set("q", pick.name);
      window.history.replaceState({ wz: pick.name }, "", `?${params.toString()}`);
    }
  }, [steps, introChoiceAfter, force]);

  // Keep this page's answers so far (same shape the form saves on submit).
  // Called on every move between questions and before leaving for
  // /record-intro, so a reload or coming Back restores the user to the
  // question they were on instead of the mobile-number screen.
  const saveProgress = useCallback(() => {
    const form = rootRef.current?.closest("form");
    const key = form?.dataset.storageKey;
    if (!form || !key) return;
    const data: Record<string, string> = {};
    for (const [name, value] of new FormData(form).entries()) {
      if (typeof value === "string") data[name] = value;
    }
    sessionStorage.setItem(key, JSON.stringify(data));
  }, []);

  // Browser Back / Forward between questions.
  useEffect(() => {
    const onPop = () => {
      saveProgress();
      const q = urlStep();
      setCurrent(q ?? steps[0]?.name ?? null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [steps, saveProgress]);

  // Show only the current question.
  useLayoutEffect(() => {
    for (const s of steps) {
      const on = s === step;
      for (const w of s.wrappers) w.toggleAttribute("data-wz-off", !on);
    }
  }, [steps, step]);

  // Header progress follows the question.
  useEffect(() => {
    if (!steps.length) return;
    const pct = Math.round(progressFrom + ((progressTo - progressFrom) * index) / steps.length);
    const fill = document.querySelector<HTMLElement>(".onb-progress-fill");
    const text = document.querySelector<HTMLElement>(".onb-progress-text");
    if (fill) fill.style.width = `${pct}%`;
    if (text) {
      text.textContent = progressTemplate.replaceAll("{pct}", String(pct));
      text.dataset.pct = String(pct); // the header styles can show the number on its own
    }
    document.querySelector<HTMLElement>(".onb-header")?.style.setProperty("--pct", String(pct));
  }, [index, steps.length, progressFrom, progressTo, progressTemplate]);

  const goTo = useCallback((name: string, push: boolean) => {
    saveProgress();
    setCurrent(name);
    const params = new URLSearchParams(window.location.search);
    params.set("q", name);
    const url = `?${params.toString()}`;
    if (push) window.history.pushState({ wz: name }, "", url);
    else window.history.replaceState({ wz: name }, "", url);
    window.scrollTo({ top: 0 });
  }, [saveProgress]);

  // Load the bottom sheet's pictures while the user is still on the phone step.
  useEffect(() => {
    if (introChoiceAfter) preloadIntroChoiceImages();
  }, [introChoiceAfter]);

  const otpPassedRef = useRef(false);
  const next = useCallback(() => {
    if (!step) return;
    if (!stepValid(step)) {
      showErrors(step);
      return;
    }
    if (step.name === "verify" && !otpPassedRef.current) {
      // Number is fine: ask for the OTP (popup) before moving on, every time.
      window.dispatchEvent(new CustomEvent("jodii:ask-otp"));
      return;
    }
    otpPassedRef.current = false;
    if (!isLast) {
      if (step.name === introChoiceAfter) {
        // OTP passed: remember it (guards /record-intro), then ask how to introduce.
        sessionStorage.setItem(OTP_VERIFIED_KEY, "1");
        setSheetOpen(true);
        return;
      }
      goTo(steps[index + 1].name, true);
      return;
    }
    // Last question: make sure nothing earlier was left open (e.g. caste
    // cleared after changing religion), then save the page.
    const open = steps.find((s) => !stepValid(s));
    if (open) {
      goTo(open.name, true);
      requestAnimationFrame(() => showErrors(open));
      return;
    }
    rootRef.current?.closest("form")?.requestSubmit();
  }, [step, steps, index, isLast, goTo, introChoiceAfter]);

  // Mobile-number step: Next stays off until a valid number is typed, and
  // carries on by itself once the OTP popup accepts the code.
  const [phoneReady, setPhoneReady] = useState(false);
  useEffect(() => {
    setPhoneReady(Boolean((window as unknown as { __jodiiPhoneOk?: boolean }).__jodiiPhoneOk));
    const onOk = (e: Event) => setPhoneReady(Boolean((e as CustomEvent).detail));
    window.addEventListener("jodii:phone-ok", onOk);
    return () => window.removeEventListener("jodii:phone-ok", onOk);
  }, []);
  useEffect(() => {
    const onVerified = () => {
      if (step?.name === "verify") {
        otpPassedRef.current = true;
        next();
      }
    };
    window.addEventListener("jodii:otp-verified", onVerified);
    return () => window.removeEventListener("jodii:otp-verified", onVerified);
  }, [step, next]);

  // Next stays off until the current question is answered.
  const [answered, setAnswered] = useState(false);
  useEffect(() => {
    const check = () => setAnswered(step ? step.name === "verify" || stepValid(step) : false);
    check();
    const later = () => setTimeout(check, 0);
    document.addEventListener("input", later);
    document.addEventListener("change", later);
    document.addEventListener("click", later);
    return () => {
      document.removeEventListener("input", later);
      document.removeEventListener("change", later);
      document.removeEventListener("click", later);
    };
  }, [step]);

  const pathname = usePathname();
  const back = useCallback(() => {
    if (index === 0) {
      // first question of page 2/3: back to the previous page
      if (pathname !== "/register/1") window.history.back();
      return;
    }
    const prev = steps[index - 1].name;
    // right after the OTP: Back shows the "how to introduce" sheet again
    if (introChoiceAfter && prev === introChoiceAfter && sessionStorage.getItem(OTP_VERIFIED_KEY) === "1") setSheetOpen(true);
    if (prevEntryIs(prev, index - 1 === 0) ?? Boolean(window.history.state?.wz)) window.history.back();
    else goTo(prev, false);
  }, [index, steps, goTo, pathname, introChoiceAfter]);

  // Enter in a text box = Next (never a half-checked form submit).
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
      e.preventDefault();
      next();
    }
  }

  return (
    <>
      {preview ? (
        <StoryPreview
          {...preview}
          rootRef={rootRef}
          field={step?.name}
          hidden={!step || Boolean(preview.hideFor?.includes(step.name))}
        />
      ) : null}
      <div ref={rootRef} className="wz" data-step={step?.name} onKeyDown={onKeyDown}>
        {steps.length > 0 ? (
          <p className="wz-counter">
            {counterTemplate
              .replace("{n}", String(counterBefore + index + 1))
              .replace("{total}", String(counterBefore + steps.length + counterAfter))}
          </p>
        ) : null}
        {children}
      </div>
      {index > 0 || pathname !== "/register/1" ? (
        <div className="wz-topback">
          <button type="button" className="wz-topback-btn" onClick={back} aria-label={backLabel}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        </div>
      ) : null}
      <div className="cta-bar wz-cta">
        <button type="button" className="btn-primary" onClick={next} disabled={!step || !answered || (step.name === "verify" && !phoneReady)}>
          {isLast ? submitLabel : nextLabel}
        </button>
      </div>
      {sheetOpen ? (
        <IntroChoiceSheet
          onRecord={saveProgress}
          onClose={() => setSheetOpen(false)}
          onAnimated={() => {
            setSheetOpen(false);
            if (steps[index + 1]) goTo(steps[index + 1].name, true);
          }}
        />
      ) : null}
    </>
  );
}

// The question's scene from the story player (2D app/animation.html or 3D app/animation-3d.html), redrawn with the answers so far
// (the sample profile fills in anything not answered yet) and looped.
function StoryPreview({
  page,
  scenes,
  title,
  rootRef,
  field,
  hidden,
}: {
  page: "jodii:p1" | "jodii:p2";
  scenes: Record<string, string>;
  title: string;
  rootRef: React.RefObject<HTMLDivElement | null>;
  field: string | undefined;
  hidden: boolean;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  // A question can ask for another scene for a moment (picking pets shows the
  // pets scene); a new question or any other answer goes back to its own scene.
  const [override, setOverride] = useState<{ field: string | undefined; scene: string } | null>(null);
  const own = (field && scenes[field]) || "intro";
  const scene = override && override.field === field ? override.scene : own;

  const send = useCallback(() => {
    const form = rootRef.current?.closest("form");
    const win = frameRef.current?.contentWindow;
    if (!form || !win) return;
    const read = (k: string) => {
      try {
        return JSON.parse(sessionStorage.getItem(k) ?? "{}");
      } catch {
        return {};
      }
    };
    const answers = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const p1 = page === "jodii:p1" ? answers : read("jodii:p1");
    const p2 = page === "jodii:p2" ? answers : read("jodii:p2");
    const profile = buildStoryProfile(p1, p2, read("jodii:p3"));
    win.postMessage({ type: "jodii-preview", scene, profile }, window.location.origin);
  }, [page, scene, rootRef]);

  // The player says when it is ready to take answers. The iframe only gets its
  // src after this listener is attached: a server-rendered iframe could load
  // (and say "ready") before the page is listening, and the preview would then
  // stay on the sample profile and never update.
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow) return;
      if (e.data?.type === "jodii-preview-ready") setReady(true);
    };
    // 2D or 3D player, as chosen on the intro sheet. Only a different player
    // reloads the preview: picking the style already showing (e.g. 2D, the
    // default) keeps the same iframe, which never fires load again, so
    // resetting "ready" then would leave the preview deaf to every answer.
    let current = storyUrl("embed=1&preview=1");
    const onStyle = () => {
      const next = storyUrl("embed=1&preview=1");
      if (next === current) return;
      current = next;
      setReady(false);
      setSrc(next);
    };
    window.addEventListener("message", onMessage);
    window.addEventListener(STORY_STYLE_EVENT, onStyle);
    setSrc(current);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener(STORY_STYLE_EVENT, onStyle);
    };
  }, []);

  // New question -> its scene; every answer -> redraw.
  useEffect(() => {
    if (!ready) return;
    send();
    const form = rootRef.current?.closest("form");
    if (!form) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(send, 250);
    };
    const onChange = () => {
      setOverride(null);
      later();
    };
    const onScene = (e: Event) => {
      const want = (e as CustomEvent<string | null>).detail;
      setOverride(want ? { field, scene: want } : null);
    };
    form.addEventListener("input", later);
    form.addEventListener("change", onChange);
    form.addEventListener("jodii-preview-scene", onScene);
    return () => {
      form.removeEventListener("input", later);
      form.removeEventListener("change", onChange);
      form.removeEventListener("jodii-preview-scene", onScene);
      clearTimeout(timer);
    };
  }, [ready, send, rootRef, field]);

  return (
    // The dock stays pinned under the header; only the question below scrolls.
    <div className={`wz-dock${hidden ? " wz-preview-hidden" : ""}`}>
      <div className="wz-preview">
        {src ? (
          // onLoad is a second "ready" signal (the player's script has run by then).
          <iframe ref={frameRef} src={src} title={title} tabIndex={-1} onLoad={() => setReady(true)} />
        ) : null}
      </div>
    </div>
  );
}
