"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { useToast } from "../matches/toast";
import { PHOTO_KEY } from "@/lib/onboarding-payload";
import { readProfileId } from "@/lib/profile-id";
import { t } from "@/lib/t";
import { queryDevice, requestDevice, watchDevice, type Device, type DeviceState } from "./device-access";
import { BottomSheet, Icon, OptionList, useSheetBehaviour, type IconName } from "./menu-ui";
import { ageOf, readMine, type Mine } from "./my-profile";

// Menu tab: my profile card (edit, photo, profile strength), membership,
// privacy & device permissions, log out and delete. On this device only:
// answers in sessionStorage, the privacy choice in localStorage, device
// permissions in the browser.

type Audience = "everyone" | "liked" | "none";
type PrivacyKey = "photo" | "location";
type Privacy = Record<PrivacyKey, Audience>;

const PRIVACY_KEY = "jodii:privacy";
const DEFAULT_PRIVACY: Privacy = { photo: "everyone", location: "none" };
const AUDIENCES: Audience[] = ["everyone", "liked", "none"];
const DEVICE: Record<PrivacyKey, Device> = { photo: "camera", location: "location" };

function readPrivacy(): Privacy {
  try {
    return { ...DEFAULT_PRIVACY, ...(JSON.parse(localStorage.getItem(PRIVACY_KEY) ?? "{}") as Partial<Privacy>) };
  } catch {
    return DEFAULT_PRIVACY;
  }
}

/** Forget this user on this device: every "jodii:" key in session (and local) storage. */
function clearLocalData(alsoLocal: boolean) {
  const wipe = (s: Storage) => {
    for (const k of Object.keys(s)) if (k.startsWith("jodii:")) s.removeItem(k);
  };
  wipe(sessionStorage);
  if (alsoLocal) wipe(localStorage);
}

type Sheet =
  | { kind: "privacy"; what: PrivacyKey }
  // the device-permission step before a setting that needs it is saved
  | { kind: "device"; what: PrivacyKey; who: Audience | null; state: DeviceState; busy?: boolean }
  | { kind: "logout" }
  | { kind: "delete" };

