"use client";

import { useEffect, useId, useRef, useState } from "react";

export type SectionedItem = { id: number | string; name: string };
export type SectionedGroup<K extends string = string> = {
  label: K;
  items: SectionedItem[];
};

type Props<K extends string> = {
  name: string;
  label: string;
  groups: SectionedGroup<K>[];
  /** Optional — only consulted when there is more than one group with items. */
  sectionLabels?: Record<K, string>;
  /** Current value (controlled). Empty string = no selection. */
  value: string;
  /** Fires when the user picks a different item. */
  onChange: (value: string) => void;
  required?: boolean;
  /** Hide the entire field. Useful for cascade fields whose items can be empty. */
  hidden?: boolean;
  /**
   * Inline error to surface when the form is submitted with no value selected.
   * The browser triggers an `invalid` event on the hidden native <select>;
   * we mirror it as a visual message under the trigger button so users see
   * the same feedback the Figma design specifies.
   */
  requiredMessage?: string;
  /**
   * Hide the per-field inline error. Used when the parent renders a single
   * combined error for a group of fields (e.g. DOB date/month/year).
   * setCustomValidity still fires so submit is correctly blocked.
   */
  suppressInlineError?: boolean;
  /** Called when the field is flagged invalid on submit. */
  onValidityFail?: () => void;
  /** Show the list as a small dropdown attached under the box (DOB fields), not a bottom sheet. */
  anchored?: boolean;
};

