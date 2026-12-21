"use client";

import { useEffect, useRef, useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import { MALE, minAgeFor } from "@/lib/profile-role";

type Props = {
  label: string;
  requiredMessage?: string;
  minAgeMaleMessage?: string;
  minAgeFemaleMessage?: string;
};

const AGES = Array.from({ length: 70 - 18 + 1 }, (_, i) => {
  const n = 18 + i;
  return { id: n, name: String(n) };
});

// Replaces the date-of-birth dropdowns: one "age" field, with the same
// minimum-age rule (21 for men, 18 for women). Gender lives in a sibling
// component on the same <form>, so it is read from the form element.
export function AgeField({ label, requiredMessage, minAgeMaleMessage, minAgeFemaleMessage }: Props) {
  const saved = useSaved();
  const [age, setAge] = useState(initialValue(undefined, saved, "age"));
  const [ageError, setAgeError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    const formEl = root?.closest("form");
    if (!root || !formEl) return;
    const select = root.querySelector<HTMLSelectElement>('select[name="age"]');

    function readGender(): number | null {
      const el = formEl!.elements.namedItem("gender") as HTMLInputElement | HTMLSelectElement | null;
      if (!el || !el.value) return null;
      const n = Number(el.value);
      return Number.isFinite(n) ? n : null;
    }

    function validate() {
      const gender = readGender();
      const minAge = minAgeFor(gender);
      if (!age || minAge == null || Number(age) >= minAge) {
        select?.setCustomValidity("");
        setAgeError(null);
        return;
      }
      const msg = (gender === MALE ? minAgeMaleMessage : minAgeFemaleMessage) ?? `Minimum age is ${minAge}`;
      select?.setCustomValidity(msg);
      setAgeError(msg);
    }

    // Re-check after React commits too: a profile_for change can swap the
    // auto-inferred gender input after the change event fires.
    let pending: ReturnType<typeof setTimeout> | null = null;
    function onChange() {
      validate();
      if (pending) clearTimeout(pending);
      pending = setTimeout(() => {
        pending = null;
        validate();
      }, 0);
    }

    validate();
    formEl.addEventListener("change", onChange);
    return () => {
      formEl.removeEventListener("change", onChange);
      if (pending) clearTimeout(pending);
    };
  }, [age, minAgeMaleMessage, minAgeFemaleMessage]);

  return (
    <div ref={rootRef}>
      <SectionedSelect
        name="age"
        label={label}
        groups={[{ label: "_", items: AGES }]}
        value={age}
        onChange={setAge}
        required
        requiredMessage={requiredMessage}
      />
      {ageError ? (
        <p role="alert" className="dob-error">
          {ageError}
        </p>
      ) : null}
    </div>
  );
}
