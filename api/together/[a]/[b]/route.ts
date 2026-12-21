import { NextResponse } from "next/server";

// Proxies GET /api/together/{job_a}/{job_b} (how the "together" film is going) to the backend.
const API = process.env.ONBOARDING_API_BASE ?? "http://localhost:8000";
const ID = /^[\w-]{1,64}$/;

export async function GET(_req: Request, { params }: { params: Promise<{ a: string; b: string }> }) {
  const { a, b } = await params;
  if (!ID.test(a) || !ID.test(b)) return NextResponse.json({ error: "Invalid job id" }, { status: 400 });
  try {
    const res = await fetch(`${API}/api/together/${a}/${b}`, { cache: "no-store" });
    return new NextResponse(await res.text(), {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "Together API unreachable" }, { status: 502 });
  }
}
