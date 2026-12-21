import { FEMALE, MALE } from "@/lib/profile-role";

export type AvatarKey = "male" | "female";

// Resolves the form-stored gender (Jodii enum: 0=Female, 1=Male) into an
// avatar key. formData lands in JSONB as either the post-Zod number or the
// raw string from the form, so we accept both. Anything unrecognised falls
// back to "male" — same default the page has always used.
export function genderToAvatarKey(formGender: unknown): AvatarKey {
  if (formGender === FEMALE || formGender === String(FEMALE)) return "female";
  if (formGender === MALE || formGender === String(MALE)) return "male";
  return "male";
}
