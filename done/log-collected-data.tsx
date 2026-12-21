"use client";

import { useEffect } from "react";

// Logs everything collected across the flow once the user reaches the last page.
export function LogCollectedData() {
  useEffect(() => {
    const read = (key: string) => JSON.parse(sessionStorage.getItem(key) ?? "{}");
    console.log("[jodii] collected data", {
      step1: read("jodii:p1:readable"),
      step2: read("jodii:p2:readable"),
      step3: read("jodii:p3:readable"),
    });
  }, []);
  return null;
}
