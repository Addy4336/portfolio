import { describe, expect, it } from "vitest";
import { frameStats } from "./frame-stats";

describe("frameStats", () => {
  it("averages over time, so slow frames count for as long as they lasted", () => {
    // 19 frames of 10 ms and one of 110 ms: 20 frames in 300 ms.
    expect(frameStats([...Array(19).fill(10), 110])).toEqual({ fps: 66.7, p95Ms: 10, worstMs: 110, frames: 20 });
  });
  it("refuses to invent a number from no frames", () => {
    expect(() => frameStats([])).toThrow(/no frames/i);
  });
});
