// What the user has bought, on this device (the payment itself is simulated).
// Browser only.

const KEY = "jodii:membership";

export type Purchase = { plan: string; addons: string[]; at: string };

export function readPurchase(): Purchase | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Purchase | null;
  } catch {
    return null;
  }
}

/** A later purchase adds to the add-ons already owned. */
export function savePurchase(plan: string, addons: string[]) {
  const prev = readPurchase();
  const all = [...new Set([...(prev?.addons ?? []), ...addons])];
  localStorage.setItem(KEY, JSON.stringify({ plan, addons: all, at: new Date().toISOString() }));
}

export function hasAddon(id: string): boolean {
  return readPurchase()?.addons.includes(id) ?? false;
}
