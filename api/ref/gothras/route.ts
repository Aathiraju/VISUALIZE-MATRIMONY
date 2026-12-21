import { NextResponse } from "next/server";

import { getGothras } from "@/lib/ref-data";

export function GET() {
  return NextResponse.json({ items: getGothras() });
}
