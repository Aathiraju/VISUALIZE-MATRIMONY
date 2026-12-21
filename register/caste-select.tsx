"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { initialValue, useSaved } from "@/lib/saved-answers";

import { SectionedSelect } from "@/app/register/sectioned-select";
import type { CasteGroup, CasteSectionKey } from "@/lib/ref-types";

type Props = {
  label: string;
  lang: string;
  defaultValue?: number | string;
  sectionLabels: Record<CasteSectionKey, string>;
  requiredMessage?: string;
};

const EMPTY_GROUPS: CasteGroup[] = [
  { label: "popular", items: [] },
  { label: "other", items: [] },
];

export function CasteSelect({
  label,
  lang,
  defaultValue,
  sectionLabels,
  requiredMessage,
}: Props) {
  const [groups, setGroups] = useState<CasteGroup[]>(EMPTY_GROUPS);
  const saved = useSaved();
  const initial = initialValue(defaultValue, saved, "caste");
  const [value, setValue] = useState<string>(initial);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isInitialLoad = useRef(true);
  const savedDefault = useRef(initial);

  const fetchCastes = useCallback(
    async (religion: string, motherTongue: string) => {
      abortRef.current?.abort();
      if (!religion || !motherTongue) {
        setGroups(EMPTY_GROUPS);
        return;
      }
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await fetch(
          `/api/ref/castes?religion=${religion}&mothertongue=${motherTongue}&lang=${lang}`,
          { signal: ctrl.signal },
        );
        if (!res.ok) {
          setGroups(EMPTY_GROUPS);
          return;
        }
        const data = (await res.json()) as { groups: CasteGroup[] };
        if (ctrl.signal.aborted) return;
        // A to Z inside each section
        setGroups(
          data.groups.map((g) => ({
            ...g,
            items: [...g.items].sort((a, b) => a.name.localeCompare(b.name)),
          })),
        );
        // Restore the saved default value once items are loaded, but only on
        // the very first successful fetch — subsequent dependency changes
        // shouldn't repopulate the field.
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

    const religionEl = form.querySelector<HTMLSelectElement>("select[name=religion]");
    const mtEl = form.querySelector<HTMLSelectElement>("select[name=mother_tongue]");
    if (!religionEl || !mtEl) return;

    if (religionEl.value && mtEl.value) {
      fetchCastes(religionEl.value, mtEl.value);
    }

    function onChange() {
      isInitialLoad.current = false;
      setValue("");
      // React's controlled-value update on the hidden <select> does NOT fire
      // a native change event, so dependent listeners (gothra-select) wouldn't
      // know caste cleared. Synthesize one here. Set sel.value first so the
      // listener reads the cleared value.
      const sel = wrapperRef.current?.querySelector<HTMLSelectElement>(
        "select[name=caste]",
      );
      if (sel) {
        sel.value = "";
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      }
      fetchCastes(religionEl!.value, mtEl!.value);
    }

    religionEl.addEventListener("change", onChange);
    mtEl.addEventListener("change", onChange);
    return () => {
      religionEl.removeEventListener("change", onChange);
      mtEl.removeEventListener("change", onChange);
    };
  }, [fetchCastes]);

  // Cleanup abort on unmount
  useEffect(() => () => abortRef.current?.abort(), []);

  function handleChange(next: string) {
    setValue(next);
    isInitialLoad.current = false;
  }

  return (
    <div ref={wrapperRef}>
      <SectionedSelect<CasteSectionKey>
        anchored
        name="caste"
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
