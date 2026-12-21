"use client";

import { useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { CitySelect } from "@/app/register/city-select";
import { StateSelect } from "@/app/register/state-select";
import type {
  DistrictSectionKey,
  StateGroup,
  StateSectionKey,
} from "@/lib/ref-types";

type Answer = "yes" | "no";

type Props = {
  /** Locale used to load the district list for the chosen home-town state. */
  lang: string;
  stateGroups: StateGroup[];
  savedSameAsCurrent?: string | number;
  savedHomeState?: string | number;
  savedHomeCity?: string | number;
  copy: {
    question: string;
    yes: string;
    no: string;
    title: string;
    /** Shown under the Yes / No pills when the user submits without choosing. */
    requiredMessage: string;
    stateLabel: string;
    cityLabel: string;
    stateRequired: string;
    cityRequired: string;
    stateSections: Record<StateSectionKey, string>;
    citySections: Record<DistrictSectionKey, string>;
  };
};

function initialAnswer(
  savedSameAsCurrent: Props["savedSameAsCurrent"],
  savedHomeState: Props["savedHomeState"],
): Answer | null {
  if (savedSameAsCurrent === "no") return "no";
  if (savedSameAsCurrent === "yes") return "yes";
  // Older saves have no answer; a stored home state means they chose "No".
  // Otherwise nothing is preselected: the user must choose Yes or No.
  return savedHomeState != null && savedHomeState !== "" ? "no" : null;
}

/**
 * "Is your home town same as current location?" + the Home town details
 * (State / District) that appear only when the answer is "No".
 *
 * Fields: home_same_as_current ("yes" | "no"), home_state, home_city.
 * The answer is required and starts unselected. The state / district inputs
 * are mounted only for "No", so nothing is submitted (or required) while the
 * answer is "Yes".
 *
 * This component is intentionally not wired into the Page 2 form yet; the
 * caller decides when to render it (e.g. only for Gujarati / Bengali).
 */
export function HomeTownSection({
  lang,
  stateGroups,
  savedSameAsCurrent,
  savedHomeState,
  savedHomeCity,
  copy,
}: Props) {
  const saved = useSaved();
  const [answer, setAnswer] = useState<Answer | null>(
    initialAnswer(savedSameAsCurrent ?? saved.home_same_as_current, savedHomeState ?? saved.home_state),
  );
  const [error, setError] = useState<string | null>(null);

  const options: { value: Answer; label: string }[] = [
    { value: "yes", label: copy.yes },
    { value: "no", label: copy.no },
  ];

  return (
    <>
      <fieldset className="ht-group">
        <legend className="ht-question">{copy.question}</legend>
        <div className="ht-options">
          {options.map((o) => {
            const selected = answer === o.value;
            return (
              <label
                key={o.value}
                className={selected ? "ht-pill ht-pill-selected" : "ht-pill"}
              >
                <input
                  type="radio"
                  className="ht-radio-input"
                  name="home_same_as_current"
                  value={o.value}
                  checked={selected}
                  required
                  onChange={() => {
                    setAnswer(o.value);
                    setError(null);
                  }}
                  // Block submit like the other required fields, but show our own
                  // message instead of the browser tooltip.
                  onInvalid={(e) => {
                    e.preventDefault();
                    setError(copy.requiredMessage);
                  }}
                />
                <span className="ht-radio" aria-hidden="true">
                  {selected ? (
                    <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
                      <path
                        d="M1 3l2 2 4-4"
                        stroke="#fff"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : null}
                </span>
                <span className="ht-pill-text">{o.label}</span>
              </label>
            );
          })}
        </div>
        {error ? (
          <p role="alert" className="ht-error">
            {error}
          </p>
        ) : null}
      </fieldset>

      {answer === "no" ? (
        <div className="section">
          <h2 className="section-title">{copy.title}</h2>
          <StateSelect
            name="home_state"
            label={copy.stateLabel}
            groups={stateGroups}
            defaultValue={savedHomeState}
            required
            requiredMessage={copy.stateRequired}
            sectionLabels={copy.stateSections}
          />
          <CitySelect
            name="home_city"
            stateFieldName="home_state"
            label={copy.cityLabel}
            lang={lang}
            defaultValue={savedHomeCity}
            requiredMessage={copy.cityRequired}
            sectionLabels={copy.citySections}
          />
        </div>
      ) : null}
    </>
  );
}
