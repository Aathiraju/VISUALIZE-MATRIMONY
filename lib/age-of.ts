import { ageInYears } from "./profile-role";

// Age from register/1's answers: the date of birth (dob_date / dob_month /
// dob_year ids: day 1-31, month 1-12, year) or, for answers saved before the
// date-of-birth question came back, the old "age" field.
export function ageOf(p1: Record<string, string | undefined>): number | undefined {
  const d = Number(p1.dob_date),
    m = Number(p1.dob_month),
    y = Number(p1.dob_year);
  if (d && m && y) return ageInYears(new Date(), y, m, d);
  const a = Number(p1.age);
  return a > 0 ? a : undefined;
}
