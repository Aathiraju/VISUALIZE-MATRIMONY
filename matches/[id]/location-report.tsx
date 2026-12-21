"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { buildLocationReport, SAMPLE_REPORT, type LocationReport } from "@/lib/location-report";
import { hasAddon } from "@/lib/membership-store";
import { t } from "@/lib/t";

// "Location match report" in the profile details. Locked until the user has
// the Location match add-on; then a Today / This week report on the match's
// routine. The "View sample report" button beside the title opens the same report in full, with what
// it means. When the match turned location off on some days, it says the
// report is partial and on how many days it is based.

const Pin = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s-6.5-5.8-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.2-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </svg>
);
const Lock = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </svg>
);
const ReportIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 17v-3M12 17v-5M15 17v-2" />
  </svg>
);
const Chevron = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9 6 6 6-6 6" />
  </svg>
);
const Close = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
const Mark = ({ ok }: { ok: boolean }) => (
  <span className={`lr-mark${ok ? " is-ok" : " is-no"}`} aria-hidden="true">
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {ok ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <path d="M12 7v6M12 17h.01" />}
    </svg>
  </span>
);

type Props = { profileId: string; name: string; city?: string };

export function LocationReportSection({ profileId, name, city }: Props) {
  const [owned, setOwned] = useState<boolean | null>(null); // null: not read yet
  const [info, setInfo] = useState(false);
  useEffect(() => setOwned(hasAddon("location")), []);
  const r = useMemo(() => buildLocationReport(profileId), [profileId]);
  const first = name.split(" ")[0];

  if (owned === null) return null;
  const titleId = `lr-${profileId}`;

  return (
    <section className="profile-section lr" aria-labelledby={titleId}>
      <div className="lr-title-row">
        <h2 className="profile-section-title" id={titleId}>{t("lr.title")}</h2>
        <button type="button" className="lr-info-btn" onClick={() => setInfo(true)} aria-label={t("lr.info.open")}>
          <ReportIcon />
          <span>{t("lr.info.view")}</span>
          <Chevron />
        </button>
      </div>

      {owned ? (
        <div className="lr-card">
          <Summary r={r} first={first} />
          <Partial r={r} first={first} />
          <Activity r={r} first={first} city={city} />
          <p className="lr-foot">{t(r.sharedDays < 7 ? "lr.foot.partial" : "lr.foot", { on: r.sharedDays })}</p>
        </div>
      ) : (
        <div className="lr-card lr-locked">
          <div className="lr-blur" aria-hidden="true">
            <div className="lr-row"><span>{t("lr.stat.office")}</span><b>5 / 5</b></div>
            <div className="lr-row"><span>{t("lr.act.routine")}</span><b>{t("lr.lvl.veryConsistent")}</b></div>
            <div className="lr-row"><span>{t("lr.stat.home")}</span><b>✓</b></div>
          </div>
          <div className="lr-lock">
            <span className="lr-lock-icon"><Lock /></span>
            <p className="lr-lock-title">{t("lr.locked.title", { name: first })}</p>
            <p className="lr-lock-text">{t("lr.locked.text")}</p>
            <a className="lr-cta" href="/upgrade?addon=location">{t("lr.locked.cta")}</a>
          </div>
        </div>
      )}

      {info && <ReportSheet owned={owned} first={first} onClose={() => setInfo(false)} />}
    </section>
  );
}

function Summary({ r, first, who }: { r: LocationReport; first: string; who?: string }) {
  const partial = r.sharedDays < 7;
  return (
    <div className={`lr-hero is-${r.verdict}`}>
      <div className="lr-hero-meta">
        {who ? <p className="lr-hero-who">{who}</p> : <span />}
        <span className="lr-hero-period">{t("lr.period", { period: r.period })}</span>
      </div>
      <div className="lr-hero-top">
        <span className="lr-hero-ring" style={{ ["--pct" as string]: r.score }} role="img" aria-label={t("lr.score", { score: r.score })}>
          <b>{r.score}%</b>
        </span>
        <div className="lr-hero-text">
          <strong>{t(`lr.verdict.${r.verdict}`)}</strong>
          <span>{t(`lr.verdict.${r.verdict}.sub`)}</span>
          <span className="lr-hero-badge">{t(partial ? "lr.badge.partial" : "lr.badge.full")}</span>
        </div>
      </div>
      <p className="lr-hero-short">{t(`lr.short.${r.verdict}`, { name: first })}</p>
    </div>
  );
}

function Partial({ r, first }: { r: LocationReport; first: string }) {
  if (r.sharedDays >= 7) return null;
  const off = 7 - r.sharedDays;
  return (
    <p className="lr-partial" role="note">
      <b>{t("lr.partial.title")}</b>{" "}
      {r.offToday && off === 1 ? t("lr.partial.today", { name: first }) : t("lr.partial.week", { name: first, off, on: r.sharedDays })}
    </p>
  );
}

