"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

// Pages with their own back control, or with nothing to go back to.
function hiddenOn(path: string, q: string | null, from: string | null) {
  if (from === "menu" || from === "profile") return true; // opened from the Menu: that page has its own back
  if (path === "/") return true;
  if (path === "/register/1" && !q) return true; // the very first question
  if (path === "/menu" || path.startsWith("/menu/")) return true; // home tab; its sub-pages have their own back
  if (path.startsWith("/register/")) return true; // the question wizard always shows its own back arrow (also avoids a flash of two while ?q loads)
  if (path === "/matches") return true; // the feed is a home tab: no back
  if (/^\/matches\/(?!liked$)[^/]+$/.test(path)) return true; // profile view has its own back
  if (/^\/matches\/liked\/[^/]+$/.test(path)) return true; // a liked film's profile has its own back
  if (path.startsWith("/upgrade")) return true; // membership header has its own back
  if (path.startsWith("/record-intro")) return true; // its screens have their own Back buttons (Back reopens the intro-style sheet)
  if (path === "/photo/welcome") return true; // short loading screen, redirects by itself
  if (path === "/intro-video") return true; // the video is being made: no going back
  return false;
}

// One back button for every page (rendered by the root layout): goes to the
// previous page in the browser history, the same as the browser's Back.
export function BackButton() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const hidden = hiddenOn(path, params.get("q"), params.get("from"));

  // lets headers make room for the button (see .app-back in globals.css)
  useEffect(() => {
    const root = document.documentElement;
    if (hidden) delete root.dataset.back;
    else root.dataset.back = "1";
  }, [hidden]);

  if (hidden) return null;
  return (
    <button
      type="button"
      className="app-back"
      aria-label="Go back"
      onClick={() => {
        // photo page: back = the last question of register/2 (not whatever the history holds)
        if (path === "/photo") {
          router.push("/register/2?q=vehicle");
          return;
        }
        // opened straight from a link: nothing to go back to in this tab
        if (window.history.length > 1) router.back();
        else router.push("/register/1");
      }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </button>
  );
}
