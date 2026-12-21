"use client";

import { type ReactNode, useEffect, useState } from "react";

import { shouldAskHomeTown } from "@/lib/home-town";

// Shows its children only when the mother tongue chosen on page 1 is one that
// gets the home-town question. Page 1's answers live in sessionStorage.
export function HomeTownGate({ children }: { children: ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("jodii:p1") ?? "{}");
      setShow(shouldAskHomeTown(saved.mother_tongue));
    } catch {
      setShow(false);
    }
  }, []);
  return show ? <>{children}</> : null;
}
