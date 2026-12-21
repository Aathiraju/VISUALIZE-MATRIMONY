import data from "./ref-data.json";
import type { DistrictGroup, RefData, RefItem } from "./ref-types";

// Static stand-in for the Jodii registration-form API. Swap these functions
// for real fetch() calls later; the page/components only see the same shapes.

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function getRefData(): RefData {
  const thisYear = new Date().getFullYear();
  const dobYears: RefItem[] = [];
  for (let y = thisYear - 18; y >= thisYear - 70; y--) dobYears.push({ id: y, name: String(y) });
  return {
    ...(data as unknown as Omit<RefData, "dobDates" | "dobMonths" | "dobYears">),
    dobDates: Array.from({ length: 31 }, (_, i) => ({ id: i + 1, name: String(i + 1) })),
    dobMonths: MONTHS.map((name, i) => ({ id: i + 1, name })),
    dobYears,
  };
}

export function getCastes(religion: number): RefItem[] {
  const m = data.castes as Record<string, RefItem[]>;
  return m[String(religion)] ?? m.default;
}

export function getSubcastes(): RefItem[] {
  return data.subcastes;
}

export function getGothras(): RefItem[] {
  return data.gothras;
}

export function getCityGroups(state: number): DistrictGroup[] {
  const m = data.cities as Record<string, RefItem[]>;
  const items = m[String(state)] ?? m.default;
  return [
    { label: "popular", items: items.slice(0, 3) },
    { label: "other", items: items.slice(3) },
  ];
}

// Register/1 offers a short list only; the full lists stay in ref-data.json so
// saved answers and the video still find their names.
//   Religion: Hindu, Christian, Muslim. One "Muslim" option, stored as
//   Muslim - Sunni (id 4); both Muslim entries share the same caste list.
//   Mother tongue: Tamil, Telugu, Hindi, Malayalam, Kannada.
export function shortList<G extends { label: string; items: RefItem[] }>(
  groups: G[],
  picks: { id: number; name?: string }[],
): G[] {
  const all = groups.flatMap((g) => g.items);
  const items = picks
    .map((p) => {
      const item = all.find((i) => i.id === p.id);
      return item ? { ...item, name: p.name ?? item.name } : null;
    })
    .filter((i): i is RefItem => i !== null);
  return [{ ...groups[0], items }];
}

export const RELIGION_PICKS = [{ id: 1 }, { id: 2 }, { id: 4, name: "Muslim" }];
export const MOTHER_TONGUE_PICKS = [{ id: 1 }, { id: 2 }, { id: 17 }, { id: 3 }, { id: 5 }];
