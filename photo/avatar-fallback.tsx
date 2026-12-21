// app/photo/avatar-fallback.tsx
import type { AvatarKey } from "./avatar-key";

// Static passport-style avatar (Fluent Emoji, MIT, see THIRD_PARTY_NOTICES.md).
// Sits under the three.js avatar: visible while it loads and if WebGL fails.
export function AvatarFallback({ gender }: { gender: AvatarKey }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={gender === "female" ? "/avatar-female.png" : "/avatar-male.png"}
      alt=""
      aria-hidden="true"
      style={{ width: "100%", height: "100%", display: "block", objectFit: "cover", borderRadius: "2px" }}
    />
  );
}
