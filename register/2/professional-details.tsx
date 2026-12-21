"use client";

import { useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import { SimpleSelect } from "@/app/register/simple-select";
import { NOT_WORKING_OCCUPATION_ID } from "@/lib/occupation";
import type { RefItem } from "@/lib/ref-types";

type Copy = {
  educationLabel: string;
  occupationLabel: string;
  incomeLabel: string;
  educationRequired: string;
  occupationRequired: string;
  incomeRequired: string;
};

type Props = {
  educations: RefItem[];
  occupations: RefItem[];
  incomes: RefItem[];
  savedEducation?: number | string;
  savedOccupation?: number | string;
  savedIncome?: number | string;
  copy: Copy;
};

function toStringValue(v: number | string | undefined): string {
  return v != null && v !== "" ? String(v) : "";
}

// Wraps the three professional-detail dropdowns so we can hide Monthly Income
// when the user picks "Not Working" — that occupation has no income to declare.
// Income is cleared whenever Not Working is chosen so a stale (or rehydrated)
// value cannot be silently submitted alongside an occupation that doesn't
// allow it.
export function ProfessionalDetails({
  educations,
  occupations,
  incomes,
  savedEducation,
  savedOccupation,
  savedIncome,
  copy,
}: Props) {
  const saved = useSaved();
  const initialOccupation = initialValue(savedOccupation, saved, "occupation");
  const isNotWorking = (occ: string) =>
    occ === String(NOT_WORKING_OCCUPATION_ID);

  const [occupation, setOccupation] = useState<string>(initialOccupation);
  const [income, setIncome] = useState<string>(
    isNotWorking(initialOccupation) ? "" : initialValue(savedIncome, saved, "monthly_income"),
  );

  function onOccupationChange(next: string) {
    setOccupation(next);
    if (isNotWorking(next)) setIncome("");
  }

  const incomeHidden = isNotWorking(occupation);

  return (
    <>
      <SimpleSelect
        name="education"
        anchored
        label={copy.educationLabel}
        items={educations}
        defaultValue={savedEducation}
        required
        requiredMessage={copy.educationRequired}
      />
      <SectionedSelect
        name="occupation"
        label={copy.occupationLabel}
        groups={[{ label: "_", items: occupations }]}
        value={occupation}
        onChange={onOccupationChange}
        required
        requiredMessage={copy.occupationRequired}
      />
      <SectionedSelect
        name="monthly_income"
        label={copy.incomeLabel}
        groups={[{ label: "_", items: incomes }]}
        value={income}
        onChange={setIncome}
        required
        requiredMessage={copy.incomeRequired}
        hidden={incomeHidden}
      />
    </>
  );
}
