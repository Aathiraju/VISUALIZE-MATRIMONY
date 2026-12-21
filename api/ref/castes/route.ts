import { type NextRequest, NextResponse } from "next/server";

import { getCastes } from "@/lib/ref-data";

export function GET(req: NextRequest) {
  const religion = Number(req.nextUrl.searchParams.get("religion"));
  if (!religion) return NextResponse.json({ groups: [] });
  const items = getCastes(religion);
  return NextResponse.json({
    groups: [
      { label: "popular", items: items.slice(0, 3) },
      { label: "other", items: items.slice(3) },
    ],
  });
}
