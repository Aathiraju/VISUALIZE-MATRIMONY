"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { SectionedSelect } from "@/app/register/sectioned-select";

type SubCasteItem = { id: number; name: string };

type Props = {
  label: string;
  lang: string;
  defaultValue?: number | string;
  required?: boolean;
  requiredMessage?: string;
};

export function SubCasteSelect({
  label,
  lang,
  defaultValue,
  required,
  requiredMessage,
}: Props) {
  const [items, setItems] = useState<SubCasteItem[]>([]);
  const [value, setValue] = useState<string>(
    defaultValue != null && defaultValue !== "" ? String(defaultValue) : "",
  );
  const wrapperRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isInitialLoad = useRef(true);
  const userTriggeredRef = useRef(false);
  const savedDefault = useRef(
    defaultValue != null && defaultValue !== "" ? String(defaultValue) : "",
  );

  const fetchSubCastes = useCallback(
    async (religion: string, caste: string, motherTongue: string) => {
      abortRef.current?.abort();
      if (!religion || !caste || !motherTongue) {
        setItems([]);
        return;
      }
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setItems([]);
      try {
        const res = await fetch(
          `/api/ref/subcastes?religion=${religion}&caste=${caste}&mothertongue=${motherTongue}&lang=${lang}`,
          { signal: ctrl.signal },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { items: SubCasteItem[] };
        if (ctrl.signal.aborted) return;
        setItems(data.items);
        if (isInitialLoad.current && savedDefault.current) {
          if (data.items.some((i) => String(i.id) === savedDefault.current)) {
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
    const casteEl = form.querySelector<HTMLSelectElement>("select[name=caste]");
    const mtEl = form.querySelector<HTMLSelectElement>("select[name=mother_tongue]");
    if (!religionEl || !casteEl || !mtEl) return;

    if (religionEl.value && casteEl.value && mtEl.value) {
      fetchSubCastes(religionEl.value, casteEl.value, mtEl.value);
    }

    function onChange() {
      isInitialLoad.current = false;
      userTriggeredRef.current = true;
      setValue("");
      fetchSubCastes(religionEl!.value, casteEl!.value, mtEl!.value);
    }

    religionEl.addEventListener("change", onChange);
    casteEl.addEventListener("change", onChange);
    mtEl.addEventListener("change", onChange);
    return () => {
      religionEl.removeEventListener("change", onChange);
      casteEl.removeEventListener("change", onChange);
      mtEl.removeEventListener("change", onChange);
    };
  }, [fetchSubCastes]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Hide the field when the upstream caste has no subcastes.
  const isHidden = items.length === 0;

  // Scroll the field into view + briefly highlight it when it transitions from
  // hidden to visible as a result of a user-driven cascade change. Skips initial
  // mount and saved-session restores so returning users aren't yanked around.
  useEffect(() => {
    if (isHidden) return;
    if (!userTriggeredRef.current) return;
    userTriggeredRef.current = false;
    const el = wrapperRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("field-revealed");
    const id = window.setTimeout(() => el.classList.remove("field-revealed"), 1400);
    return () => window.clearTimeout(id);
  }, [isHidden]);

  return (
    <div ref={wrapperRef}>
      <SectionedSelect
        name="sub_caste"
        label={label}
        groups={[{ label: "_", items }]}
        value={value}
        onChange={(v) => {
          setValue(v);
          isInitialLoad.current = false;
        }}
        hidden={isHidden}
        required={required}
        requiredMessage={requiredMessage}
      />
    </div>
  );
}
