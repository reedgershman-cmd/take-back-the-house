import type { PagerPattern } from "@/lib/pager";

/**
 * Fire a haptic pattern from the browser.
 *
 * Fire and forget. A failed request is swallowed on purpose: the pager is an
 * accessory to the lesson, and a learner should never see the trainer break
 * because a Pi is off or a network call timed out.
 */
export async function pulse(pattern: PagerPattern, note?: string): Promise<void> {
  try {
    await fetch("/api/pager", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pattern, note }),
    });
  } catch {
    // Intentionally silent.
  }
}
