import { nanoid } from "nanoid";
import type { HighlightCandidate, IngestedEvent } from "@ghs/shared";

export interface HighlightRulesConfig {
  prePadSec: number;
  postPadSec: number;
  mergeGapSec: number;
}

const DEFAULTS: HighlightRulesConfig = {
  prePadSec: 8,
  postPadSec: 6,
  mergeGapSec: 5
};

/**
 * MVP heuristic:
 * - trigger on overwolf "kill" events (or any event name matching /kill/i)
 * - assign a simple score
 * - merge near-overlapping windows
 */
export function buildHighlightCandidates(
  sessionId: string,
  events: IngestedEvent[],
  cfg: Partial<HighlightRulesConfig> = {}
): HighlightCandidate[] {
  const c: HighlightRulesConfig = { ...DEFAULTS, ...cfg };

  const killEvents = events
    .filter(e => e.source === "overwolf")
    .filter(e => /\bkill\b/i.test(e.name))
    .filter(e => typeof e.offsetSec === "number");

  const raw = killEvents.map((e) => {
    const startSec = Math.max(0, (e.offsetSec ?? 0) - c.prePadSec);
    const endSec = (e.offsetSec ?? 0) + c.postPadSec;
    const score = 10; // TODO: streak logic + audio excitement boosts
    return <HighlightCandidate>{
      id: nanoid(),
      sessionId,
      startSec,
      endSec,
      score,
      tags: ["kill"],
      triggerEvent: { name: e.name, tEpochMs: e.tEpochMs, offsetSec: e.offsetSec }
    };
  });

  // merge overlapping/nearby windows
  raw.sort((a, b) => a.startSec - b.startSec);
  const merged: HighlightCandidate[] = [];
  for (const h of raw) {
    const last = merged[merged.length - 1];
    if (!last) {
      merged.push(h);
      continue;
    }
    if (h.startSec <= last.endSec + c.mergeGapSec) {
      last.endSec = Math.max(last.endSec, h.endSec);
      last.score += h.score;
      last.tags = Array.from(new Set([...last.tags, ...h.tags, "merged"]));
    } else {
      merged.push(h);
    }
  }
  return merged;
}
