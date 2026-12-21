"use client";

import { useEffect, useRef, useState } from "react";

import { HOBBIES, P3_FROM_AI_KEY, PERSONALITY } from "@/lib/about-options";
import { getCityGroups, getRefData } from "@/lib/ref-data";
import type { RefItem } from "@/lib/ref-types";
import { useSaved } from "@/lib/saved-answers";

type Copy = {
  aboutMe: string;
  dailyRoutine: string;
  hobbies: string;
  personality: string;
  partnerExpectations: string;
  narrationLanguage: string;
  narrationTa: string;
  narrationTaEn: string;
  errAboutMe: string;
  errDailyRoutine: string;
  errHobbies: string;
  errPartnerExpectations: string;
  errNarrationLanguage: string;
};

/** A quick-add chip: short label on the chip, full sentence added to the box. */
type Quick = { label: string; text: string };

const VISIBLE = 6; // chips shown before "More"

// ---------- suggestion content ----------
const ABOUT_ME: Quick[] = [
  { label: "Family-oriented", text: "I am a family-oriented person." },
  { label: "Honest", text: "I value honesty and respect." },
  { label: "Easy-going", text: "I am calm and easy-going." },
  { label: "Close to family", text: "I am close to my parents and siblings." },
  { label: "Traditional + modern", text: "I believe in traditional values with a modern outlook." },
  { label: "Career-focused", text: "I am ambitious and career-focused." },
  { label: "Loves travel", text: "I love travelling and exploring new places." },
  { label: "Curious", text: "I love learning new things." },
];
const DAILY_ROUTINE: Quick[] = [
  { label: "Early riser", text: "I wake up early, around 6 AM." },
  { label: "Morning yoga / walk", text: "I start my day with yoga or a walk." },
  { label: "9 to 6 job", text: "I work 9 to 6 on weekdays." },
  { label: "Evenings with family", text: "I spend my evenings with family." },
  { label: "Gym after work", text: "I hit the gym after work." },
  { label: "Cooks at home", text: "I cook dinner at home." },
  { label: "Reads before bed", text: "I read a little before bed." },
  { label: "Weekend outings", text: "Weekends are for friends and outings." },
];
const PARTNER: Quick[] = [
  { label: "Kind", text: "Someone kind and understanding." },
  { label: "Respects family", text: "Someone who respects my family." },
  { label: "Honest & loyal", text: "Someone honest and loyal." },
  { label: "Good humour", text: "Someone with a good sense of humour." },
  { label: "Career-oriented", text: "Someone who is career-oriented." },
  { label: "Shares chores", text: "Someone who shares household responsibilities." },
  { label: "Loves travel", text: "Someone who loves to travel." },
  { label: "Similar background", text: "Someone from a similar cultural background." },
];

// "About me" chips built from the user's own answers on register/1 and register/2.
function useAboutMeFromRegistration(): Quick[] {
  const [items, setItems] = useState<Quick[]>([]);
  useEffect(() => {
    try {
      const p1 = JSON.parse(sessionStorage.getItem("jodii:p1") ?? "{}");
      const p2 = JSON.parse(sessionStorage.getItem("jodii:p2") ?? "{}");
      const ref = getRefData();
      const find = (list: RefItem[], id?: string) => list.find((i) => String(i.id) === String(id))?.name;
      const flat = (g: { items: RefItem[] }[]) => g.flatMap((x) => x.items);
      const out: Quick[] = [];
      const job = find(ref.occupations, p2.occupation);
      if (job) out.push(job === "Not Working" ? { label: "Not working now", text: "I am currently not working." } : { label: job, text: `I work as a ${job}.` });
      const edu = find(ref.educations, p2.education);
      if (edu) out.push({ label: edu, text: `I have completed my ${edu}.` });
      const city = p2.state ? find(flat(getCityGroups(Number(p2.state))), p2.city) : undefined;
      if (city) out.push({ label: `Lives in ${city}`, text: `I live in ${city}.` });
      const mt = find(flat(ref.motherTongueGroups), p1.mother_tongue);
      if (mt) out.push({ label: `Speaks ${mt}`, text: `My mother tongue is ${mt}.` });
      const food = find(ref.eatingHabits, p2.eating_habits);
      if (food) out.push({ label: food, text: `I am ${food.toLowerCase()}.` });
      setItems(out);
    } catch {
      setItems([]);
    }
  }, []);
  return items;
}

