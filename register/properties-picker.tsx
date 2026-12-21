"use client";

import { useRef, useState } from "react";

import { HOUSE_TYPES, VEHICLES } from "@/lib/properties";
import { useSaved } from "@/lib/saved-answers";

type Copy = {
  title: string;
  hint: string;
  housesTitle: string;
  vehiclesTitle: string;
  houses: Record<string, string>;
  vehicles: Record<string, string>;
};

// Last two questions of register/2: the house owned, then the vehicles owned.
// Both optional. House is one pick; vehicles are multi-select, where "none"
// (No vehicle) is exclusive: picking it clears the others, and picking
// anything else clears it. Saved as comma-separated fields, e.g.
// houses="villa", vehicles="car,bike".
// The inputs are visually hidden rather than type=hidden: the question flow
// only makes a screen for visible inputs.
export function PropertiesPicker({ copy }: { copy: Copy }) {
  const saved = useSaved();
  const rootRef = useRef<HTMLDivElement>(null);
  const valid = (v: string | undefined, list: readonly { key: string }[]) =>
    (v ?? "").split(",").filter((k) => list.some((o) => o.key === k));
  const [houses, setHouses] = useState<string[]>(() =>
    valid(saved.houses, HOUSE_TYPES),
  );
  const [vehicles, setVehicles] = useState<string[]>(() =>
    valid(saved.vehicles, VEHICLES),
  );

  const [caution, setCaution] = useState<null | (() => void)>(null);
  function apply(set: (v: string[]) => void) {
    set(["none"]);
    requestAnimationFrame(() =>
      rootRef.current?.dispatchEvent(new Event("input", { bubbles: true })),
    );
  }

  function toggle(list: string[], set: (v: string[]) => void, key: string, multi: boolean) {
    if (!multi) {
      // One pick: a new pick replaces the old one; tapping it again clears it.
      set(list.includes(key) ? [] : [key]);
    } else if (key === "none" && list.length > 0 && !list.includes("none")) {
      // Caution before dropping the real picks for "none".
      setCaution(() => () => apply(set));
      return;
    } else if (list.includes("none") && key !== "none") {
      return; // "none" is on: other options are locked until it is turned off
    } else if (list.includes(key)) {
      // Multi-select: tap to add, tap again to remove.
      set(list.filter((k) => k !== key));
    } else {
      // "none" can not be combined with a real pick, so each clears the other.
      set(key === "none" ? ["none"] : [...list.filter((k) => k !== "none"), key]);
    }
    // Redraw the video preview (the hidden inputs do not fire events).
    requestAnimationFrame(() =>
      rootRef.current?.dispatchEvent(new Event("input", { bubbles: true })),
    );
  }

  const group = (
    options: readonly { key: string }[],
    labels: Record<string, string>,
    picked: string[],
    set: (v: string[]) => void,
    multi: boolean,
  ) => (
    <div className="prop-row">
      {options.map((o) => {
        const on = picked.includes(o.key);
        return (
          <button
            key={o.key}
            type="button"
            className={`prop-chip${on ? " prop-chip-on" : ""}`}
            aria-pressed={on}
            disabled={multi && picked.includes("none") && o.key !== "none"}
            onClick={() => toggle(picked, set, o.key, multi)}
          >
            {labels[o.key]}
          </button>
        );
      })}
    </div>
  );

  // Two questions, one screen each: the house (data-wz-group="house"), then
  // the vehicle (data-wz-group="vehicle").
  return (
    <>
      {caution ? (
        <div className="prop-caution-backdrop" onClick={() => setCaution(null)}>
          <div className="prop-caution" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Clear your selections?</h3>
            <p>Choosing this will remove the other options you selected.</p>
            <div className="prop-caution-actions">
              <button type="button" className="prop-caution-cancel" onClick={() => setCaution(null)}>Cancel</button>
              <button type="button" className="prop-caution-ok" onClick={() => { caution(); setCaution(null); }}>Yes, clear</button>
            </div>
          </div>
        </div>
      ) : null}
      <div ref={rootRef} className="look" data-wz-group="house">
        <h2 className="look-title">
          {copy.housesTitle} <span className="prop-optional">{copy.hint}</span>
        </h2>
        <input
          className="visually-hidden"
          type="text"
          name="houses"
          value={houses.join(",")}
          readOnly
          tabIndex={-1}
          aria-hidden="true"
        />
        {group(HOUSE_TYPES, copy.houses, houses, setHouses, false)}
      </div>
      <div className="look" data-wz-group="vehicle">
        <h2 className="look-title">
          {copy.vehiclesTitle}{" "}
          <span className="prop-optional">{copy.hint}</span>
        </h2>
        <input
          className="visually-hidden"
          type="text"
          name="vehicles"
          value={vehicles.join(",")}
          readOnly
          tabIndex={-1}
          aria-hidden="true"
        />
        {group(VEHICLES, copy.vehicles, vehicles, setVehicles, false)}
      </div>
    </>
  );
}
