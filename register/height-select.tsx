"use client";

import { useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import type { HeightGroup, HeightSectionKey } from "@/lib/ref-types";

type Props = {
  label: string;
  groups: HeightGroup[];
  defaultValue?: string | number;
  sectionLabels: Record<HeightSectionKey, string>;
  required?: boolean;
  requiredMessage?: string;
};

export function HeightSelect({
  label,
  groups,
  defaultValue,
  sectionLabels,
  required,
  requiredMessage,
}: Props) {
  const saved = useSaved();
  const [value, setValue] = useState<string>(initialValue(defaultValue, saved, "height"));
  return (
    <SectionedSelect<HeightSectionKey>
      name="height"
      anchored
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