// ---------- chip (same pill + circle marker as the register/1-2 "ht-pill") ----------
function Chip({ label, selected, onClick, ariaLabel }: { label: string; selected: boolean; onClick: () => void; ariaLabel?: string }) {
  return (
    <button
      type="button"
      className={selected ? "ht-pill ht-pill-selected chip" : "ht-pill chip"}
      aria-pressed={selected}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      <span className="ht-radio" aria-hidden="true">
        {selected ? (
          <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
            <path d="M1 3l2 2 4-4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
            <path d="M4 1v6M1 4h6" stroke="#545454" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        )}
      </span>
      <span className="ht-pill-text">{label}</span>
    </button>
  );
}

function MoreChip({ count, open, onClick }: { count: number; open: boolean; onClick: () => void }) {
  return (
    <button type="button" className="chip-more" aria-expanded={open} onClick={onClick}>
      {open ? "Show less" : `More (${count})`}
    </button>
  );
}

// ---------- text area with floating label, quick-add chips and a counter ----------
function AreaWithQuickAdd({
  name,
  label,
  error,
  minLength,
  quick,
}: {
  name: string;
  label: string;
  error: string;
  minLength: number;
  quick: Quick[];
}) {
  const saved = useSaved();
  // The user writes these themselves: an earlier answer is not filled back in.
  // Only text Jodi AI wrote from the user's own voice chat opens filled.
  const [value, setValue] = useState(() => {
    let fromAi = false;
    try {
      fromAi = typeof window !== "undefined" && sessionStorage.getItem(P3_FROM_AI_KEY) === "1";
    } catch {
      /* storage blocked */
    }
    return fromAi ? (saved[name] ?? "") : "";
  });
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  // Native minLength ignores text set by code (the chips), so check length ourselves.
  const len = value.trim().length;
  useEffect(() => {
    ref.current?.setCustomValidity(len > 0 && len < minLength ? error : "");
  }, [len, minLength, error]);

  const has = (q: Quick) => value.includes(q.text);
  const toggle = (q: Quick) => {
    setValue((v) => (v.includes(q.text) ? v.replace(q.text, "").replace(/\s{2,}/g, " ").trim() : v.trim() ? `${v.trim()} ${q.text}` : q.text));
    setShown(false);
  };
  const list = open ? quick : quick.slice(0, VISIBLE);

  return (
    <div className={`field field-area${shown ? " has-error" : ""}`}>
      <div style={{ position: "relative" }}>
        <textarea
          ref={ref}
          name={name}
          rows={4}
          placeholder=" "
          required
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setShown(false);
          }}
          onInvalid={(e) => {
            e.preventDefault();
            setShown(true);
          }}
        />
        <label>{label}</label>
      </div>
      <div className="field-meta">
        {shown ? (
          <p role="alert" className="error-text">
            {error}
          </p>
        ) : (
          <span className="quick-hint">Tap to add</span>
        )}
        <span className={len >= minLength ? "char-count ok" : "char-count"}>
          {len}/{minLength}
        </span>
      </div>
      <div className="chip-wrap" role="group" aria-label={`Quick add for ${label}`}>
        {list.map((q) => (
          <Chip
            key={q.text}
            label={q.label}
            selected={has(q)}
            ariaLabel={`${has(q) ? "Remove" : "Add"}: ${q.text}`}
            onClick={() => toggle(q)}
          />
        ))}
        {quick.length > VISIBLE ? <MoreChip count={quick.length - VISIBLE} open={open} onClick={() => setOpen((o) => !o)} /> : null}
      </div>
    </div>
  );
}

