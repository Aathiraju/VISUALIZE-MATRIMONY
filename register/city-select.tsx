"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import type {
  DistrictGroup,
  DistrictSectionKey,
} from "@/lib/ref-types";

type Props = {
  label: string;
  lang: string;
  defaultValue?: number | string;
  sectionLabels: Record<DistrictSectionKey, string>;
  requiredMessage?: string;
  /** Form field name. Defaults to "city"; the home-town section uses "home_city". */
  name?: string;
  /** Name of the state field this list follows. Defaults to "state". */
  stateFieldName?: string;
};

const EMPTY_GROUPS: DistrictGroup[] = [
  { label: "popular", items: [] },
  { label: "other", items: [] },
];

export function CitySelect({
  label,
  lang,
  defaultValue,
  sectionLabels,
  requiredMessage,
  name = "city",
  stateFieldName = "state",
}: Props) {
  const [groups, setGroups] = useState<DistrictGroup[]>(EMPTY_GROUPS);
  const saved = useSaved();
  const initial = initialValue(defaultValue, saved, name);
  const [value, setValue] = useState<string>(initial);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isInitialLoad = useRef(true);
  const savedDefault = useRef(initial);

  const fetchDistricts = useCallback(
    async (state: string) => {
      abortRef.current?.abort();
      if (!state) {
        setGroups(EMPTY_GROUPS);
        return;
      }
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await fetch(
          `/api/ref/cities?state=${state}&lang=${lang}`,
          { signal: ctrl.signal },
        );
        if (!res.ok) {
          setGroups(EMPTY_GROUPS);
          return;
        }
        const data = (await res.json()) as { groups: DistrictGroup[] };
        if (ctrl.signal.aborted) return;
        setGroups(data.groups);

        if (isInitialLoad.current && savedDefault.current) {
          const flat = data.groups.flatMap((g) => g.items);
          if (flat.some((i) => String(i.id) === savedDefault.current)) {
            setValue(savedDefault.current);
          }
          isInitialLoad.current = false;
        }
      } catch {
        /* aborted or network */
      }
    },
    [lang],
  );

  useEffect(() => {
    const form = wrapperRef.current?.closest("form");
    if (!form) return;

    const stateEl = form.querySelector<HTMLSelectElement>(
      `select[name=${stateFieldName}]`,
    );
    if (!stateEl) return;

    if (stateEl.value) {
      fetchDistricts(stateEl.value);
    }

    function onChange() {
      isInitialLoad.current = false;
      setValue("");
      fetchDistricts(stateEl!.value);
    }

    stateEl.addEventListener("change", onChange);
    return () => {
      stateEl.removeEventListener("change", onChange);
    };
  }, [fetchDistricts, stateFieldName]);

  useEffect(() => () => abortRef.current?.abort(), []);

  function handleChange(next: string) {
    setValue(next);
    isInitialLoad.current = false;
  }

  return (
    <div ref={wrapperRef}>
      <SectionedSelect<DistrictSectionKey>
        name={name}
        label={label}
        groups={groups}
        sectionLabels={sectionLabels}
        value={value}
        onChange={handleChange}
        required
        requiredMessage={requiredMessage}
      />
    </div>
  );
}
