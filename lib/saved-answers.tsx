"use client";

import { createContext, Fragment, type ReactNode, useContext, useEffect, useState } from "react";

// Answers a step saved in sessionStorage (e.g. "jodii:p2"), so that going Back
// to that step shows what the user already entered instead of an empty form.

type Saved = Record<string, string>;

const SavedContext = createContext<Saved>({});

export function useSaved(): Saved {
  return useContext(SavedContext);
}

/** Explicit default if given, otherwise the saved answer for `name`, otherwise "". */
export function initialValue(explicit: string | number | null | undefined, saved: Saved, name: string): string {
  if (explicit != null && explicit !== "") return String(explicit);
  const v = saved[name];
  return v != null ? String(v) : "";
}

// sessionStorage only exists in the browser, so the first render is empty; once
// saved answers are read, the fields are re-mounted (key change) so every field
// starts from its saved value.
export function SavedAnswers({ storageKey, children }: { storageKey: string; children: ReactNode }) {
  const [state, setState] = useState<{ data: Saved; key: number }>({ data: {}, key: 0 });
  useEffect(() => {
    try {
      const data = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (data && typeof data === "object" && Object.keys(data).length) setState({ data, key: 1 });
    } catch {
      /* nothing saved */
    }
  }, [storageKey]);
  return (
    <SavedContext.Provider value={state.data}>
      <Fragment key={state.key}>{children}</Fragment>
    </SavedContext.Provider>
  );
}
