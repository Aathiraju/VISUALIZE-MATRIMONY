"use client";

import { useEffect, useRef } from "react";

// Listens at the form level (capture phase) for the first `invalid` event
// during a submit cycle and scrolls the corresponding field wrapper into view.
// Native HTML validation fires `invalid` on every invalid control on submit;
// we only act on the first one so the user lands on the topmost problem.
// The wrapper (.field / .dob-group) is what's visible — the hidden native
// <select> used by SectionedSelect is opacity:0 and 0x0, so scrolling it
// directly would do nothing useful.
export function FormInvalidScroller() {
  const mountRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const form = mountRef.current?.closest("form");
    if (!form) return;
    let scrolledThisSubmit = false;

    function onInvalid(e: Event) {
      if (scrolledThisSubmit) return;
      scrolledThisSubmit = true;
      // Reset via microtask, not setTimeout: the browser dispatches all
      // `invalid` events synchronously in one task during form submit, so
      // microtasks queued here don't run until that task completes. The flag
      // stays `true` for every invalid event in THIS submit cycle and resets
      // before the next user-initiated submit.
      queueMicrotask(() => {
        scrolledThisSubmit = false;
      });

      const target = e.target as HTMLElement | null;
      const wrapper =
        target?.closest<HTMLElement>(".field, .dob-group") ?? target;
      wrapper?.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    form.addEventListener("invalid", onInvalid, true);
    return () => form.removeEventListener("invalid", onInvalid, true);
  }, []);

  return <span ref={mountRef} hidden />;
}
