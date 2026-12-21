// Membership plans, add-ons and the bill maths. Prices are final amounts in
// whole rupees (no GST added). Change prices here only: every screen reads from this file.

export type PlanId = "1m" | "3m" | "6m";
export type AddonId = "video" | "location";

export type Plan = {
  id: PlanId;
  months: number;
  price: number;
  /** WhatsApp chats included in the plan. */
  chats: number;
  /** Highlight chip on the plan card. */
  tag?: "popular" | "best";
};

export const PLANS: readonly Plan[] = [
  { id: "1m", months: 1, price: 399, chats: 10 },
  { id: "3m", months: 3, price: 599, chats: 25, tag: "popular" },
  { id: "6m", months: 6, price: 799, chats: 50, tag: "best" },
];

export const DEFAULT_PLAN: PlanId = "3m";

/** `video`: optional demo clip (path without extension). Served as .webm
 * (VP9 + Opus, plays with sound in every Chromium browser, including ones
 * without AAC like editor-embedded browsers) with the .mp4 as a fallback. */
export type Addon = { id: AddonId; price: number; video?: string };

// Add-on prices were not specified: placeholders, adjust as needed.
export const ADDONS: readonly Addon[] = [
  { id: "video", price: 199, video: "/videos/gemini_generated_video_c46ce60d" },
  { id: "location", price: 149, video: "/videos/VID_20261217_163907_447" },
];

export function findPlan(id: string | null | undefined): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

/** Price per month, rounded to the rupee (for "₹200/month"). */
export function perMonth(plan: Plan): number {
  return Math.round(plan.price / plan.months);
}

/** Saving against paying the 1-month price every month, in whole percent. */
export function savingPercent(plan: Plan): number {
  const base = PLANS[0].price * plan.months;
  return Math.round(((base - plan.price) / base) * 100);
}

export type Bill = {
  plan: Plan;
  addons: Addon[];
  total: number;
};

/** Total to pay: plan + chosen add-ons, whole rupees, no tax added. */
export function makeBill(plan: Plan, addonIds: readonly AddonId[]): Bill {
  const addons = ADDONS.filter((a) => addonIds.includes(a.id));
  return { plan, addons, total: plan.price + addons.reduce((s, a) => s + a.price, 0) };
}

/** ₹1,234: whole rupees only (amounts are rounded off). */
export function inr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}
