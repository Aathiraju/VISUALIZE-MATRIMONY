"use client";

import { useEffect, useState } from "react";

import { useToast } from "../../matches/toast";
import { PHOTO_KEY } from "@/lib/onboarding-payload";
import { readProfileId } from "@/lib/profile-id";
import { t } from "@/lib/t";
import { BottomSheet, Icon, OptionList } from "../menu-ui";
import { ageOf, display, readMine, saveEdits, SECTIONS, type Field, type FieldKey, type Mine, type Profile } from "../my-profile";

// Sample Vision Jodii ID until the backend assigns one.
const VISION_JODII_ID = "VJ4821";

// /menu/profile: the user's own details, one compact row per answer.
// Tapping a row edits just that value here; nothing goes back through
// the onboarding pages.

const LONG: FieldKey[] = ["about_me", "daily_routine", "partner_expectations"];
// Changing these makes the next answer's old value invalid.
const DEPENDENTS: Partial<Record<FieldKey, FieldKey>> = { religion: "caste", state: "city" };

export function ProfileEditor() {
  const toast = useToast();
  const showToast = toast.show;
  const [mine, setMine] = useState<Mine | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Field | null>(null);
  useEffect(() => {
    setMine(readMine());
    setProfileId(readProfileId());
    // back from the photo page (?photo=1): confirm, then drop the flag
    const url = new URL(window.location.href);
    if (url.searchParams.get("photo") === "1") {
      if (sessionStorage.getItem(PHOTO_KEY)) showToast(t("menu.edit.photoSaved"));
      url.searchParams.delete("photo");
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
    }
  }, [showToast]);

  const save = (key: FieldKey, value: string) => {
    const change: Partial<Profile> = { [key]: value };
    const dep = DEPENDENTS[key];
    if (dep && mine && mine.profile[key] !== value) change[dep] = "";
    saveEdits(change);
    setMine(readMine());
    setEditing(null);
    toast.show(dep && change[dep] === "" ? t("menu.edit.savedPick", { field: t(`menu.field.${dep}`) }) : t("menu.edit.saved"));
  };

  const p = mine?.profile;
  const age = p ? ageOf(p.dob) : undefined;

  return (
    <div className="menu-screen">
      <header className="menu-subhead">
        <a className="menu-back" href="/menu" aria-label={t("menu.edit.back")}>
          <Icon name="back" size={24} width={2} />
        </a>
        <h1>{t("menu.edit.title")}</h1>
      </header>

      <main className="menu-body is-compact">
        <div className="menu-me-head">
          <a className="menu-avatar is-lg" href="/photo?from=profile" aria-label={t("menu.edit.changePhoto")}>
            {mine?.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mine.photo} alt="" />
            ) : (
              <span>{p?.name?.[0]?.toUpperCase() ?? ""}</span>
            )}
            <span className="menu-avatar-badge" aria-hidden="true"><Icon name="camera" size={14} width={2} /></span>
          </a>
          <div className="menu-me-text">
            <strong>{p?.name || "\u00a0"}</strong>
            <span>{[age ? t("menu.profile.age", { age }) : "", p?.city, p?.occupation].filter(Boolean).join(" · ") || "\u00a0"}</span>
            {profileId && <small>{t("menu.profile.id", { id: profileId })}</small>}
            <a className="menu-link" href="/photo?from=profile">{t(mine?.photo ? "menu.edit.changePhotoShort" : "menu.edit.addPhoto")}</a>
          </div>
        </div>

        {SECTIONS.map((s, i) => (
          <section key={s.id} aria-labelledby={`sec-${s.id}`}>
            <h2 className="menu-section" id={`sec-${s.id}`}>{t(`menu.group.${s.id}`)}</h2>
            <div className="menu-group">
              {i === 0 && (
                // read-only: the ID is given by Vision Jodii, not edited
                <div className="menu-frow is-static">
                  <span className="menu-frow-label">{t("menu.field.visionId")}</span>
                  <span className="menu-frow-value">{VISION_JODII_ID}</span>
                  {/* same width as the edit arrow, so the value lines up with the rows below */}
                  <span className="menu-chev is-blank" aria-hidden="true"><Icon name="chevron" size={16} /></span>
                </div>
              )}
              {s.fields.map((f) => {
                const value = p ? display(f.key, p[f.key]) : "";
                const long = LONG.includes(f.key);
                return (
                  <button key={f.key} type="button" className={`menu-frow${long ? " is-long" : ""}`} onClick={() => setEditing(f)}>
                    <span className="menu-frow-label">{t(`menu.field.${f.key}`)}</span>
                    <span className={`menu-frow-value${value ? "" : " is-empty"}`}>{value || t("menu.edit.add")}</span>
                    <span className="menu-chev"><Icon name="chevron" size={16} /></span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </main>

      {editing && p && <EditSheet field={editing} profile={p} onClose={() => setEditing(null)} onSave={save} />}
      {toast.node}
    </div>
  );
}

function EditSheet({ field, profile, onClose, onSave }: { field: Field; profile: Profile; onClose: () => void; onSave: (k: FieldKey, v: string) => void }) {
  const { key, editor } = field;
  const label = t(`menu.field.${key}`);
  const [draft, setDraft] = useState(profile[key]);
  const [chips, setChips] = useState<string[]>(() => profile[key].split(",").map((s) => s.trim()).filter(Boolean));

  if (editor.type === "select") {
    const options = editor.options(profile);
    return (
      <BottomSheet title={label} onClose={onClose}>
        {options.length ? (
          <OptionList label={label} value={profile[key]} options={options.map((o) => ({ value: o, title: o }))} onPick={(v) => onSave(key, v)} />
        ) : (
          <p className="menu-sheet-empty">{t("menu.edit.noOptions")}</p>
        )}
      </BottomSheet>
    );
  }

  const value = editor.type === "chips" ? chips.join(", ") : draft.trim();
  const required = key === "name" || key === "dob";
  const ready = value !== profile[key] && (!required || value.length > 0);
  const year = new Date().getFullYear();
  const footer = (
    <button type="button" className="menu-btn is-primary" disabled={!ready} onClick={() => onSave(key, value)}>
      {t("menu.edit.save")}
    </button>
  );

  return (
    <BottomSheet title={label} subtitle={editor.type === "chips" ? t("menu.edit.pickMany") : undefined} onClose={onClose} footer={footer}>
      {editor.type === "text" && (
        <input className="menu-input" value={draft} maxLength={editor.max} onChange={(e) => setDraft(e.target.value)} autoFocus aria-label={label} />
      )}
      {editor.type === "textarea" && (
        <>
          <textarea className="menu-input is-area" value={draft} maxLength={editor.max} onChange={(e) => setDraft(e.target.value)} rows={5} autoFocus aria-label={label} />
          <p className="menu-count">{draft.length}/{editor.max}</p>
        </>
      )}
      {editor.type === "date" && (
        <input
          className="menu-input"
          type="date"
          value={draft}
          min={`${year - 70}-01-01`}
          max={`${year - 18}-12-31`}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={label}
        />
      )}
      {editor.type === "chips" && (
        <div className="menu-chips">
          {editor.options.map((o) => {
            const on = chips.includes(o);
            return (
              <button
                key={o}
                type="button"
                aria-pressed={on}
                className={`menu-chip${on ? " is-on" : ""}`}
                onClick={() => setChips((c) => (on ? c.filter((x) => x !== o) : [...c, o]))}
              >
                {on && <Icon name="check" size={14} width={2.4} />}
                {o}
              </button>
            );
          })}
        </div>
      )}
    </BottomSheet>
  );
}
