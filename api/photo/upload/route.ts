import { NextResponse } from "next/server";

// Stub: accepts any photo and reports it as valid. Nothing is stored.
export async function POST(req: Request) {
  await req.formData();
  return NextResponse.json({ status: "VALID" });
}