// Custom sectioned dropdown matching the Figma popup style — dark card, thin
// 1px row separators, semibold section headers, radio button on the right.
// A hidden native <select> still carries the value for form submission, so
// the existing FieldCache + required validation logic still works.
export function SectionedSelect<K extends string>({
  name,
  label,
  groups,
  sectionLabels,
  value,
  onChange,
  required,
  hidden,
  requiredMessage,
  suppressInlineError,
  onValidityFail,
  anchored = true, // dropdown under the box (like DOB); pass false for the bottom sheet
}: Props<K>) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Adjust-state-on-prop-change pattern: clear the prior submit's error
  // whenever the parent cascade hides the field or resets the value.
  // Doing it during render (vs. in an effect) avoids re-render cycles.
  const [prevReset, setPrevReset] = useState({ hidden, value });
  if (prevReset.hidden !== hidden || prevReset.value !== value) {
    setPrevReset({ hidden, value });
    if ((hidden || value === "") && error !== null) setError(null);
  }
  const selectRef = useRef<HTMLSelectElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogId = useId();
  const errorId = useId();

  const visibleGroups = groups.filter((g) => g.items.length > 0);
  const showSectionHeaders = visibleGroups.length > 1;

  const selectedItem = groups
    .flatMap((g) => g.items)
    .find((i) => String(i.id) === value);

  // Clear stale customValidity when the cascade parent hides the field or
  // resets its value programmatically. Without this, a message set by a
  // prior onInvalid keeps the <select> :invalid even after `required` flips
  // off, silently blocking the next form submit. Native change/pick paths
  // already clear validity on user-driven updates; this covers programmatic
  // resets that don't fire either.
  useEffect(() => {
    if (hidden || value === "") selectRef.current?.setCustomValidity("");
  }, [hidden, value]);

  // Attached dropdown: close on a tap outside, Esc closes, chosen row scrolled into view.
  const fieldRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || !anchored) return;
    const onDown = (e: PointerEvent) => {
      if (!fieldRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    // Keep the list clear of the sticky Next bar: size it to the room between
    // the box and the bar (or the screen bottom), and never let it run under them.
    const pop = fieldRef.current?.querySelector<HTMLElement>(".sl-pop");
    const fit = () => {
      if (!pop) return;
      const bar = document.querySelector<HTMLElement>(".cta-bar");
      const limit = Math.min(window.innerHeight, bar ? bar.getBoundingClientRect().top : window.innerHeight) - 12;
      const room = limit - pop.getBoundingClientRect().top;
      pop.style.maxHeight = `${Math.max(120, Math.min(240, room))}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", fit, true);
    fieldRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    return () => {
      window.removeEventListener("resize", fit);
      window.removeEventListener("scroll", fit, true);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, anchored]);

  // Body scroll lock + Esc-to-close while the modal is open.
  useEffect(() => {
    if (!open || anchored) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, anchored]);

  function pick(next: string) {
    if (selectRef.current) {
      selectRef.current.value = next;
      // Dispatch change so dependent components (CasteSelect → SubCaste/Gothra)
      // pick up the new value via their existing change listeners.
      selectRef.current.dispatchEvent(new Event("change", { bubbles: true }));
    }
    onChange(next);
    if (next !== "") {
      // Clear any prior customValidity so the next submit isn't blocked
      // by a stale invalid state from an earlier failed submission.
      selectRef.current?.setCustomValidity("");
      setError(null);
    }
    setOpen(false);
    triggerRef.current?.focus();
  }

  const hasValue = value !== "";
  const isDisabled = visibleGroups.length === 0;

  return (
    <div
      ref={fieldRef}
      className={`field ${hasValue ? "field-filled" : ""}${error ? " has-error" : ""}${anchored ? " field-anchored" : ""}${anchored && open ? " is-open" : ""}`}
      hidden={hidden}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`field-trigger${hasValue ? " has-value" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-describedby={error ? errorId : undefined}
        disabled={isDisabled}
        onClick={() => setOpen((o) => (anchored ? !o : true))}
      >
        <span className="field-trigger-text">
          {selectedItem ? selectedItem.name : ""}
        </span>
      </button>
      <label>{hasValue ? label : selectPrompt(label)}</label>

      {/* Hidden native select carries the value for form submission and
          required validation; never visible to the user. */}
      <select
        ref={selectRef}
        name={name}
        // When the field is hidden (cascade fields whose items haven't loaded
        // or don't exist for the parent selection) we must NOT mark it required.
        // A required-but-not-focusable field would either trigger a browser
        // "An invalid form control is not focusable" warning or silently block
        // submission with no visible error for the user to act on.
        required={required && !hidden}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          if (e.target.value !== "") {
            e.currentTarget.setCustomValidity("");
            setError(null);
          }
        }}
        onInvalid={(e) => {
          // Suppress the browser's native error bubble — it overlays the
          // page header and disrupts the layout. We render an inline error
          // below the field instead.
          e.preventDefault();
          if (requiredMessage) {
            e.currentTarget.setCustomValidity(requiredMessage);
            if (!suppressInlineError) setError(requiredMessage);
          }
          onValidityFail?.();
        }}
        tabIndex={-1}
        aria-hidden="true"
        className="field-hidden-select"
      >
        <option value="" disabled />
        {groups.flatMap((g) =>
          // index in the key: some reference lists repeat an id within a group
          g.items.map((item, i) => (
            <option key={`${g.label}-${item.id}-${i}`} value={item.id}>
              {item.name}
            </option>
          )),
        )}
      </select>

      {error && !suppressInlineError ? (
        <p id={errorId} role="alert" className="error-text">
          {error}
        </p>
      ) : null}

      {open && anchored ? (
        <div id={dialogId} role="listbox" aria-label={label} className="sl-pop">
          {visibleGroups.flatMap((g) =>
            g.items.map((item, i) => {
              const idStr = String(item.id);
              const selected = idStr === value;
              return (
                <button
                  key={`${g.label}-${item.id}-${i}`}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className="sl-pop-item"
                  onClick={() => pick(idStr)}
                >
                  {item.name}
                </button>
              );
            }),
          )}
        </div>
      ) : null}

      {open && !anchored ? (
        <div
          className="sl-backdrop"
          role="presentation"
          onClick={() => setOpen(false)}
        >
          <div
            id={dialogId}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className="sl-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="sl-title">{selectPrompt(label)}</p>
            <div className="sl-list">
              {visibleGroups.map((g) => (
                <div key={g.label} className="sl-group">
                  {showSectionHeaders && sectionLabels ? (
                    <p className="sl-group-label">{sectionLabels[g.label]}</p>
                  ) : null}
                  {g.items.map((item, i) => {
                    const idStr = String(item.id);
                    const selected = idStr === value;
                    return (
                      <button
                        key={`${item.id}-${i}`}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className="sl-item"
                        onClick={() => pick(idStr)}
                      >
                        <span className="sl-item-text">{item.name}</span>
                        <span
                          className={`sl-radio${
                            selected ? " sl-radio-selected" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// Empty dropdowns read like a prompt: "Select your gender"
function selectPrompt(label: string) {
  if (/^(select|choose|enter)\b/i.test(label) || /^(date|month|year)$/i.test(label)) return label;
  if (/^creating profile for/i.test(label)) return "Select who the profile is for";
  return `Select your ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}