export function MenuScreen() {
  const router = useRouter();
  const toast = useToast();
  const showToast = toast.show;
  const [mine, setMine] = useState<Mine | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [privacy, setPrivacy] = useState<Privacy>(DEFAULT_PRIVACY);
  const [device, setDevice] = useState<Record<PrivacyKey, DeviceState>>({ photo: "prompt", location: "prompt" });
  const [sheet, setSheet] = useState<Sheet | null>(null);

  // Browser storage and permissions: read after mount so the server render matches.
  useEffect(() => {
    setMine(readMine());
    setProfileId(readProfileId());
    setPrivacy(readPrivacy());
    const stops = (["photo", "location"] as const).map((k) => {
      void queryDevice(DEVICE[k]).then((s) => setDevice((d) => ({ ...d, [k]: s })));
      return watchDevice(DEVICE[k], (s) => setDevice((d) => ({ ...d, [k]: s })));
    });
    // back from the photo page (?photo=1): confirm, then drop the flag
    const url = new URL(window.location.href);
    if (url.searchParams.get("photo") === "1") {
      if (sessionStorage.getItem(PHOTO_KEY)) showToast(t("menu.edit.photoSaved"));
      url.searchParams.delete("photo");
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
    }
    return () => stops.forEach((stop) => stop());
  }, [showToast]);

  const savePrivacy = (what: PrivacyKey, who: Audience) => {
    const next = { ...privacy, [what]: who };
    setPrivacy(next);
    localStorage.setItem(PRIVACY_KEY, JSON.stringify(next));
  };

  // Showing a photo / location to others needs the device permission first.
  const choose = (what: PrivacyKey, who: Audience) => {
    if (who === "none" || device[what] === "granted") {
      savePrivacy(what, who);
      setSheet(null);
      toast.show(t("menu.privacy.saved"));
      return;
    }
    setSheet({ kind: "device", what, who, state: device[what] });
  };

  const askDevice = async (what: PrivacyKey, who: Audience | null) => {
    setSheet({ kind: "device", what, who, state: device[what], busy: true });
    const state = await requestDevice(DEVICE[what]);
    setDevice((d) => ({ ...d, [what]: state === "dismissed" ? "prompt" : state }));
    if (state === "granted") {
      if (who) savePrivacy(what, who);
      setSheet(null);
      toast.show(t(`menu.device.${what}.allowed`));
    } else if (state === "dismissed") {
      setSheet(null);
      toast.show(t("menu.device.dismissed"));
    } else {
      setSheet({ kind: "device", what, who, state });
    }
  };

  const recheck = async (what: PrivacyKey, who: Audience | null) => {
    const state = await queryDevice(DEVICE[what]);
    setDevice((d) => ({ ...d, [what]: state }));
    if (state === "denied" || state === "unsupported") {
      toast.show(t("menu.device.stillBlocked"));
      return;
    }
    void askDevice(what, who);
  };

  const finish = (kind: "logout" | "delete") => {
    clearLocalData(kind === "delete");
    setSheet(null);
    router.replace("/");
  };

  const close = () => setSheet(null);
  const p = mine?.profile;
  const age = p ? ageOf(p.dob) : undefined;

  return (
    <div className="menu-screen">
      {/* profile header */}
      <header className="menu-top">
        <h1 className="menu-top-title">{t("menu.title")}</h1>
        <div className="menu-top-profile">
          <a className="menu-avatar is-top" href="/photo?from=menu" aria-label={t("menu.edit.changePhoto")}>
            {mine?.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mine.photo} alt="" />
            ) : (
              <span>{p?.name?.[0]?.toUpperCase() ?? ""}</span>
            )}
            <span className="menu-avatar-badge" aria-hidden="true"><Icon name="camera" size={12} width={2} /></span>
          </a>
          <div className="menu-top-text">
            <strong>{p?.name || "\u00a0"}</strong>
            <span>{[age ? t("menu.profile.age", { age }) : "", p?.city].filter(Boolean).join(" · ") || "\u00a0"}</span>
            <span className="menu-top-tags">
              <span className="menu-top-tag">{t("menu.profile.free")}</span>
              {profileId && <span className="menu-top-tag">{t("menu.profile.id", { id: profileId })}</span>}
            </span>
          </div>
        </div>
        <div className="menu-top-actions">
          <a className="menu-tbtn is-solid" href="/menu/profile">{t("menu.profile.edit")}</a>
          <a className="menu-tbtn" href="/photo?from=menu">{t(mine?.photo ? "menu.edit.changePhotoShort" : "menu.edit.addPhoto")}</a>
        </div>
      </header>

      <main className="menu-body">
        {/* membership */}
        <a className="menu-plan" href="/upgrade">
          <span className="menu-plan-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7.5 7.6 11 12 4.5 16.4 11 21 7.5 19.2 19H4.8z" /></svg>
          </span>
          <span className="menu-plan-text">
            <strong>{t("menu.plan.title")}</strong>
            <span>{t("menu.plan.body")}</span>
          </span>
          <span className="menu-plan-cta">{t("menu.plan.cta")}</span>
        </a>

        {/* privacy & permissions */}
        <h2 className="menu-section">{t("menu.privacy.title")}</h2>
        <div className="menu-list">
          {(["photo", "location"] as const).map((what) => (
            <ListRow
              key={what}
              icon={what === "photo" ? "media" : "pin"}
              label={t(`menu.privacy.${what}`)}
              sub={t("menu.privacy.visibleTo", { who: t(`menu.privacy.who.${privacy[what]}`) })}
              badge={{ text: t(`menu.device.badge.${device[what]}`), tone: device[what] === "granted" ? "ok" : device[what] === "denied" ? "warn" : "off" }}
              onClick={() => setSheet({ kind: "privacy", what })}
            />
          ))}
        </div>

        {/* account */}
        <h2 className="menu-section">{t("menu.account.title")}</h2>
        <div className="menu-list">
          <ListRow icon="logout" label={t("menu.logout")} onClick={() => setSheet({ kind: "logout" })} />
          <ListRow icon="trash" label={t("menu.delete")} danger onClick={() => setSheet({ kind: "delete" })} />
        </div>

        <p className="menu-foot">{t("menu.version")}</p>
      </main>

      {sheet?.kind === "privacy" && (
        <BottomSheet title={t(`menu.privacy.${sheet.what}`)} subtitle={t(`menu.privacy.${sheet.what}.desc`)} onClose={close}>
          <OptionList
            label={t(`menu.privacy.${sheet.what}`)}
            value={privacy[sheet.what]}
            options={AUDIENCES.map((who) => ({ value: who, title: t(`menu.privacy.who.${who}`), hint: t(`menu.privacy.who.${who}.desc`) }))}
            onPick={(who) => choose(sheet.what, who as Audience)}
          />
          <DeviceStatus
            what={sheet.what}
            state={device[sheet.what]}
            onAllow={() => setSheet({ kind: "device", what: sheet.what, who: null, state: device[sheet.what] })}
          />
        </BottomSheet>
      )}

      {sheet?.kind === "device" && (
        <DeviceSheet
          sheet={sheet}
          onCancel={close}
          onAllow={() => askDevice(sheet.what, sheet.who)}
          onRecheck={() => recheck(sheet.what, sheet.who)}
        />
      )}

      {(sheet?.kind === "logout" || sheet?.kind === "delete") && (
        <ConfirmSheet kind={sheet.kind} onCancel={close} onConfirm={() => finish(sheet.kind as "logout" | "delete")} />
      )}

      {toast.node}
    </div>
  );
}

