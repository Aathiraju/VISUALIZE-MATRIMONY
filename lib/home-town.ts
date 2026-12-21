// Jodii MKEY values of the mother tongues for which Page 2 also asks for the
// user's home town ("Is your home town same as current location?").
//   2 = Assamese, 4 = Bengali, 14 = Gujarati, 17 = Hindi, 41 = Punjabi, 51 = Urdu
export const HOME_TOWN_MOTHER_TONGUE_IDS: readonly number[] = [2, 4, 14, 17, 41, 51];

/**
 * True when the mother tongue picked on Page 1 is one of the languages that
 * get the Home town question. Accepts the raw saved value (number or numeric
 * string, as it comes back from the session's form data).
 */
export function shouldAskHomeTown(motherTongue: unknown): boolean {
  if (motherTongue == null || motherTongue === "") return false;
  return HOME_TOWN_MOTHER_TONGUE_IDS.includes(Number(motherTongue));
}
