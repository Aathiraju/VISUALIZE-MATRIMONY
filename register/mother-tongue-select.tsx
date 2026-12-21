"use client";

import { useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import type {
  MotherTongueGroup,
  MotherTongueSectionKey,
} from "@/lib/ref-types";

type Props = {
  label: string;
  groups: MotherTongueGroup[];
  defaultValue?: string | number;
  sectionLabels: Record<MotherTongueSectionKey, string>;
  required?: boolean;
  requiredMessage?: string;
};

export function MotherTongueSelect({
  label,
  groups,
  defaultValue,
  sectionLabels,
  required,
  requiredMessage,
}: Props) {
  const saved = useSaved();
  const [value, setValue] = useState<string>(initialValue(defaultValue, saved, "mother_tongue"));
  return (
    <SectionedSelect<MotherTongueSectionKey>
      anchored
      name="mother_tongue"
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
