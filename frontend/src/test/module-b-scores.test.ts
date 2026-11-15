import { describe, expect, it } from "vitest";
import type { SessionSummary } from "../api/client";
import { moduleBTrackToZ, scoresFromSession } from "../lib/apiAdapters";

describe("Module B display scores", () => {
  it("maps the engine state/concern to the developmental axis, not raw irt_theta", () => {
    const typical = moduleBTrackToZ({ state: "Typical", score: 0.1, n: 3, irt_theta: -2.6 });
    const monitor = moduleBTrackToZ({ state: "Monitor", score: 0.55, n: 3, irt_theta: -1.2 });
    const refer = moduleBTrackToZ({ state: "Refer", score: 0.9, n: 3, irt_theta: -0.4 });

    expect(typical).not.toBeNull();
    expect(typical as number).toBeGreaterThanOrEqual(-1); // going well
    expect(monitor as number).toBeLessThan(-1); // keep an eye on this
    expect(monitor as number).toBeGreaterThanOrEqual(-2);
    expect(refer as number).toBeLessThan(-2); // worth discussing

    // The same typical area with a different latent theta must not move bands.
    expect(moduleBTrackToZ({ state: "Typical", score: 0.1, n: 3, irt_theta: -0.2 })).toBe(typical);
  });

  it("drops areas that were not asked or have no answers", () => {
    expect(moduleBTrackToZ({ state: "Not asked", score: 0.9, n: 0 })).toBeNull();
    expect(moduleBTrackToZ({ state: "Typical", score: 0.1, n: 0 })).toBeNull();
    expect(moduleBTrackToZ(null)).toBeNull();
  });

  it("returns only asked areas, keeping the design domain keys", () => {
    const session = {
      domain_details: {
        attention: { state: "Typical", score: 0.1, n: 3, irt_theta: -2.6 },
        listening_speaking: { state: "Not asked", n: 0 },
        reading: { state: "Refer", score: 0.9, n: 2, irt_theta: -0.4 },
      },
      domain_scores: { communication: 0.5 },
    } as unknown as SessionSummary;

    const scores = scoresFromSession(session);
    expect(Object.keys(scores).sort()).toEqual(["attention", "reading"]);
    expect(scores.attention).toBeGreaterThanOrEqual(-1);
    expect(scores.reading).toBeLessThan(-2);
  });

  it("never resurrects Module B areas from domain_scores", () => {
    const session = {
      module: "B",
      domain_details: { attention: { state: "Not asked", n: 0 } },
      domain_scores: { attention: 0.9, reading: 0.2 },
    } as unknown as SessionSummary;

    expect(scoresFromSession(session)).toEqual({});
  });
});
