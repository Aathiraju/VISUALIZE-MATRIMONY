import { type NextRequest, NextResponse } from "next/server";

import { getCityGroups } from "@/lib/ref-data";

export function GET(req: NextRequest) {
  const state = Number(req.nextUrl.searchParams.get("state"));
  if (!state) return NextResponse.json({ groups: [] });
  return NextResponse.json({ groups: getCityGroups(state) });
}
