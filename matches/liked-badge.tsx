"use client";

import { useEffect, useRef, useState } from "react";

import { useLikedYouUnseen } from "@/lib/liked-you-seen";

// Red count bubble on the Liked tab: new "Liked you" films the user has not
// opened yet (the user's own likes never count). Opening the Liked you tab
// clears it. Hidden at zero; re-keyed on change so it pops when it changes.
export function LikedBadge() {
  const count = useLikedYouUnseen();
  // Pop only when the number changes while the page is open, never on arrival
  // (the first moments settle the server-vs-browser count without animation).
  const [armed, setArmed] = useState(false);
  const base = useRef(count);
  const latest = useRef(count);
  latest.current = count;
  useEffect(() => {
    const id = setTimeout(() => {
      base.current = latest.current;
      setArmed(true);
    }, 600);
    return () => clearTimeout(id);
  }, []);
  const pop = armed && count !== base.current;
  if (count === 0) return null;
  return (
    <span className={`matches-nav-badge${pop ? " is-pop" : ""}`} key={count} aria-hidden="true">
      {count > 99 ? "99+" : count}
    </span>
  );
}