const ICONS = {
  work: <path d="M4 8h16v11H4zM9 8V5.5h6V8M4 13h16" />,
  family: <path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 20c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5M13.5 15.2c1-.5 2.2-.7 3.5-.7 2.5 0 4.5 2 4.5 5.5" />,
  outing: <path d="M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0" />,
  home: <path d="M4 11 12 4l8 7M6.5 9.5V20h11V9.5" />,
  travel: <path d="M3 16.5 21 9l-3-2-6 2.2L7 6 5.5 7l3 3.5L4 12l-1.5-1-1 1z" />,
  off: <path d="M4 4l16 16M9.5 5.2A6.5 6.5 0 0 1 18.5 10c0 1.6-.6 3.3-1.4 4.8M14.8 18.3C13.4 19.9 12 21 12 21s-6.5-5.8-6.5-11c0-.8.1-1.6.4-2.3" />,
  miss: <path d="M12 7v6M12 17h.01" />,
  evening: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />,
  city: <path d="M12 21s-6.5-5.8-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.2-6.5 11-6.5 11z" />,
  trend: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
};
const Ico = ({ k, size = 18 }: { k: keyof typeof ICONS; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[k]}</svg>
);

/** Does the routine back up what the profile says? */
function ProfileCheck({ r, city }: { r: LocationReport; city?: string }) {
  const rate = r.weekdaysShared ? r.officeDays / r.weekdaysShared : 0;
  const checks = [
    { ok: rate >= 0.6, label: t("lr.check.job"), value: t(`lr.work.${r.workType}`) },
    { ok: r.homeCityMatches, label: t("lr.check.city"), value: r.homeCityMatches ? t("lr.check.cityOk", { city: city ?? "" }) : t("lr.differs") },
    { ok: r.sameHome, label: t("lr.check.home"), value: t(r.sameHome ? "lr.check.homeOk" : "lr.check.homeVaries") },
  ];
  const n = checks.filter((c) => c.ok).length;
  return (
    <div className="lr-check">
      <div className="lr-check-head">
        <h4 className="lr-h4">{t("lr.check.title")}</h4>
        <span className={`lr-check-count${n < 3 ? " is-low" : ""}`}>{t("lr.check.count", { n })}</span>
      </div>
      <ul>
        {checks.map((c) => (
          <li key={c.label}>
            <Mark ok={c.ok} />
            <span>{c.label}</span>
            <b>{c.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Simple activity view: no clock times (they can mislead), only how the week looked. */
function Activity({ r, first, city }: { r: LocationReport; first: string; city?: string }) {
  const rate = r.weekdaysShared ? r.officeDays / r.weekdaysShared : 0;
  const trend = r.weeks[3] - r.weeks[0];
  const weekend = r.days.filter((d) => d.weekend && d.activity).map((d) => d.activity);
  const tiles: { k: keyof typeof ICONS; label: string; value: string; ok: boolean }[] = [
    { k: "work", label: t("lr.act.work"), value: t(rate >= 0.8 ? "lr.lvl.regular" : rate >= 0.6 ? "lr.lvl.mostly" : "lr.lvl.irregular"), ok: rate >= 0.6 },
    { k: "family", label: t("lr.act.weekend"), value: t(`lr.lvl.wk.${r.weekends}`), ok: r.weekends !== "away" },
    { k: "evening", label: t("lr.act.evening"), value: t(r.lateNights === 0 ? "lr.lvl.home" : r.lateNights === 1 ? "lr.lvl.sometimes" : "lr.lvl.often"), ok: r.lateNights <= 1 },
    { k: "city", label: t("lr.act.city"), value: r.homeCityMatches ? (city ?? t("lr.lvl.cityOk")) : t("lr.differs"), ok: r.homeCityMatches },
    { k: "travel", label: t("lr.act.travel"), value: r.trips === 0 ? t("lr.lvl.noTrips") : t("lr.lvl.trips", { n: r.trips }), ok: true },
    { k: "trend", label: t("lr.act.trend"), value: t(trend > 5 ? "lr.trend.up" : trend < -5 ? "lr.trend.down" : "lr.trend.steady"), ok: trend >= -5 },
  ];
  return (
    <>
      <h4 className="lr-h4">{t("lr.week.label")}</h4>
      <div className="lr-days">
        {r.days.map((d, i) => {
          const kind: keyof typeof ICONS = !d.shared ? "off" : d.weekend ? (d.activity ?? "home") : d.atWork ? "work" : "miss";
          return (
            <div key={i} className={`lr-dtile is-${kind}${i === 6 ? " is-today" : ""}`}>
              <span className="lr-dtile-day">{d.day}</span>
              <span className="lr-dtile-icon"><Ico k={kind} size={16} /></span>
              <span className="lr-dtile-label">{t(`lr.kind.${kind}`)}</span>
            </div>
          );
        })}
      </div>
      {weekend.length > 0 && <p className="lr-wkline">{t("lr.wkline", { name: first, what: weekend.map((w) => t(`lr.kind.long.${w}`)).join(t("lr.and")) })}</p>}

      <ProfileCheck r={r} city={city} />

      <h4 className="lr-h4">{t("lr.act.title")}</h4>
      <div className="lr-tiles">
        {tiles.map((x) => (
          <div key={x.k} className={`lr-tile is-${x.k}${x.ok ? "" : " is-low"}`}>
            <span className="lr-tile-icon"><Ico k={x.k} /></span>
            <b>{x.value}</b>
            <span>{x.label}</span>
          </div>
        ))}
      </div>

      <div className="lr-trust">
        {["consent", "private", "fresh"].map((k) => (
          <span key={k}>{t(`lr.trust.${k}`)}</span>
        ))}
      </div>
    </>
  );
}

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
const STOP = {
  onPointerDown: stop,
  onPointerMove: stop,
  onPointerUp: stop,
  onPointerCancel: stop,
  onTouchStart: stop,
  onTouchMove: stop,
  onTouchEnd: stop,
  onWheel: stop,
  onScroll: stop,
};

/** The (i) popup: what Location match is for, a sample report of a sample match, and how to read it. */
function ReportSheet({ owned, first, onClose }: { owned: boolean; first: string; onClose: () => void }) {
  const sample = SAMPLE_REPORT;
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    // React passes portal events up to the profile panel: keep its drag and
    // swipe handlers from seeing touches made in this popup.
    <div className="lr-sheet-backdrop" onClick={onClose} {...STOP}>
      <div
        className="lr-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lr-sheet-title"
        tabIndex={-1}
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="lr-grip" aria-hidden="true" />
        <div className="lr-sheet-head">
          <div>
            <h2 id="lr-sheet-title">{t("lr.title")}</h2>
            <p>{t("lr.sheet.what")}</p>
          </div>
          <button type="button" className="lr-close" onClick={onClose} aria-label={t("lr.info.close")}>
            <Close />
          </button>
        </div>
        <div className="lr-sheet-body">
          <h3 className="lr-h3">{t("lr.uses.title")}</h3>
          <div className="lr-why">
            {(["work", "family", "lock"] as const).map((k, i) => (
              <div key={k} className={`lr-why-card is-${k}`}>
                <span className="lr-why-icon">{k === "lock" ? <Lock /> : <Ico k={k} />}</span>
                <b>{t(`lr.uses.t${i + 1}`)}</b>
                <span>{t(`lr.uses.${i + 1}`)}</span>
              </div>
            ))}
          </div>

          <div className="lr-sample-head">
            <h3 className="lr-h3">{t("lr.sample.title")}</h3>
          </div>
          <div className="lr-card lr-sample">
            <Summary r={sample} first="Priya" who={t("lr.sample.who")} />
            <Activity r={sample} first="Priya" city="Chennai" />
          </div>
          <p className="lr-sample-note">{t("lr.sample.note", { name: first })}</p>

          <h3 className="lr-h3">{t("lr.how.title")}</h3>
          <ol className="lr-how">
            {[1, 2, 3].map((n) => (
              <li key={n}>
                <span className="lr-how-num">{n}</span>
                <div>
                  <b>{t(`lr.how.t${n}`)}</b>
                  <span>{t(`lr.how.${n}`)}</span>
                </div>
              </li>
            ))}
          </ol>

          <h3 className="lr-h3">{t("lr.about.title")}</h3>
          <ul className="lr-about">
            {[1, 2, 3].map((n) => (
              <li key={n}>{t(`lr.about.${n}`)}</li>
            ))}
          </ul>
          <div className="lr-pills">
            {(["great", "good", "know"] as const).map((v) => (
              <div key={v} className={`lr-pill is-${v}`}>
                <b>{t(`lr.verdict.${v}`)}</b>
                <span>{t(`lr.scale.short.${v}`)}</span>
              </div>
            ))}
          </div>

          <h3 className="lr-h3">{t("lr.faq.title")}</h3>
          <div className="lr-faq">
            {[1, 2, 3, 4].map((n) => (
              <details key={n}>
                <summary>{t(`lr.faq.q${n}`)}</summary>
                <p>{t(`lr.faq.a${n}`)}</p>
              </details>
            ))}
          </div>
        </div>
        {!owned && (
          <div className="lr-sheet-foot">
            <a className="lr-cta is-block" href="/upgrade?addon=location">{t("lr.locked.cta")}</a>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
