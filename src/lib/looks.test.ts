import { describe, expect, it } from "vitest";
import { BLOCK_IDS, blocksOf, reach, tickWake, wakeAll, wakeState } from "./wake-state";
import { FX, parseFx } from "./fx";
import { createSafetyNet } from "./safety-net";
import { CAMERA_KEYS } from "../world/cameraKeys";

describe("?fx=", () => {
  it("leaves everything on without the flag", () => {
    expect(Object.values(parseFx("?tier=1"))).toEqual(FX.map(() => true));
  });
  it("turns the named effects off, and only those", () => {
    const fx = parseFx("?fx=halo,fog");
    expect(FX.filter((name) => !fx[name])).toEqual(["halo", "fog"]);
  });
  it("turns everything off with all", () => {
    expect(Object.values(parseFx("?fx=all"))).toEqual(FX.map(() => false));
  });
});

describe("the waking city", () => {
  it("starts with only HQ awake, wakes a block when its section is reached, and keeps it awake", () => {
    expect(BLOCK_IDS.filter((id) => wakeState[id] === 1)).toEqual(["hq"]);
    reach("district-studio");
    for (let i = 0; i < 100; i++) tickWake(0.05);
    reach("hero");
    tickWake(0.05);
    expect(BLOCK_IDS.filter((id) => wakeState[id] === 1).sort()).toEqual(["hq", "studio"]);
    expect(wakeState.lab).toBe(0);
  });
  it("wakes every block by the end of the page, whatever is on it", () => {
    const seen = new Set(Object.keys(CAMERA_KEYS).filter((key) => key !== "contact").flatMap(blocksOf));
    expect(blocksOf("contact")).toEqual(BLOCK_IDS);
    expect([...seen].sort()).toEqual(BLOCK_IDS.filter((id) => id !== "hq").sort());
  });
  it("is awake at once with reduced motion", () => {
    wakeAll();
    expect(Object.values(wakeState).every((v) => v === 1)).toBe(true);
  });
});

describe("the tier 2 safety net", () => {
  const run = (fps: number, seconds: number, lowest = true) => {
    const net = createSafetyNet();
    let tripped = false;
    for (let t = 0; t < seconds; t += 1 / fps) tripped = net(1 / fps, lowest) || tripped;
    return tripped;
  };
  it("trips after three slow seconds at the lowest resolution", () => {
    expect(run(35, 2.8)).toBe(false);
    expect(run(35, 3.2)).toBe(true);
  });
  it("leaves a fast city alone, and one that can still lower its resolution", () => {
    expect(run(45, 10)).toBe(false);
    expect(run(20, 10, false)).toBe(false);
  });
  it("ignores the gap left by a hidden tab", () => {
    const net = createSafetyNet();
    expect(net(20, true)).toBe(false);
    expect(net(1 / 60, true)).toBe(false);
  });
});
