import en from "./en.json";

const strings = en as Record<string, string>;

// English-only translator. Same call shape as the original app's t():
//   t("register.page1.progress", { pct: 40 })  ->  "40% Complete"
export function t(key: string, vars?: Record<string, string | number>): string {
  let s = strings[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  }
  return s;
}
