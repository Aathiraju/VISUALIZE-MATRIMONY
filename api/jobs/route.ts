import { type NextRequest, NextResponse } from "next/server";

// Proxies to the backend (server-side, so the browser isn't blocked by CORS):
//   GET /api/jobs?id=<job_id>                     -> GET /api/jobs/{job_id}
//   GET /api/jobs?status=&gender=&limit=          -> GET /api/jobs?status=&gender=&limit= (the list)
const API = process.env.ONBOARDING_API_BASE ?? "http://localhost:8000";

async function forward(url: string) {
  try {
    const res = await fetch(url, { cache: "no-store" });
    return new NextResponse(await res.text(), {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "Jobs API unreachable" }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const id = q.get("id");
  if (id !== null) {
    if (!/^[\w-]{1,64}$/.test(id)) return NextResponse.json({ error: "Invalid job id" }, { status: 400 });
    return forward(`${API}/api/jobs/${id}`);
  }
  // the list: only these params, checked
  const out = new URLSearchParams();
  const status = q.get("status");
  const gender = q.get("gender");
  const limit = q.get("limit");
  if (status && /^[a-z]{1,20}$/.test(status)) out.set("status", status);
  if (gender && /^(male|female|other)$/.test(gender)) out.set("gender", gender);
  if (limit && /^\d{1,3}$/.test(limit)) out.set("limit", limit);
  return forward(`${API}/api/jobs?${out}`);
}
