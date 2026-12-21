import { NextResponse } from "next/server";

// Proxies GET /api/profiles (the list of profiles) to the backend,
// server-side so the browser isn't blocked by CORS.
const API = process.env.ONBOARDING_API_BASE ?? "http://localhost:8000";

export async function GET() {
  try {
    const res = await fetch(`${API}/api/profiles`, { cache: "no-store" });
    return new NextResponse(await res.text(), {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "Profiles API unreachable" }, { status: 502 });
  }
}
