// Skin tones of the profile video characters (same list and order as SKIN in
// app/animation.html). The value saved for "skin" is the index, "0"–"4".
export const SKIN_TONES = ["#f3cfae", "#e0ac84", "#c48a60", "#9a643f", "#6e4429"] as const;

// lib/avatars.ts is drawn with this tone.
const DRAWN_WITH = 2;

// Same as shade() in app/animation.html: a < 0 darkens, a > 0 lightens.
function shade(hex: string, a: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const m = a < 0 ? 0 : 255;
  const k = Math.abs(a);
  const f = (v: number) => Math.round(v + (m - v) * k);
  return "#" + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
}

// Every colour the drawings derive from the skin tone (base, gradient ends, shadows).
const DERIVED = [0, -0.24, 0.2, -0.2, -0.3, -0.35];
const toneColours = (hex: string) => DERIVED.map((a) => (a === 0 ? hex : shade(hex, a)));

/** Repaints an avatar SVG from lib/avatars.ts in another skin tone. */
export function withSkin(svg: string, tone: number): string {
  if (tone === DRAWN_WITH || !SKIN_TONES[tone]) return svg;
  const from = toneColours(SKIN_TONES[DRAWN_WITH]);
  const to = toneColours(SKIN_TONES[tone]);
  return from.reduce((out, c, i) => out.replace(new RegExp(c, "gi"), to[i]), svg);
}
