import { NextResponse } from "next/server";

// Forwards the onboarding payload to the backend. Done server-side so the
// browser isn't blocked by CORS when the API runs on another port.
const TARGET = process.env.ONBOARDING_API_URL ?? "http://localhost:8000/api/onboarding";

export async function POST(req: Request) {
  const body = await req.text();
  try {
    const res = await fetch(TARGET, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ error: "Onboarding API unreachable" }, { status: 502 });
  }
}
