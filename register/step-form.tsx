"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useState } from "react";

import { submitOnboarding as postOnboarding } from "@/lib/submit-onboarding";
import { SavedAnswers } from "@/lib/saved-answers";

type Props = {
  storageKey: string;
  nextHref: string;
  /** Last data step: POST everything collected so far to /api/onboarding. */
  submitOnboarding?: boolean;
  children: ReactNode;
};

// Replaces the original server action: keeps the answers in sessionStorage and
// moves to the next page. On the last data step it also posts the full payload.
export function StepForm({ storageKey, nextHref, submitOnboarding, children }: Props) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    sessionStorage.setItem(storageKey, JSON.stringify(data));

    // Readable copy: dropdown ids (1, 2, 3...) replaced by their visible names
    // (e.g. "Chennai"). The raw ids above stay as-is for the app's own logic.
    const readable: Record<string, string> = { ...data };
    form.querySelectorAll<HTMLSelectElement>("select[name]").forEach((sel) => {
      const text = sel.selectedOptions[0]?.text;
      if (text) readable[sel.name] = text;
    });
    sessionStorage.setItem(`${storageKey}:readable`, JSON.stringify(readable));

    if (submitOnboarding) {
      setSending(true);
      setError(null);
      const r = await postOnboarding(data);
      if (!r.ok) {
        setError(r.error);
        setSending(false);
        return;
      }
    }
    router.push(nextHref);
  }

  return (
    // No browser suggestions of earlier entries (numbers, names) on any field.
    <form onSubmit={onSubmit} autoComplete="off" data-storage-key={storageKey}>
      {/* restores this step's saved answers when the user comes Back */}
      <SavedAnswers storageKey={storageKey}>{children}</SavedAnswers>
      {error ? (
        <p role="alert" className="error-text" style={{ color: "var(--color-error)", marginTop: 12 }}>
          {error}
        </p>
      ) : null}
    </form>
  );
}
