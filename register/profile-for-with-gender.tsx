"use client";

import { useEffect, useRef, useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { isValidName, NameField } from "@/app/register/name-field";
import {
  FEMALE,
  MALE,
  roleOf,
} from "@/lib/profile-role";
import type { RefItem } from "@/lib/ref-types";

type Props = {
  profileForOptions: RefItem[];
  profileForLabel: string;
  defaultProfileFor?: number | string;
  genderLabel: string;
  defaultGender?: number | string;
  maleLabel: string;
  femaleLabel: string;
  // Name field config — rendered inline so its label can react to the
  // selected profile_for value (e.g. "Son's Name" / "Daughter's Name").
  nameLabel: string;
  nameSonLabel: string;
  nameDaughterLabel: string;
  nameBrotherLabel: string;
  nameSisterLabel: string;
  nameFriendLabel: string;
  nameRelativeLabel: string;
  defaultName?: string;
  nameInvalidMessage: string;
  // Required-field error messages.
  profileForRequiredMessage?: string;
  nameRequiredMessage?: string;
  nameSonRequiredMessage?: string;
  nameDaughterRequiredMessage?: string;
  nameBrotherRequiredMessage?: string;
  nameSisterRequiredMessage?: string;
  nameFriendRequiredMessage?: string;
  nameRelativeRequiredMessage?: string;
  /** Used when profileFor implies "self" (no selection or "Myself"). */
  genderRequiredMessage?: string;
  /**
   * Template like "Please select your {profile}'s gender" — `{profile}` is
   * replaced with the selected profile-for label (e.g. "friend").
   */
  genderForRequiredTemplate?: string;
  /** Locale for AI name/gender validation API calls. */
  lang?: string;

  /** Shown when AI detects a name/gender mismatch (e.g. "Priya" + Male). */
  genderMismatchMessage?: string;
  
  validationErrorMessage?: string;

  waAccount?: string | null;
  /** Onboarding session ID, sent as DEVICEID on AI name/gender validation calls. */
  sessionId?: string;
};

const SELF = "1"; // ref-data profileCreatedBy: {"id":1,"name":"Myself"}

export function ProfileForWithGender({
  profileForOptions,
  profileForLabel,
  defaultProfileFor,
  genderLabel,
  defaultGender,
  maleLabel,
  femaleLabel,
  nameLabel,
  nameSonLabel,
  nameDaughterLabel,
  nameBrotherLabel,
  nameSisterLabel,
  nameFriendLabel,
  nameRelativeLabel,
  defaultName,
  nameInvalidMessage,
  profileForRequiredMessage,
  nameRequiredMessage,
  nameSonRequiredMessage,
  nameDaughterRequiredMessage,
  nameBrotherRequiredMessage,
  nameSisterRequiredMessage,
  nameFriendRequiredMessage,
  nameRelativeRequiredMessage,
  genderRequiredMessage,
  lang,
  genderMismatchMessage,
  validationErrorMessage,
  waAccount,
  sessionId,
}: Props) {
  const saved = useSaved();
  const initialName = initialValue(defaultName, saved, "name");
  // The profile is always created by the person themselves ("Myself"); the
  // "Profile for" question is no longer asked.
  const profileFor = SELF;
  const [gender, setGender] = useState<string>(initialValue(defaultGender, saved, "gender"));
  const [nameValue, setNameValue] = useState(initialName);
  const [genderRequiredError, setGenderRequiredError] = useState<string | null>(null);
  const [nameGenderValidationError, setNameGenderValidationError] = useState<string | null>(null);
  const [genderMismatchWarning, setGenderMismatchWarning] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const selectedItem = profileForOptions.find((o) => String(o.id) === profileFor);
  const selectedRole = roleOf(selectedItem?.id);

  const nameLabelByRole: Record<string, string> = {
    son: nameSonLabel,
    daughter: nameDaughterLabel,
    brother: nameBrotherLabel,
    sister: nameSisterLabel,
    friend: nameFriendLabel,
    relative: nameRelativeLabel,
  };
  const dynamicNameLabel = selectedRole
    ? (nameLabelByRole[selectedRole] ?? nameLabel)
    : nameLabel;

  const nameRequiredByRole: Record<string, string | undefined> = {
    son: nameSonRequiredMessage,
    daughter: nameDaughterRequiredMessage,
    brother: nameBrotherRequiredMessage,
    sister: nameSisterRequiredMessage,
    friend: nameFriendRequiredMessage,
    relative: nameRelativeRequiredMessage,
  };
  const dynamicNameRequired = selectedRole
    ? (nameRequiredByRole[selectedRole] ?? nameRequiredMessage)
    : nameRequiredMessage;

  const dynamicGenderRequired = genderRequiredMessage;

  async function triggerValidation(name: string, genderValue: string) {
    if (!lang || !name || !isValidName(name) || !genderValue) return;
    try {
      const url = `/api/validate-name?name=${encodeURIComponent(name)}&gender=${genderValue}&lang=${encodeURIComponent(lang)}${waAccount ? `&waAccount=${encodeURIComponent(waAccount)}` : ""}${sessionId ? `&sessionId=${encodeURIComponent(sessionId)}` : ""}`;
      const res = await fetch(url);
      if (!res.ok) {
        setNameGenderValidationError(validationErrorMessage ?? null);
        setGenderMismatchWarning(null);
        return;
      }
      const data = (await res.json()) as {
        ok: boolean;
        nameValid?: boolean;
        genderMatch?: boolean;
      };
      if (!data.ok) {
        setNameGenderValidationError(validationErrorMessage ?? null);
        setGenderMismatchWarning(null);
        return;
      }
      if (!data.nameValid) {
        setNameGenderValidationError(nameInvalidMessage);
        setGenderMismatchWarning(null);
      } else if (!data.genderMatch) {
        setNameGenderValidationError(null);
        setGenderMismatchWarning(genderMismatchMessage ?? null);
      } else {
        setNameGenderValidationError(null);
        setGenderMismatchWarning(null);
      }
    } catch {
      setNameGenderValidationError(validationErrorMessage ?? null);
      setGenderMismatchWarning(null);
    }
  }

  function scheduleValidation(name: string, genderValue: string) {
    clearTimeout(debounceRef.current);
    if (!isValidName(name) || !genderValue) return;
    debounceRef.current = setTimeout(() => {
       triggerValidation(name, genderValue);
    }, 600);
  }

  function handleNameChange(value: string) {
    setNameValue(value);
    setNameGenderValidationError(null); // Clear stale error immediately while typing
    setGenderMismatchWarning(null);
    scheduleValidation(value, gender);
  }

  function handleGenderChange(value: string) {
    setGender(value);
    setNameGenderValidationError(null);
    setGenderMismatchWarning(null);
    scheduleValidation(nameValue, value);
  }

  // Re-run validation once on mount so a saved name/gender that was already
  // flagged (invalid name, or a mismatch) still shows when the user navigates
  // back to this page (e.g. from page 2 via browser back).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void triggerValidation(nameValue, gender);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <fieldset className={`gender-radios${genderRequiredError ? " has-error" : ""}`}>
        <legend className="gender-legend">{/^(select|choose|enter)\b/i.test(genderLabel) ? genderLabel : `Select your ${genderLabel.charAt(0).toLowerCase()}${genderLabel.slice(1)}`}</legend>
        <div className="ht-options">
          {[
            { id: MALE, name: maleLabel },
            { id: FEMALE, name: femaleLabel },
          ].map((o) => {
            const value = String(o.id);
            const selected = gender === value;
            return (
              <label key={value} className={selected ? "ht-pill ht-pill-selected" : "ht-pill"}>
                <input
                  type="radio"
                  className="ht-radio-input"
                  name="gender"
                  value={value}
                  checked={selected}
                  required
                  onChange={() => {
                    handleGenderChange(value);
                    setGenderRequiredError(null);
                  }}
                  onInvalid={(e) => {
                    e.preventDefault();
                    setGenderRequiredError(dynamicGenderRequired ?? null);
                  }}
                />
                <span className="ht-radio" aria-hidden="true">
                  {selected ? (
                    <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
                      <path d="M1 3l2 2 4-4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : null}
                </span>
                <span className="ht-pill-text">{o.name}</span>
              </label>
            );
          })}
        </div>
        {genderRequiredError ? (
          <p role="alert" className="error-text">
            {genderRequiredError}
          </p>
        ) : null}
      </fieldset>

      {/* always "Myself": sent with the form, but not asked */}
      <input type="hidden" name="profile_for" value={profileFor} />

      <NameField
        name="name"
        label={dynamicNameLabel}
        defaultValue={initialName}
        required
        invalidMessage={nameInvalidMessage}
        requiredMessage={dynamicNameRequired}
        externalError={nameGenderValidationError}
        externalWarning={genderMismatchWarning}
        onChange={handleNameChange}
      />
    </>
  );
}