// ---------- multi-select chips (replaces the comma-separated text boxes) ----------
function ChipPicker({
  name,
  label,
  options,
  required,
  error,
}: {
  name: string;
  label: string;
  options: string[];
  required?: boolean;
  error?: string;
}) {
  const saved = useSaved();
  // saved value is "Cricket, Yoga, Chess"
  const [picked, setPicked] = useState<string[]>(() =>
    (saved[name] ?? "").split(",").map((v) => v.trim()).filter(Boolean),
  );
  // values saved earlier that are not in the list (from the old "Add your own") stay pickable
  const [custom] = useState<string[]>(() => picked.filter((v) => !options.includes(v)));
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);

  // the user's own entries go first so they are always visible
  const all = [...custom, ...options];
  const list = open ? all : all.slice(0, VISIBLE + 2 + custom.length);
  const toggle = (o: string) => {
    setPicked((p) => (p.includes(o) ? p.filter((x) => x !== o) : [...p, o]));
    setShown(false);
  };

  return (
    <fieldset className="ht-group">
      <legend className="ht-question" style={{ maxWidth: "none" }}>
        {label}
      </legend>
      {/* The submitted value (comma separated, as before) + native "required" check. */}
      <input
        className="chip-proxy"
        name={name}
        value={picked.join(", ")}
        onChange={() => {}}
        required={required}
        tabIndex={-1}
        aria-hidden="true"
        onInvalid={(e) => {
          e.preventDefault();
          setShown(true);
        }}
      />
      <div className="chip-wrap">
        {list.map((o) => (
          <Chip key={o} label={o} selected={picked.includes(o)} onClick={() => toggle(o)} />
        ))}
        {all.length > list.length || open ? (
          <MoreChip count={all.length - list.length} open={open} onClick={() => setOpen((x) => !x)} />
        ) : null}
      </div>
      {shown && error ? (
        <p role="alert" className="ht-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export function AboutFields({ copy }: { copy: Copy }) {
  const saved = useSaved();
  const [lang, setLang] = useState<"ta" | "ta-en" | "">(
    saved.narration_language === "ta" || saved.narration_language === "ta-en" ? saved.narration_language : "",
  );
  const [langError, setLangError] = useState(false);
  const aboutMine = useAboutMeFromRegistration();
  const options = [
    { value: "ta" as const, label: copy.narrationTa },
    { value: "ta-en" as const, label: copy.narrationTaEn },
  ];

  return (
    <>
      <AreaWithQuickAdd name="about_me" label={copy.aboutMe} error={copy.errAboutMe} minLength={20} quick={[...aboutMine, ...ABOUT_ME]} />
      <AreaWithQuickAdd name="daily_routine" label={copy.dailyRoutine} error={copy.errDailyRoutine} minLength={10} quick={DAILY_ROUTINE} />
      <ChipPicker name="hobbies" label={copy.hobbies} options={HOBBIES} required error={copy.errHobbies} />
      <ChipPicker name="personality" label={copy.personality} options={PERSONALITY} />
      <AreaWithQuickAdd name="partner_expectations" label={copy.partnerExpectations} error={copy.errPartnerExpectations} minLength={10} quick={PARTNER} />

      <fieldset className="ht-group">
        <legend className="ht-question">{copy.narrationLanguage}</legend>
        <div className="ht-options">
          {options.map((o) => {
            const selected = lang === o.value;
            return (
              <label key={o.value} className={selected ? "ht-pill ht-pill-selected" : "ht-pill"}>
                <input
                  type="radio"
                  className="ht-radio-input"
                  name="narration_language"
                  value={o.value}
                  checked={selected}
                  required
                  onChange={() => {
                    setLang(o.value);
                    setLangError(false);
                  }}
                  onInvalid={(e) => {
                    e.preventDefault();
                    setLangError(true);
                  }}
                />
                <span className="ht-radio" aria-hidden="true">
                  {selected ? (
                    <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
                      <path d="M1 3l2 2 4-4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : null}
                </span>
                <span className="ht-pill-text">{o.label}</span>
              </label>
            );
          })}
        </div>
        {langError ? (
          <p role="alert" className="error-text" style={{ fontSize: "0.75rem", color: "var(--color-error)", marginTop: 4 }}>
            {copy.errNarrationLanguage}
          </p>
        ) : null}
      </fieldset>
    </>
  );
}
