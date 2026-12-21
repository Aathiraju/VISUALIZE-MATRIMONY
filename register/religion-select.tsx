"use client";

import { useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import type { ReligionGroup, ReligionSectionKey } from "@/lib/ref-types";

type Props = {
  label: string;
  groups: ReligionGroup[];
  defaultValue?: string | number;
  sectionLabels: Record<ReligionSectionKey, string>;
  required?: boolean;
  requiredMessage?: string;
};

export function ReligionSelect({
  label,
  groups,
  defaultValue,
  sectionLabels,
  required,
  requiredMessage,
}: Props) {
  const saved = useSaved();
  const [value, setValue] = useState<string>(initialValue(defaultValue, saved, "religion"));
  return (
    <SectionedSelect<ReligionSectionKey>
      anchored
      name="religion"
      label={label}
      groups={groups}
      sectionLabels={sectionLabels}
      value={value}
      onChange={setValue}
      required={required}
      requiredMessage={requiredMessage}
    />
  );
}
