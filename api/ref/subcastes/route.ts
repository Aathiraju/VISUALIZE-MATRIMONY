import { NextResponse } from "next/server";

import { getSubcastes } from "@/lib/ref-data";

export function GET() {
  return NextResponse.json({ items: getSubcastes() });
}
