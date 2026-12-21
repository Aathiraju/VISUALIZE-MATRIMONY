"use client";

import { useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import type { RefItem } from "@/lib/ref-types";

type Props = {
  maritalStatuses: RefItem[];
  maritalStatusLabel: string;
  defaultMaritalStatus?: number | string;
  numChildrenLabel: string;
  defaultNumChildren?: number | string;
  neverMarriedId: number;
  maritalStatusRequiredMessage?: string;
  numChildrenRequiredMessage?: string;
};

const CHILDREN_OPTIONS: RefItem[] = [0, 1, 2, 3, 4].map((n) => ({ id: n, name: String(n) }));

export function MaritalWithChildren({
  maritalStatuses,
  maritalStatusLabel,
  defaultMaritalStatus,
  numChildrenLabel,
  defaultNumChildren,
  neverMarriedId,
  maritalStatusRequiredMessage,
  numChildrenRequiredMessage,
}: Props) {
  const saved = useSaved();
  const [maritalStatus, setMaritalStatus] = useState<string>(
    initialValue(defaultMaritalStatus, saved, "marital_status"),
  );
  const [numChildren, setNumChildren] = useState<string>(
    initialValue(defaultNumChildren, saved, "num_children"),
  );

  const selectedNum = Number(maritalStatus);
  const hasMaritalValue = maritalStatus !== "" && selectedNum !== 0;
  // Show num_children for every marital status except "Never Married".
  const showChildren = hasMaritalValue && selectedNum !== neverMarriedId;

  return (
    <>
      <SectionedSelect
        name="marital_status"
        label={maritalStatusLabel}
        groups={[{ label: "_", items: maritalStatuses }]}
        value={maritalStatus}
        onChange={setMaritalStatus}
        required
        requiredMessage={maritalStatusRequiredMessage}
      />

      {showChildren ? (
        <SectionedSelect
          name="num_children"
          label={numChildrenLabel}
          groups={[{ label: "_", items: CHILDREN_OPTIONS }]}
          value={numChildren}
          onChange={setNumChildren}
          required
          requiredMessage={numChildrenRequiredMessage}
        />
      ) : null}
    </>
  );
}
