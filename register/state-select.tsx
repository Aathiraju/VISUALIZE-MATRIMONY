"use client";

import { useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import type { StateGroup, StateSectionKey } from "@/lib/ref-types";

type Props = {
  label: string;
  groups: StateGroup[];
  defaultValue?: string | number;
  sectionLabels: Record<StateSectionKey, string>;
  required?: boolean;
  requiredMessage?: string;
  /** Form field name. Defaults to "state"; the home-town section uses "home_state". */
  name?: string;
};

export function StateSelect({
  label,
  groups,
  defaultValue,
  sectionLabels,
  required,
  requiredMessage,
  name = "state",
}: Props) {
  const saved = useSaved();
  const [value, setValue] = useState<string>(initialValue(defaultValue, saved, name));
  return (
    <SectionedSelect<StateSectionKey>
      name={name}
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
