import { describe, expect, it } from "vitest";
import type { IngestedEvent } from "@ghs/shared";
import { buildHighlightCandidates } from "./highlights.js";

function makeEvent(
  overrides: Partial<IngestedEvent> & Pick<IngestedEvent, "name">,
): IngestedEvent {
  return {
    sessionId: "s1",
    tEpochMs: 1_700_000_000_000,
    source: "overwolf",
    kind: "event",
    data: {},
    ...overrides,
  };
}

describe("buildHighlightCandidates", () => {
  it("creates a kill candidate with default pads", () => {
    const events: IngestedEvent[] = [makeEvent({ name: "kill", offsetSec: 40 })];

    const out = buildHighlightCandidates("s1", events);

    expect(out).toHaveLength(1);
    expect(out[0].startSec).toBe(32);
    expect(out[0].endSec).toBe(46);
    expect(out[0].tags).toContain("kill");
  });

  it("merges nearby highlight windows", () => {
    const events: IngestedEvent[] = [
      makeEvent({ name: "kill", offsetSec: 20 }),
      makeEvent({ name: "kill", offsetSec: 23 }),
    ];

    const out = buildHighlightCandidates("s1", events, {
      prePadSec: 2,
      postPadSec: 2,
      mergeGapSec: 5,
    });

    expect(out).toHaveLength(1);
    expect(out[0].startSec).toBe(18);
    expect(out[0].endSec).toBe(25);
    expect(out[0].tags).toContain("merged");
    expect(out[0].score).toBe(20);
  });

  it("ignores non-overwolf or non-kill events", () => {
    const events: IngestedEvent[] = [
      makeEvent({ name: "assist", offsetSec: 30 }),
      makeEvent({ name: "kill", source: "obs", offsetSec: 31 }),
      makeEvent({ name: "kill", offsetSec: undefined }),
    ];

    const out = buildHighlightCandidates("s1", events);
    expect(out).toEqual([]);
  });
});
