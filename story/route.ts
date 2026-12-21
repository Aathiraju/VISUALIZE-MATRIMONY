import { readFile } from "node:fs/promises";
import path from "node:path";

// Serves the story player (Next.js does not serve .html files from app/):
//   /story      -> app/animation.html    (2D)
//   /story?v=3d -> app/animation-3d.html (3D)
// The intro-video page loads it as /story?embed=1#p=<profile JSON>.
export async function GET(request: Request) {
  const is3d = new URL(request.url).searchParams.get("v") === "3d";
  const file = is3d ? "animation-3d.html" : "animation.html";
  const html = await readFile(path.join(process.cwd(), "app", file), "utf8");
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
