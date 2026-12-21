// Properties owned (register/2's last question).
// Keys match the animation's house drawings (HOMES) and vehicles (VEH).
// "none" (No property / No vehicle) is a real answer but never reaches the
// video: lib/story-profile.ts drops it.
export const HOUSE_TYPES = [
  { key: "apt" },
  { key: "house" },
  { key: "villa" },
  { key: "duplex" },
  { key: "gated" },
  { key: "row" },
  { key: "farmh" },
  { key: "none" },
] as const;

export const VEHICLES = [
  { key: "car" },
  { key: "bike" },
  { key: "scooter" },
  { key: "ev" },
  { key: "cycle" },
  { key: "none" },
] as const;
