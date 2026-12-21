"use client";

import { useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import type { RefItem } from "@/lib/ref-types";

// One wizard screen with two questions: how many brothers and how many sisters.
// The counts only drive the family scene of the profile video (not sent to the backend).
type Props = {
  title: string;
  brothersLabel: string;
  sistersLabel: string;
  noneLabel: string;
  fourPlusLabel: string;
  brothersRequiredMessage: string;
  sistersRequiredMessage: string;
};

export function SiblingsField({
  title,
  brothersLabel,
  sistersLabel,
  noneLabel,
  fourPlusLabel,
  brothersRequiredMessage,
  sistersRequiredMessage,
}: Props) {
  const saved = useSaved();
  const [brothers, setBrothers] = useState<string>(initialValue(undefined, saved, "brothers"));
  const [sisters, setSisters] = useState<string>(initialValue(undefined, saved, "sisters"));
  const options: RefItem[] = [0, 1, 2, 3, 4].map((n) => ({
    id: n,
    name: n === 0 ? noneLabel : n === 4 ? fourPlusLabel : String(n),
  }));

  return (
    <div className="siblings" data-wz-group="siblings">
      <p className="field-group-label">{title}</p>
      <SectionedSelect
        name="brothers"
        label={brothersLabel}
        groups={[{ label: "_", items: options }]}
        value={brothers}
        onChange={setBrothers}
        required
        requiredMessage={brothersRequiredMessage}
      />
      <SectionedSelect
        name="sisters"
        label={sistersLabel}
        groups={[{ label: "_", items: options }]}
        value={sisters}
        onChange={setSisters}
        required
        requiredMessage={sistersRequiredMessage}
      />
    </div>
  );
}
