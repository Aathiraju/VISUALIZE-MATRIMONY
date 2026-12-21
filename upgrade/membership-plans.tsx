"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

import { savePurchase } from "@/lib/membership-store";
import { t } from "@/lib/t";

import { ADDONS, PLANS, inr, makeBill, perMonth, savingPercent, type Addon, type AddonId, type PlanId } from "./plans";

// Membership + payment on one page: choose a plan and optional add-ons, tap
// Continue, then pick a UPI option in the bottom sheet and Pay.
// NOTE: no payment gateway is connected yet. "Pay" only simulates a short
// processing step and shows the success screen; nothing is charged, and the
// UPI ID typed in the sheet is only format-checked, never stored or sent.
// Wire the real UPI intent / collect request in `pay`.

// Simple line icons (24px grid, currentColor).
const svg = (d: ReactNode, size = 20) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);
const ICONS = {
  likes: svg(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />),
  chat: svg(<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.4A8.4 8.4 0 1 1 21 11.5z" />),
  video: svg(<><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3" /></>),
  location: svg(<><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" /></>),
};

const PERKS = ["likes", "chat"] as const;

// Points listed in each add-on's info sheet (keys under checkout.addon.<id>.use.N).
const ADDON_USES = 3;

// WebM first (Opus sound works everywhere), MP4 as the fallback.
const VideoSources = ({ base }: { base: string }) => (
  <>
    <source src={`${base}.webm`} type="video/webm" />
    <source src={`${base}.mp4`} type="video/mp4" />
  </>
);

// Shared bottom-sheet behaviour: Esc closes, focus moves in, page stays put.
function useSheet(onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return panelRef;
}

const CloseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

// UPI options. App tiles are plain coloured letters, not the apps' logos.
type PayOption = "gpay" | "phonepe" | "paytm" | "upiId";
const PAY_OPTIONS: { id: PayOption; letter: string }[] = [
  { id: "gpay", letter: "G" },
  { id: "phonepe", letter: "P" },
  { id: "paytm", letter: "₹" },
  { id: "upiId", letter: "@" },
];
const UPI_ID_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

type Stage = "choose" | "sheet" | "paying" | "done";

const planName = (months: number) =>
  t(months === 1 ? "membership.monthOne" : "membership.months", { count: months });

const Tick = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
  </svg>
);

export function MembershipPlans({ initialPlan, initialAddons = [] }: { initialPlan: PlanId; initialAddons?: AddonId[] }) {
  const [planId, setPlanId] = useState<PlanId>(initialPlan);
  const [addons, setAddons] = useState<AddonId[]>(initialAddons);
  const [option, setOption] = useState<PayOption | null>(null);
  const [upiId, setUpiId] = useState("");
  const [stage, setStage] = useState<Stage>("choose");
  const [infoId, setInfoId] = useState<AddonId | null>(null);
  const info = ADDONS.find((a) => a.id === infoId) ?? null;
  const plan = PLANS.find((p) => p.id === planId) ?? PLANS[0];
  const bill = makeBill(plan, addons);
  const upiIdOk = UPI_ID_RE.test(upiId.trim());
  const canPay = option !== null && (option !== "upiId" || upiIdOk);
  const optionName = option ? t(`checkout.payment.app.${option}`) : "";

  const toggle = (id: AddonId) =>
    setAddons((list) => (list.includes(id) ? list.filter((a) => a !== id) : [...list, id]));

  const closeSheet = () => {
    if (stage === "sheet") setStage("choose");
  };
  const closeInfo = useCallback(() => setInfoId(null), []);

  const pay = () => {
    if (!canPay) return;
    setStage("paying");
    setTimeout(() => {
      savePurchase(planId, addons); // remembered on this device (simulated payment)
      setStage("done");
      window.scrollTo({ top: 0 });
    }, 1600);
  };

  if (stage === "done") {
    return (
      <main className="ms-screen ms-done">
        <span className="ms-done-icon" aria-hidden="true">
          <Tick size={30} />
        </span>
        <h1 className="ms-done-title">{t("checkout.done.title")}</h1>
        <p className="ms-done-text">{t("checkout.done.text", { plan: planName(plan.months) })}</p>
        <section className="ms-card ms-done-card">
          <div className="ms-line">
            <span>{t("checkout.planName", { plan: planName(plan.months) })}</span>
            <span>{inr(plan.price)}</span>
          </div>
          {bill.addons.map((a) => (
            <div className="ms-line" key={a.id}>
              <span>{t(`checkout.addon.${a.id}.title`)}</span>
              <span>{inr(a.price)}</span>
            </div>
          ))}
          <div className="ms-line is-total">
            <span>{t("checkout.done.paidWith", { app: optionName })}</span>
            <span>{inr(bill.total)}</span>
          </div>
        </section>
        <a className="ms-button" href="/matches">
          {t("checkout.done.cta")}
        </a>
      </main>
    );
  }

  return (
    <div className="ms-screen">
      {/* App bar */}
      <header className="ms-header">
        <a className="ms-back" href="/matches" aria-label={t("membership.back")}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5 8 12l7 7" />
          </svg>
        </a>
        <h1 className="ms-title">{t("membership.header")}</h1>
        <span className="ms-back" aria-hidden="true" />
      </header>

      <main className="ms-body">
        {/* Benefits */}
        <section className="ms-card ms-benefits" aria-label={t("membership.included")}>
          <span className="ms-benefits-title">{t("membership.included")}</span>
          <ul className="ms-perks">
            {PERKS.map((key) => (
              <li key={key}>
                <span className="ms-perk-icon" aria-hidden="true">
                  {ICONS[key]}
                </span>
                {key === "chat" ? (
                  // Count follows the chosen plan; re-keyed so it pops on change.
                  <span className="ms-perk-count" key={plan.chats}>
                    {t("membership.benefit.chatCount", { count: plan.chats })}
                  </span>
                ) : (
                  t(`membership.benefit.${key}.title`)
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* Plans: three equal cards */}
        <section aria-labelledby="ms-plan-title">
          <h2 className="ms-section-title" id="ms-plan-title">{t("membership.selectPlan")}</h2>
          <div className="ms-plans" role="radiogroup" aria-labelledby="ms-plan-title">
            {PLANS.map((p) => {
              const on = p.id === planId;
              const save = savingPercent(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={`${planName(p.months)}, ${inr(p.price)}`}
                  className={`ms-plan${on ? " is-on" : ""}`}
                  onClick={() => setPlanId(p.id)}
                >
                  <span className={`ms-plan-band${p.tag ? ` is-${p.tag}` : ""}`}>
                    {p.tag ? t(p.tag === "popular" ? "membership.tag.popular" : "membership.tag.best") : ""}
                  </span>
                  <span className="ms-plan-body">
                    <span className="ms-plan-num">{p.months}</span>
                    <span className="ms-plan-unit">{t(p.months === 1 ? "membership.monthShort" : "membership.monthsShort")}</span>
                    <span className="ms-plan-price">{inr(p.price)}</span>
                    <span className="ms-plan-pm">{t("membership.perMonthShort", { price: inr(perMonth(p)) })}</span>
                    <span className={`ms-save${save > 0 ? "" : " is-empty"}`}>
                      {save > 0 ? t("membership.save", { pct: save }) : "–"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Add-ons */}
        <section className="ms-addon-section" aria-labelledby="ms-addon-title">
          <h2 className="ms-section-title" id="ms-addon-title">{t("checkout.addons")}</h2>
          <div className="ms-card ms-addons">
            {ADDONS.map((a) => {
              const on = addons.includes(a.id);
              return (
                // The (i) button sits over the row, beside the switch: a
                // button cannot hold another button.
                <div className={`ms-addon-row${a.video ? " has-video" : ""}`} key={a.id}>
                {/* Demo clip as a moving backdrop for the row (muted, decorative). */}
                {a.video && (
                  <video className="ms-addon-bg" autoPlay muted loop playsInline preload="metadata" aria-hidden="true" tabIndex={-1}>
                    <VideoSources base={a.video} />
                  </video>
                )}
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  className={`ms-addon${on ? " is-on" : ""}`}
                  onClick={() => toggle(a.id)}
                >
                  <span className="ms-icon" aria-hidden="true">
                    {ICONS[a.id]}
                  </span>
                  <span className="ms-addon-main">
                    <span className="ms-addon-name">{t(`checkout.addon.${a.id}.title`)}</span>
                    <span className="ms-addon-sub">
                      {t(`checkout.addon.${a.id}.chip`)} · <span className="ms-nowrap">+{inr(a.price)}</span>
                    </span>
                  </span>
                  <span className="ms-switch" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="ms-info"
                  onClick={() => setInfoId(a.id)}
                  aria-label={t("checkout.addon.info", { name: t(`checkout.addon.${a.id}.title`) })}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                    <path d="M12 11v6" />
                    <circle cx="12" cy="7" r="1.3" fill="currentColor" stroke="none" />
                  </svg>
                </button>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Total + Continue, docked above the bottom nav. */}
      <div className="ms-bar">
        <span className="ms-bar-total">
          <span className="ms-bar-label">
            {t("checkout.total")} · {planName(plan.months)}
          </span>
          {/* Chosen add-ons by name, on their own line */}
          {bill.addons.length > 0 && (
            <span className="ms-bar-addons">+ {bill.addons.map((a) => t(`checkout.addon.${a.id}.title`)).join(", ")}</span>
          )}
          <span className="ms-bar-amount">{inr(bill.total)}</span>
        </span>
        <button type="button" className="ms-button" onClick={() => setStage("sheet")}>
          {t("checkout.continue")}
        </button>
      </div>

      {info && (
        <AddonInfoSheet
          addon={info}
          on={addons.includes(info.id)}
          onToggle={() => {
            toggle(info.id);
            closeInfo();
          }}
          onClose={closeInfo}
        />
      )}

      {(stage === "sheet" || stage === "paying") && (
        <PaySheet
          total={inr(bill.total)}
          summary={[t("checkout.planName", { plan: planName(plan.months) }), ...bill.addons.map((a) => t(`checkout.addon.${a.id}.title`))].join(" + ")}
          option={option}
          onOption={setOption}
          upiId={upiId}
          onUpiId={setUpiId}
          upiIdError={option === "upiId" && upiId.trim() !== "" && !upiIdOk}
          canPay={canPay}
          paying={stage === "paying"}
          onPay={pay}
          onClose={closeSheet}
        />
      )}
    </div>
  );
}

// Bottom sheet: choose Google Pay / PhonePe / Paytm or enter a UPI ID, then Pay.
function PaySheet(props: {
  total: string;
  summary: string;
  option: PayOption | null;
  onOption: (o: PayOption) => void;
  upiId: string;
  onUpiId: (v: string) => void;
  upiIdError: boolean;
  canPay: boolean;
  paying: boolean;
  onPay: () => void;
  onClose: () => void;
}) {
  const { option, onClose } = props;
  const panelRef = useSheet(onClose);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (option === "upiId") inputRef.current?.focus();
  }, [option]);

  return (
    <div className="ms-sheet-layer">
      <button type="button" className="ms-sheet-backdrop" aria-label={t("checkout.payment.close")} onClick={onClose} tabIndex={-1} />
      <div className="ms-sheet" role="dialog" aria-modal="true" aria-labelledby="ms-sheet-title" ref={panelRef} tabIndex={-1}>
        <div className="ms-sheet-head">
          <span>
            <h2 id="ms-sheet-title" className="ms-sheet-title">{t("checkout.payment.upi")}</h2>
            <p className="ms-sheet-sub">{props.summary}</p>
          </span>
          <button type="button" className="ms-sheet-close" onClick={onClose} aria-label={t("checkout.payment.close")} disabled={props.paying}>
            <CloseIcon />
          </button>
        </div>

        <div className="ms-options" role="radiogroup" aria-labelledby="ms-sheet-title">
          {PAY_OPTIONS.map((o) => {
            const on = option === o.id;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                className={`ms-option${on ? " is-on" : ""}`}
                onClick={() => props.onOption(o.id)}
                disabled={props.paying}
              >
                <span className={`ms-option-logo is-${o.id}`} aria-hidden="true">
                  {o.letter}
                </span>
                <span className="ms-option-name">{t(`checkout.payment.app.${o.id}`)}</span>
                <span className="ms-radio" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {option === "upiId" && (
          <label className={`ms-field${props.upiIdError ? " is-error" : ""}`}>
            <span className="ms-field-label">{t("checkout.payment.upiIdLabel")}</span>
            <input
              ref={inputRef}
              type="text"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={t("checkout.payment.upiIdPlaceholder")}
              value={props.upiId}
              onChange={(e) => props.onUpiId(e.target.value)}
              disabled={props.paying}
              aria-invalid={props.upiIdError}
            />
            {props.upiIdError && <span className="ms-field-error">{t("checkout.payment.upiIdError")}</span>}
          </label>
        )}

        <button
          type="button"
          className="ms-button ms-sheet-pay"
          onClick={props.onPay}
          disabled={!props.canPay || props.paying}
          aria-busy={props.paying}
        >
          {props.paying ? (
            <>
              <span className="ms-spinner" aria-hidden="true" />
              {t("checkout.processing")}
            </>
          ) : (
            t("checkout.pay", { total: props.total })
          )}
        </button>
      </div>
    </div>
  );
}

// Bottom sheet for an add-on's (i): a short demo video (when there is one),
// what it does, and a button to add or remove it.
function AddonInfoSheet({ addon, on, onToggle, onClose }: { addon: Addon; on: boolean; onToggle: () => void; onClose: () => void }) {
  const panelRef = useSheet(onClose);
  const key = `checkout.addon.${addon.id}`;
  const videoRef = useRef<HTMLVideoElement>(null);

  // The sheet opens from a tap, so the clip may start with its sound on. If
  // the browser still blocks that, it plays muted and the button turns it on.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      v.play().catch(() => {});
    });
  }, []);
  return (
    <div className="ms-sheet-layer">
      <button type="button" className="ms-sheet-backdrop" aria-label={t("checkout.payment.close")} onClick={onClose} tabIndex={-1} />
      <div className="ms-sheet ms-info-sheet" role="dialog" aria-modal="true" aria-labelledby="ms-info-title" ref={panelRef} tabIndex={-1}>
        <div className="ms-sheet-head">
          <span className="ms-info-head">
            <span className="ms-icon" aria-hidden="true">
              {ICONS[addon.id]}
            </span>
            <span>
              <h2 id="ms-info-title" className="ms-sheet-title">{t(`${key}.title`)}</h2>
              <p className="ms-sheet-sub">
                {t(`${key}.chip`)} · +{inr(addon.price)}
              </p>
            </span>
          </span>
          <button type="button" className="ms-sheet-close" onClick={onClose} aria-label={t("checkout.payment.close")}>
            <CloseIcon />
          </button>
        </div>

        {addon.video && (
          <div className="ms-info-media">
            {/* Sound is controlled from the player's own volume button. */}
            <video
              ref={videoRef}
              className="ms-info-video"
              loop
              playsInline
              controls
              preload="auto"
              onLoadedMetadata={(e) => {
                // The .webm clips carry no length in their header, so the player
                // shows no total time. Seeking far ahead makes the browser work
                // the length out; then jump back to where it was.
                const v = e.currentTarget;
                if (v.duration !== Infinity) return;
                const at = v.currentTime;
                const back = () => {
                  v.removeEventListener("durationchange", back);
                  v.currentTime = at;
                  v.play().catch(() => {});
                };
                v.addEventListener("durationchange", back);
                v.currentTime = 1e101;
              }}
            >
              <VideoSources base={addon.video} />
            </video>
          </div>
        )}

        <h3 className="ms-info-label">{t("checkout.addon.howItWorks")}</h3>
        <ol className="ms-info-uses">
          {Array.from({ length: ADDON_USES }, (_, i) => (
            <li key={i}>
              <span className="ms-info-num" aria-hidden="true">
                {i + 1}
              </span>
              {t(`${key}.use.${i + 1}`)}
            </li>
          ))}
        </ol>

        <button type="button" className={`ms-button ms-sheet-pay${on ? " is-secondary" : ""}`} onClick={onToggle}>
          {t(on ? "checkout.addon.remove" : "checkout.addon.add", { price: inr(addon.price) })}
        </button>
      </div>
    </div>
  );
}
