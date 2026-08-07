import { NextResponse } from "next/server";
import { PATTERNS, getStatus, isPattern, sendPulse } from "@/lib/pager";

export const dynamic = "force-dynamic";

/** GET /api/pager returns the current pager status and the pattern vocabulary. */
export async function GET() {
  return NextResponse.json({ status: getStatus(), patterns: PATTERNS });
}

/**
 * POST /api/pager fires one haptic pattern.
 *
 * Returns 400 for an unknown pattern. Never returns 500 because hardware is
 * absent: a missing Pi resolves to mode "simulated".
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON." }, { status: 400 });
  }

  const { pattern, note } = (body ?? {}) as { pattern?: unknown; note?: unknown };

  if (!isPattern(pattern)) {
    return NextResponse.json(
      {
        error: "Unknown pattern.",
        allowed: Object.keys(PATTERNS),
      },
      { status: 400 },
    );
  }

  const status = await sendPulse(
    pattern,
    typeof note === "string" ? note : undefined,
  );
  return NextResponse.json({ status });
}
