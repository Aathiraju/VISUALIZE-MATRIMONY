"use client";

import { useEffect, useRef, useState } from "react";

import { AVATARS, PETS } from "@/lib/avatars";
import { initialValue, useSaved } from "@/lib/saved-answers";
import { SKIN_TONES, withSkin } from "@/lib/skin";

type Props = {
  skinTitle: string;
  skinLabels: string[];
  avatarTitle: string;
  avatarHint: string;
  petsTitle: string;
  petsHint: string;
};

// Register/1 questions for the profile video: skin tone + avatar on one
// screen (data-wz-group="look"), then pets on the next (data-wz-group="pets").
// Pets are optional and multi-select; they are saved as one comma-separated
// field, e.g. pets="dog,cat".
// The avatars follow the gender in the same form (picked, or decided by
// "profile for") and are repainted in the chosen skin tone.
export function LookPicker({
  skinTitle,
  skinLabels,
  avatarTitle,
  avatarHint,
  petsTitle,
  petsHint,
}: Props) {
  const saved = useSaved();
  const rootRef = useRef<HTMLDivElement>(null);
  const petsRef = useRef<HTMLDivElement>(null);
  const [skin, setSkin] = useState(initialValue(null, saved, "skin") || "2");
  const [avatar, setAvatar] = useState(
    initialValue(null, saved, "avatar") || "0",
  );
  const [pets, setPets] = useState<string[]>(() =>
    (saved.pets ?? "").split(",").filter((k) => PETS.some((p) => p.key === k)),
  );
  const [gender, setGender] = useState<"f" | "m">(
    saved.gender === "0" ? "f" : "m",
  );

  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form) return;
    const read = () => {
      const el = form.elements.namedItem("gender") as
        HTMLInputElement | HTMLSelectElement | null;
      setGender(el?.value === "0" ? "f" : "m"); // FEMALE = 0, MALE = 1
    };
    read();
    // "profile for" can decide the gender after its own re-render, so read late.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(read, 60);
    };
    form.addEventListener("change", later);
    return () => {
      form.removeEventListener("change", later);
      clearTimeout(timer);
    };
  }, []);

  const tone = Number(skin);

  function togglePet(key: string) {
    const next = pets.includes(key)
      ? pets.filter((k) => k !== key)
      : [...pets, key];
    setPets(next);
    // Tell the video preview: show the pets scene (or go back to the intro).
    const el = petsRef.current;
    el?.dispatchEvent(
      new CustomEvent("jodii-preview-scene", {
        bubbles: true,
        detail: next.length ? "pets" : null,
      }),
    );
    el?.dispatchEvent(new Event("input", { bubbles: true }));
  }

  return (
    <>
      <div ref={rootRef} className="look" data-wz-group="look">
        <h2 className="look-title">{skinTitle}</h2>
        <div className="skin-row" role="radiogroup" aria-label={skinTitle}>
          {SKIN_TONES.map((c, i) => {
            const value = String(i);
            const on = skin === value;
            return (
              <label
                key={value}
                className={`skin-dot${on ? " skin-dot-on" : ""}`}
                style={{ background: c }}
              >
                <input
                  type="radio"
                  name="skin"
                  value={value}
                  checked={on}
                  required
                  onChange={() => setSkin(value)}
                  aria-label={skinLabels[i] ?? value}
                />
              </label>
            );
          })}
        </div>

        <h2 className="look-title">{avatarTitle}</h2>
        <p className="avatar-hint">{avatarHint}</p>
        <div className="avatar-grid" role="radiogroup" aria-label={avatarTitle}>
          {AVATARS[gender].map((a, i) => {
            const value = String(i);
            const on = avatar === value;
            return (
              <label
                key={`${gender}${value}`}
                className={`avatar-card${on ? " avatar-card-on" : ""}`}
              >
                <input
                  type="radio"
                  name="avatar"
                  value={value}
                  checked={on}
                  required
                  onChange={() => setAvatar(value)}
                  aria-label={a.label}
                />
                <span
                  className="avatar-pic"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: withSkin(a.svg, tone) }}
                />
                <span className="avatar-name">{a.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div ref={petsRef} className="look" data-wz-group="pets">
        <h2 className="look-title">{petsTitle} <span style={{ color: "#b5b5b5", fontWeight: 400 }}>(Optional)</span></h2>
        <p className="avatar-hint">{petsHint}</p>
        {/* Not type=hidden: the question flow only makes a screen for visible
          inputs. Optional, so Next works with no pet picked. */}
        <input
          className="visually-hidden"
          type="text"
          name="pets"
          value={pets.join(",")}
          readOnly
          tabIndex={-1}
          aria-hidden="true"
        />
        <div className="pet-row">
          {PETS.map((p) => {
            const on = pets.includes(p.key);
            return (
              <button
                key={p.key}
                type="button"
                className={`pet-card${on ? " pet-card-on" : ""}`}
                aria-pressed={on}
                onClick={() => togglePet(p.key)}
              >
                <span
                  className="pet-pic"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: p.svg }}
                />
                <span className="avatar-name">{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
