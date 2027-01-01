import { describe, expect, it } from "vitest";
import { createGovernor, levelsFor } from "./governor";

const levels = levelsFor([0.75, 1.5]);

/** Runs a device whose frame rate depends on the level it is drawing at. */
function run(fpsAt: (level: number) => number, seconds: number, govern = createGovernor(levels.length)) {
  let level = 0;
  const seen = [level];
  for (let t = 0; t < seconds; ) {
    const delta = 1 / fpsAt(level);
    t += delta;
    level = govern(delta);
    if (level !== seen.at(-1)) seen.push(level);
  }
  return seen;
}

describe("what the city gives up", () => {
  it("is sharpness first, then agents, then effects", () => {
    expect(levels.map((l) => `${l.dpr} ${l.agents} ${l.effects}`)).toEqual([
      "1.5 1 true", "1.25 1 true", "1 1 true", "0.75 1 true", "0.75 0.5 true", "0.75 0.5 false",
    ]);
  });
});

describe("the governor", () => {
  it("leaves a fast device alone", () => {
    expect(run(() => 60, 60)).toEqual([0]);
  });
  it("steps down until the device keeps up, and never tries the slow levels again", () => {
    expect(run((level) => [22, 29, 58][level] ?? 60, 120)).toEqual([0, 1, 2]);
  });
  it("climbs back after a calm spell when it started low", () => {
    expect(run(() => 60, 21, createGovernor(levels.length, 2)).slice(1)).toEqual([2, 1]);
  });
  it("gives back what it took when stepping down changes nothing, as with a 30 fps battery saver", () => {
    expect(run(() => 30, 60)).toEqual([0, 1, 2, 0]);
  });
  it("still steps down if a capped device then really slows", () => {
    const govern = createGovernor(levels.length);
    run(() => 30, 20, govern);
    expect(run(() => 15, 3, govern).at(-1)).toBe(1);
  });
  it("ignores the gap left by a hidden tab, and stops at the last level", () => {
    const govern = createGovernor(levels.length);
    expect(govern(20)).toBe(0);
    expect(govern(1 / 60)).toBe(0);
    expect(run((level) => 5 + level * 2, 60).at(-1)).toBe(levels.length - 1);
  });
});
