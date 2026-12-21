"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { SectionedSelect } from "@/app/register/sectioned-select";
import { ageInYears, MALE, minAgeFor } from "@/lib/profile-role";
import type { RefItem } from "@/lib/ref-types";

type Props = {
  groupLabel: string;
  dobDates: RefItem[];
  dobMonths: RefItem[];
  dobYears: RefItem[];
  dateLabel: string;
  monthLabel: string;
  yearLabel: string;
  defaultDate?: number | string;
  defaultMonth?: number | string;
  defaultYear?: number | string;
  dateRequiredMessage?: string;
  monthRequiredMessage?: string;
  yearRequiredMessage?: string;
  minAgeMaleMessage?: string;
  minAgeFemaleMessage?: string;
};

function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function daysInMonth(month: number, year: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

function maxDayFor(m: number, y: number): number {
  if (!m) return 31;
  if (!y) return m === 2 ? 29 : [4, 6, 9, 11].includes(m) ? 30 : 31;
  return daysInMonth(m, y);
}

export function DateOfBirth({
  groupLabel,
  dobDates,
  dobMonths,
  dobYears,
  dateLabel,
  monthLabel,
  yearLabel,
  defaultDate,
  defaultMonth,
  defaultYear,
  dateRequiredMessage,
  monthRequiredMessage,
  yearRequiredMessage,
  minAgeMaleMessage,
  minAgeFemaleMessage,
}: Props) {
  const [date, setDate] = useState<string>(
    defaultDate != null ? String(defaultDate) : "",
  );
  const [month, setMonth] = useState<string>(
    defaultMonth != null ? String(defaultMonth) : "",
  );
  const [year, setYear] = useState<string>(
    defaultYear != null ? String(defaultYear) : "",
  );
  const [groupError, setGroupError] = useState<string | null>(null);
  const [ageError, setAgeError] = useState<string | null>(null);
  const labelId = useId();
  const errorId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);

  const maxDay = useMemo(
    () => maxDayFor(Number(month), Number(year)),
    [month, year],
  );

  const visibleDates = useMemo(
    () => dobDates.filter((d) => d.id <= maxDay),
    [dobDates, maxDay],
  );

  function clearGroupErrorIfComplete(d: string, m: string, y: string) {
    if (d && m && y) setGroupError(null);
  }

  function handleDateChange(next: string) {
    setDate(next);
    clearGroupErrorIfComplete(next, month, year);
  }
  function handleMonthChange(next: string) {
    setMonth(next);
    if (date !== "" && Number(date) > maxDayFor(Number(next), Number(year))) {
      setDate("");
      return;
    }
    clearGroupErrorIfComplete(date, next, year);
  }
  function handleYearChange(next: string) {
    setYear(next);
    if (date !== "" && Number(date) > maxDayFor(Number(month), Number(next))) {
      setDate("");
      return;
    }
    clearGroupErrorIfComplete(date, month, next);
  }

  function handleValidityFail() {
    // Single combined error for the whole DOB group — surfaces the message
    // for the first missing subfield in date → month → year order.
    if (!date && dateRequiredMessage) setGroupError(dateRequiredMessage);
    else if (!month && monthRequiredMessage) setGroupError(monthRequiredMessage);
    else if (!year && yearRequiredMessage) setGroupError(yearRequiredMessage);
  }

  // Cross-field min-age check. Gender lives in a sibling component on the
  // same <form>; read it from the form element (covers both the gender
  // dropdown and the auto-inferred hidden input for son/brother/etc.).
  // Re-validate whenever any form field changes. We also schedule a
  // deferred re-run after the current task: SectionedSelect dispatches
  // 'change' synchronously before React commits, so a profile_for change
  // that flips the auto-inferred gender hidden input is not yet visible to
  // form.elements at change-event time.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const formEl = root.closest("form");
    if (!formEl) return;

    const yearSelect = root.querySelector<HTMLSelectElement>(
      'select[name="dob_year"]',
    );

    function readGender(): number | null {
      const el = formEl!.elements.namedItem("gender") as
        | HTMLInputElement
        | HTMLSelectElement
        | null;
      if (!el || !el.value) return null;
      const n = Number(el.value);
      return Number.isFinite(n) ? n : null;
    }

    function validate() {
      if (!date || !month || !year) {
        if (yearSelect) yearSelect.setCustomValidity("");
        setAgeError(null);
        return;
      }
      const gender = readGender();
      const minAge = minAgeFor(gender);
      if (minAge == null) {
        if (yearSelect) yearSelect.setCustomValidity("");
        setAgeError(null);
        return;
      }
      const age = ageInYears(
        new Date(),
        Number(year),
        Number(month),
        Number(date),
      );
      if (age < minAge) {
        const msg =
          (gender === MALE ? minAgeMaleMessage : minAgeFemaleMessage) ??
          `Minimum age is ${minAge}`;
        setAgeError(msg);
        if (yearSelect) yearSelect.setCustomValidity(msg);
      } else {
        setAgeError(null);
        if (yearSelect) yearSelect.setCustomValidity("");
      }
    }

    let pending: ReturnType<typeof setTimeout> | null = null;
    function onChange() {
      validate();
      // Re-run after React commits, in case a sibling component
      // (Re-)mounted the gender hidden input via its own state update.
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
  }, [date, month, year, minAgeMaleMessage, minAgeFemaleMessage]);

  return (
    <div className="dob-group" ref={rootRef} data-wz-group="dob">
      <p id={labelId} className="field-group-label">
        {groupLabel}
      </p>
      <div
        role="group"
        aria-labelledby={labelId}
        aria-describedby={ageError || groupError ? errorId : undefined}
        className="dob-grid"
      >
        <SectionedSelect
          name="dob_date"
          label={dateLabel}
          groups={[{ label: "_", items: visibleDates }]}
          value={date}
          onChange={handleDateChange}
          required
          requiredMessage={dateRequiredMessage}
          suppressInlineError
          onValidityFail={handleValidityFail}
          anchored
        />
        <SectionedSelect
          name="dob_month"
          label={monthLabel}
          groups={[{ label: "_", items: dobMonths }]}
          value={month}
          onChange={handleMonthChange}
          required
          requiredMessage={monthRequiredMessage}
          suppressInlineError
          onValidityFail={handleValidityFail}
          anchored
        />
        <SectionedSelect
          name="dob_year"
          label={yearLabel}
          groups={[{ label: "_", items: dobYears }]}
          value={year}
          onChange={handleYearChange}
          required
          requiredMessage={yearRequiredMessage}
          suppressInlineError
          onValidityFail={handleValidityFail}
          anchored
        />
      </div>
      {ageError || groupError ? (
        <p id={errorId} role="alert" className="dob-error">
          {ageError ?? groupError}
        </p>
      ) : null}
    </div>
  );
}
