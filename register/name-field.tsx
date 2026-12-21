"use client";

import { textPrompt } from "@/app/register/prompt";

import { useEffect, useId, useRef, useState } from "react";

// Allowed characters: any unicode letter (Latin/Tamil/Devanagari/etc.),
// spaces, dot, apostrophe, hyphen. Must start with a letter so that
// punctuation-only inputs like ".john" / "'john" are rejected.
const NAME_PATTERN = /^\p{L}[\p{L}\p{M}\s.'\-]*$/u;
const MIN_NAME_LENGTH = 3;

export function isValidName(value: string) {
  return NAME_PATTERN.test(value) && value.trim().length >= MIN_NAME_LENGTH;
}

type Props = {
  name: string;
  label: string;
  defaultValue?: string;
  required?: boolean;
  invalidMessage: string;
  /** Inline error to surface when required + empty on submit. */
  requiredMessage?: string;
  /** Error set externally (e.g. AI name/gender validation). Cleared when user starts typing. Blocks submit. */
  externalError?: string | null;
  /**
   * Non-blocking notice set externally (e.g. AI name/gender mismatch).
   * Rendered with the same red error styling but does not block submit.
   */
  externalWarning?: string | null;
  /** Called on every input change, regardless of validity. */
  onChange?: (value: string) => void;
};

export function NameField({
  name,
  label,
  defaultValue,
  required,
  invalidMessage,
  requiredMessage,
  externalError,
  externalWarning,
  onChange,
}: Props) {
  const [formatError, setFormatError] = useState<string | null>(() =>
    defaultValue && !isValidName(defaultValue) ? invalidMessage : null,
  );
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync external error into the input's custom validity so the browser
  // blocks native form submission. Only applies when there is no local format
  // error (format errors already own setCustomValidity via validate()).
  useEffect(() => {
    const input = inputRef.current;
    if (!input || formatError) return;
    input.setCustomValidity(externalError ?? "");
  }, [externalError, formatError]);

  const displayError = formatError ?? externalError ?? externalWarning ?? null;

  function validate(input: HTMLInputElement) {
    const v = input.value;
    if (v === "") {
      input.setCustomValidity(externalError ?? "");
      setFormatError(null);
      return;
    }
    const isValid = isValidName(v);
    if (isValid) {
      input.setCustomValidity(externalError ?? "");
      setFormatError(null);
    } else {
      input.setCustomValidity(invalidMessage);
      setFormatError(invalidMessage);
    }
  }

  function handleInvalid(input: HTMLInputElement) {
    if (input.value === "" && requiredMessage) {
      input.setCustomValidity(requiredMessage);
      setFormatError(requiredMessage);
    } else {
      validate(input);
    }
  }

  return (
    <div className={`field${displayError ? " has-error" : ""}`}>
      <input
        ref={inputRef}
        name={name}
        type="text"
        placeholder=" "
        autoComplete="one-time-code"
        required={required}
        defaultValue={defaultValue ?? ""}
        aria-invalid={displayError ? true : undefined}
        aria-describedby={displayError ? errorId : undefined}
        onInput={(e) => {
          validate(e.currentTarget);
          onChange?.(e.currentTarget.value);
        }}
        onInvalid={(e) => {
          e.preventDefault();
          handleInvalid(e.currentTarget);
        }}
        onBlur={(e) => validate(e.currentTarget)}
      />
      <label data-float={label}>{textPrompt(label)}</label>
      {displayError ? (
        <p id={errorId} role="alert" className="error-text">
          {displayError}
        </p>
      ) : null}
    </div>
  );
}
