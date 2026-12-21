import { type NextRequest, NextResponse } from "next/server";

// POST { profile_id, film_format: "2d" | "3d" } -> the backend's
// POST /api/profiles/{profile_id}/videos/intro?film_format=…
// Starts that format's intro video, or returns the one already made / being made.
// GET ?profile_id= -> GET /api/profiles/{profile_id}/videos: this person's 2D and 3D films.
const API = process.env.ONBOARDING_API_BASE ?? "http://localhost:8000";

export async function POST(req: Request) {
  const { profile_id, film_format } = (await req.json().catch(() => ({}))) as {
    profile_id?: string;
    film_format?: string;
  };
  if (!profile_id || !/^[\w-]{1,64}$/.test(profile_id)) {
    return NextResponse.json({ error: "Invalid profile id" }, { status: 400 });
  }
  if (film_format !== "2d" && film_format !== "3d") {
    return NextResponse.json({ error: "film_format must be 2d or 3d" }, { status: 400 });
  }
  try {
    const res = await fetch(`${API}/api/profiles/${profile_id}/videos/intro?film_format=${film_format}`, {
      method: "POST",
      cache: "no-store",
    });
    return new NextResponse(await res.text(), {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "Video API unreachable" }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  const profileId = req.nextUrl.searchParams.get("profile_id");
  if (!profileId || !/^[\w-]{1,64}$/.test(profileId)) {
    return NextResponse.json({ error: "Invalid profile id" }, { status: 400 });
  }
  try {
    const res = await fetch(`${API}/api/profiles/${profileId}/videos`, { cache: "no-store" });
    return new NextResponse(await res.text(), {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "Video API unreachable" }, { status: 502 });
  }
}
