"use client";

import { useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import type { RefItem } from "@/lib/ref-types";

type Props = {
  name: string;
  label: string;
  items: RefItem[];
  defaultValue?: number | string;
  required?: boolean;
  requiredMessage?: string;
  /** Open as a dropdown under the box (like DOB) instead of the bottom sheet. */
  anchored?: boolean;
};

// Thin wrapper around SectionedSelect for fields that have no popular/other
// split. SectionedSelect hides section headers automatically when only one
// group has items, so the popup matches the same dark-card style as the
// other dropdowns without showing a header.
export function SimpleSelect({
  name,
  label,
  items,
  defaultValue,
  required,
  requiredMessage,
  anchored,
}: Props) {
  const saved = useSaved();
  const [value, setValue] = useState<string>(initialValue(defaultValue, saved, name));
  return (
    <SectionedSelect
      name={name}
      label={label}
      groups={[{ label: "_", items }]}
      value={value}
      onChange={setValue}
      required={required}
      requiredMessage={requiredMessage}
      anchored={anchored}
    />
  );
}
