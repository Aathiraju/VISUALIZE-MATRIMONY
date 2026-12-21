import { NextResponse } from "next/server";

// Proxies POST /api/together {job_a, job_b, force?} (start the merged film) to the backend.
// The two films' format (both 2D or both 3D) picks the kind of film; force makes it again.
const API = process.env.ONBOARDING_API_BASE ?? "http://localhost:8000";
const ID = /^[\w-]{1,64}$/;

export async function POST(req: Request) {
  let body: { job_a?: unknown; job_b?: unknown; force?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const { job_a, job_b } = body;
  if (typeof job_a !== "string" || typeof job_b !== "string" || !ID.test(job_a) || !ID.test(job_b)) {
    return NextResponse.json({ error: "job_a and job_b are required" }, { status: 400 });
  }
  try {
    const res = await fetch(`${API}/api/together`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ job_a, job_b, force: body.force === true }),
    });
    return new NextResponse(await res.text(), {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "Together API unreachable" }, { status: 502 });
  }
}