function ListRow({
  icon,
  label,
  sub,
  badge,
  danger,
  onClick,
}: {
  icon: IconName;
  label: string;
  sub?: string;
  badge?: { text: string; tone: "ok" | "warn" | "off" };
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={`menu-lrow${danger ? " is-danger" : ""}`} onClick={onClick}>
      <span className="menu-ico"><Icon name={icon} size={20} width={1.7} /></span>
      <span className="menu-lrow-text">
        <span className="menu-lrow-label">{label}</span>
        {sub && <span className="menu-lrow-sub">{sub}</span>}
      </span>
      {badge && <span className={`menu-badge is-${badge.tone}`}>{badge.text}</span>}
      <span className="menu-chev"><Icon name="chevron" size={18} /></span>
    </button>
  );
}

/** Device permission line at the foot of the privacy sheet. */
function DeviceStatus({ what, state, onAllow }: { what: PrivacyKey; state: DeviceState; onAllow: () => void }) {
  const ok = state === "granted";
  return (
    <div className={`menu-device${ok ? " is-ok" : state === "denied" ? " is-blocked" : ""}`}>
      <span className="menu-device-dot" aria-hidden="true" />
      <span className="menu-device-text">
        <strong>{t(`menu.device.${what}.name`)}</strong>
        <span>{t(`menu.device.long.${state}`)}</span>
      </span>
      {!ok && state !== "unsupported" && (
        <button type="button" className="menu-device-btn" onClick={onAllow}>
          {t(state === "denied" ? "menu.device.howTo" : "menu.device.allow")}
        </button>
      )}
    </div>
  );
}

/** Before the browser prompt: why we ask. When blocked: how to turn it back on. */
function DeviceSheet({
  sheet,
  onCancel,
  onAllow,
  onRecheck,
}: {
  sheet: Extract<Sheet, { kind: "device" }>;
  onCancel: () => void;
  onAllow: () => void;
  onRecheck: () => void;
}) {
  const panelRef = useSheetBehaviour(onCancel);
  const { what, state, busy } = sheet;
  const blocked = state === "denied";
  const unsupported = state === "unsupported";
  const steps: ReactNode = blocked && (
    <ol className="menu-steps">
      {[1, 2, 3].map((n) => (
        <li key={n}>{t(`menu.device.step${n}`, { what: t(`menu.device.${what}.name`) })}</li>
      ))}
    </ol>
  );

  return (
    <div className="menu-backdrop" onClick={onCancel}>
      <div
        className="menu-sheet menu-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="menu-device-title"
        aria-describedby="menu-device-text"
        tabIndex={-1}
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="menu-grip" aria-hidden="true" />
        <span className={`menu-tile is-xl ${blocked || unsupported ? "is-red" : what === "photo" ? "is-blue" : "is-green"}`} aria-hidden="true">
          <Icon name={what === "photo" ? "media" : "pin"} size={28} width={1.7} />
        </span>
        <h2 id="menu-device-title">
          {t(unsupported ? "menu.device.unsupportedTitle" : blocked ? `menu.device.${what}.blockedTitle` : `menu.device.${what}.askTitle`)}
        </h2>
        <p id="menu-device-text">
          {t(unsupported ? `menu.device.${what}.unsupported` : blocked ? `menu.device.${what}.blocked` : `menu.device.${what}.ask`)}
        </p>
        {steps}
        <div className="menu-actions">
          {!unsupported && (
            <button type="button" className="menu-btn is-primary" onClick={blocked ? onRecheck : onAllow} disabled={busy}>
              {busy ? t("menu.device.waiting") : t(blocked ? "menu.device.tryAgain" : "menu.device.allow")}
            </button>
          )}
          <button type="button" className="menu-btn" onClick={onCancel}>
            {t(unsupported ? "menu.close" : "menu.device.notNow")}
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmSheet({ kind, onCancel, onConfirm }: { kind: "logout" | "delete"; onCancel: () => void; onConfirm: () => void }) {
  const panelRef = useSheetBehaviour(onCancel);
  const [typed, setTyped] = useState("");
  const word = t("menu.delete.word");
  const ready = kind === "logout" || typed.trim().toUpperCase() === word;

  return (
    <div className="menu-backdrop" onClick={onCancel}>
      <div
        className="menu-sheet menu-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="menu-confirm-title"
        aria-describedby="menu-confirm-text"
        tabIndex={-1}
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="menu-grip" aria-hidden="true" />
        <span className={`menu-tile is-xl ${kind === "delete" ? "is-red" : "is-grey"}`} aria-hidden="true">
          <Icon name={kind === "delete" ? "trash" : "logout"} size={26} width={1.7} />
        </span>
        <h2 id="menu-confirm-title">{t(`menu.${kind}.confirmTitle`)}</h2>
        <p id="menu-confirm-text">{t(`menu.${kind}.confirmText`)}</p>
        {kind === "delete" && (
          <label className="menu-field">
            <span>{t("menu.delete.typeLabel", { word })}</span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </label>
        )}
        <div className="menu-actions">
          <button type="button" className={`menu-btn is-primary${kind === "delete" ? " is-danger" : ""}`} onClick={onConfirm} disabled={!ready}>
            {t(`menu.${kind}.confirm`)}
          </button>
          <button type="button" className="menu-btn" onClick={onCancel}>
            {t("menu.cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
