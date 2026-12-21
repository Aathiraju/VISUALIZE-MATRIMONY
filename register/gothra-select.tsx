"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { SectionedSelect } from "@/app/register/sectioned-select";

type GothraItem = { id: number; name: string };

type Props = {
  label: string;
  lang: string;
  defaultValue?: number | string;
  required?: boolean;
  requiredMessage?: string;
};

export function GothraSelect({
  label,
  lang,
  defaultValue,
  required,
  requiredMessage,
}: Props) {
  const [items, setItems] = useState<GothraItem[]>([]);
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

  const fetchGothras = useCallback(
    async (caste: string) => {
      abortRef.current?.abort();
      if (!caste) {
        setItems([]);
        return;
      }
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setItems([]);
      try {
        const res = await fetch(
          `/api/ref/gothras?caste=${caste}&lang=${lang}`,
          { signal: ctrl.signal },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { items: GothraItem[] };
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

    const casteEl = form.querySelector<HTMLSelectElement>("select[name=caste]");
    if (!casteEl) return;

    if (casteEl.value) {
      fetchGothras(casteEl.value);
    }

    function onChange() {
      isInitialLoad.current = false;
      userTriggeredRef.current = true;
      setValue("");
      fetchGothras(casteEl!.value);
    }

    casteEl.addEventListener("change", onChange);
    return () => {
      casteEl.removeEventListener("change", onChange);
    };
  }, [fetchGothras]);

  useEffect(() => () => abortRef.current?.abort(), []);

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
    // "nearest" avoids fighting with Sub-Caste's scroll when both fields are
    // revealed by the same caste change — if Sub-Caste already brought us into
    // view, the browser won't re-scroll.
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    el.classList.add("field-revealed");
    const id = window.setTimeout(() => el.classList.remove("field-revealed"), 1400);
    return () => window.clearTimeout(id);
  }, [isHidden]);

  return (
    <div ref={wrapperRef}>
      <SectionedSelect
        name="gothram"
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
