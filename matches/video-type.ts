export type VideoType = "self" | "ai";

/** Demo profiles carry no video-type metadata: pick a stable sample type from the id.
 *  Shared by the Matches card and the full profile page so both show the same tag. */
export function demoVideoType(id: string): VideoType {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 2 === 0 ? "self" : "ai";
}
