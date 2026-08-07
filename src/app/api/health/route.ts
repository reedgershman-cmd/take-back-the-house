import { NextResponse } from "next/server";
import { getStatus } from "@/lib/pager";

export const dynamic = "force-dynamic";

const startedAt = Date.now();

/** GET /api/health reports service and pager state. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "take-back-the-house",
    pager: getStatus(),
    uptimeSec: Math.round((Date.now() - startedAt) / 1000),
  });
}
