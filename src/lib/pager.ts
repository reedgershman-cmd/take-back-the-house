/**
 * Haptic pager client.
 *
 * The pager is a handheld alert device held openly by an instructor or observer.
 * It is never concealed and never worn by a player at a live table.
 *
 * Hardware is optional. With no PI_PAGER_URL configured the client runs in
 * simulated mode: it logs the pattern and reports mode "simulated". It never
 * throws and never reports "hardware" when no Pi answered.
 */

export type PagerPattern =
  | "correct"
  | "incorrect"
  | "deviation"
  | "hot-shoe"
  | "shuffle";

export interface PagerMessage {
  pattern: PagerPattern;
  intensity?: number;
  note?: string;
  ts: number;
}

export interface PagerStatus {
  connected: boolean;
  mode: "hardware" | "simulated";
  lastPattern: PagerPattern | null;
  lastAt: number | null;
  endpoint: string | null;
}

export interface PatternSpec {
  /** DRV2605L library 1 effect IDs, fired in order. */
  effects: number[];
  /** Gap between effects in milliseconds. */
  gapMs: number;
  label: string;
  description: string;
}

/**
 * The haptic vocabulary. Kept in sync with the table in docs/SIGNAL_PROTOCOL.md
 * and the PATTERNS dict in pi/pager.py.
 */
export const PATTERNS: Record<PagerPattern, PatternSpec> = {
  correct: {
    effects: [1],
    gapMs: 0,
    label: "Correct",
    description: "Single soft click. The learner called the right play.",
  },
  incorrect: {
    effects: [27, 27],
    gapMs: 120,
    label: "Incorrect",
    description: "Double sharp buzz. The learner deviated from correct play.",
  },
  deviation: {
    effects: [82, 82, 82],
    gapMs: 90,
    label: "Count deviation",
    description:
      "Triple ramp. The count overrules basic strategy on this hand, which is the teaching moment.",
  },
  "hot-shoe": {
    effects: [47],
    gapMs: 0,
    label: "Hot shoe",
    description: "Long pulse. The true count crossed +3.",
  },
  shuffle: {
    effects: [70],
    gapMs: 0,
    label: "Shuffle",
    description: "Descending ramp. The shoe reached the cut card.",
  },
};

/** Maximum pulses per second. A coin motor driven continuously gets hot. */
const MAX_PULSES_PER_SECOND = 4;
const MIN_INTERVAL_MS = 1000 / MAX_PULSES_PER_SECOND;

let lastPattern: PagerPattern | null = null;
let lastAt: number | null = null;
let lastDispatchAt = 0;
let lastMode: "hardware" | "simulated" = "simulated";

function endpoint(): string | null {
  return process.env.PI_PAGER_URL ?? null;
}

export function isPattern(value: unknown): value is PagerPattern {
  return typeof value === "string" && value in PATTERNS;
}

export function getStatus(): PagerStatus {
  const url = endpoint();
  return {
    connected: lastMode === "hardware",
    mode: url ? lastMode : "simulated",
    lastPattern,
    lastAt,
    endpoint: url,
  };
}

/**
 * Fire one pattern. Resolves to the resulting status and never rejects, because
 * a demo that dies when a Pi drops off Wi-Fi is worse than one that never had a Pi.
 */
export async function sendPulse(
  pattern: PagerPattern,
  note?: string,
): Promise<PagerStatus> {
  const now = Date.now();
  if (now - lastDispatchAt < MIN_INTERVAL_MS) {
    return getStatus();
  }
  lastDispatchAt = now;

  const url = endpoint();
  const message: PagerMessage = { pattern, note, ts: now };

  if (!url) {
    lastMode = "simulated";
    lastPattern = pattern;
    lastAt = now;
    console.log(`[pager:simulated] ${pattern}${note ? ` (${note})` : ""}`);
    return getStatus();
  }

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 2000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(message),
      signal: abort.signal,
    });
    lastMode = res.ok ? "hardware" : "simulated";
  } catch {
    // Pi unreachable, timed out, or refused. Degrade rather than fail.
    lastMode = "simulated";
  } finally {
    clearTimeout(timer);
  }

  lastPattern = pattern;
  lastAt = now;
  return getStatus();
}
