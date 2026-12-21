"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

type SubmitButtonProps = {
  children: React.ReactNode;
  className?: string;
};

// Disabled until every required field of its form is valid (filled, long
// enough, a choice made), so the user cannot press Save on an empty page.
export function SubmitButton({ children, className = "btn-primary" }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  const ref = useRef<HTMLButtonElement>(null);
  const [valid, setValid] = useState(false);

  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    let frame = 0;
    // Fields set their own validity in effects after a change (e.g. minimum
    // text length, chips filling a hidden input), so check on the next frame.
    const check = () => {
      cancelAnimationFrame(frame);
      // Read each field's validity quietly: form.checkValidity() would fire
      // "invalid" events and show every field's error on an empty page.
      frame = requestAnimationFrame(() =>
        setValid(
          [...form.elements].every(
            (el) => !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) || !el.willValidate || el.validity.valid,
          ),
        ),
      );
    };
    check();
    const events = ["input", "change", "click", "keyup"] as const;
    for (const e of events) form.addEventListener(e, check);
    // Chips and saved answers change the form without input events.
    const mo = new MutationObserver(check);
    mo.observe(form, { subtree: true, childList: true, attributes: true, characterData: true });
    return () => {
      cancelAnimationFrame(frame);
      for (const e of events) form.removeEventListener(e, check);
      mo.disconnect();
    };
  }, []);

  return (
    <button ref={ref} className={className} type="submit" disabled={pending || !valid} aria-busy={pending}>
      {children}
    </button>
  );
}
