import { NextResponse } from "next/server";

// Stub: the real app checks name/gender with an upstream service.
export function GET() {
  return NextResponse.json({ ok: true, nameValid: true, genderMatch: true });
}
