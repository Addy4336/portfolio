import { expect, it } from "vitest";
import { Vector3 } from "three";
import { CAMERA_KEYS, type CameraKeyName } from "./cameraKeys";
import { generateBuildings, TOWER } from "./city/layout";
import { lastStation, packetAt, STATIONS, type StationId } from "./city/route";
import { flightCurve, flightEase, RIDE_END, RIDE_START, rideAt, rideWeight } from "./flight";

const buildings = generateBuildings(["hq", "studio", "estate", "lab", "exchange"]);
/** Distance from the outside of a box standing on the street (0 = inside or touching). */
const gap = (p: Vector3, b: { x: number; z: number; w: number; d: number; y?: number; h: number }) =>
  Math.hypot(
    Math.max(0, Math.abs(p.x - b.x) - b.w / 2),
    Math.max(0, Math.abs(p.z - b.z) - b.d / 2),
    Math.max(0, p.y - (b.y ?? 0) - b.h),
  );
const clear = (p: Vector3) => Math.min(...buildings.map((b) => gap(p, b)));
// the podium's width, up to the beacon: wider than the tower itself at every height
const HQ = { x: 0, z: 0, w: 1.9, d: 1.9, h: 5.6 };

const tower = { x: TOWER.x, z: TOWER.z, w: TOWER.half * 2, d: TOWER.half * 2, h: TOWER.top };

const names = (Object.keys(CAMERA_KEYS) as CameraKeyName[]).filter((k) => !k.startsWith("work-"));
const pairs = names.flatMap((a) => names.filter((b) => b !== a).map((b) => [a, b] as const));

it.each(["desktop", "mobile"] as const)("flies clear of HQ, the street and every building (%s)", (view) => {
  for (const [a, b] of pairs) {
    const curve = flightCurve(CAMERA_KEYS[a][view], CAMERA_KEYS[b][view]);
    for (let i = 0; i <= 50; i++) {
      const p = curve.getPoint(i / 50);
      expect(p.y, `${a} to ${b} height at ${i}`).toBeGreaterThanOrEqual(0.8);
      expect(gap(p, HQ), `${a} to ${b} HQ at ${i}`).toBeGreaterThan(0.3);
      expect(gap(p, tower), `${a} to ${b} radio tower at ${i}`).toBeGreaterThan(1);
      expect(clear(p), `${a} to ${b} buildings at ${i}`).toBeGreaterThan(0.15);
    }
  }
});

it("starts and lands exactly on the two shots", () => {
  const { "district-studio": a, "district-lab": b } = CAMERA_KEYS;
  const curve = flightCurve(a.desktop, b.desktop);
  expect(curve.getPoint(0).distanceTo(new Vector3(...a.desktop.position))).toBeLessThan(1e-6);
  expect(curve.getPoint(1).distanceTo(new Vector3(...b.desktop.position))).toBeLessThan(1e-6);
  expect([flightEase(0), flightEase(1)]).toEqual([0, 1]);
});

it("rides from the map to the street and back without a jump, clear of the city", () => {
  const map = CAMERA_KEYS.pipeline.desktop;
  expect([rideWeight(0), rideWeight((RIDE_START + RIDE_END) / 2), rideWeight(4)]).toEqual([0, 1, 0]);
  let last = rideAt(0, map).position;
  expect(last).toEqual(map.position);
  for (let i = 1; i <= 800; i++) {
    const { position } = rideAt((i / 800) * 4, map);
    const p = new Vector3(...position);
    expect(p.distanceTo(new Vector3(...last)), `step ${i}`).toBeLessThan(0.35);
    expect(gap(p, HQ), `HQ at ${i}`).toBeGreaterThan(0.3);
    expect(clear(p), `buildings at ${i}`).toBeGreaterThan(0.15);
    expect(p.y).toBeGreaterThanOrEqual(0.8);
    last = position;
  }
  expect(last).toEqual(map.position);
});

it("never loses sight of the packet on the street", () => {
  const out: [number, number] = [0, 0];
  for (let p = RIDE_START; p < 2.7; p += 0.01) {
    packetAt(p, out);
    const packet = new Vector3(out[0], 0.35, out[1]);
    // the real camera eases after the path, so check from a little behind it too
    for (const lag of [0, 0.06]) {
      const eye = new Vector3(...rideAt(p - lag, CAMERA_KEYS.pipeline.desktop).position);
      for (let t = 0; t < 1; t += 0.02) expect(clear(eye.clone().lerp(packet, t)), `hidden at ${p.toFixed(2)}, lag ${lag}`).toBeGreaterThan(0);
    }
  }
});

it("stops the packet at Hands before it reports back to the Brain", () => {
  const at = (p: number) => {
    const out: [number, number] = [0, 0];
    return { ...packetAt(p, out), out };
  };
  expect(at(2.55)).toEqual({ leg: 2, dwelling: true, out: STATIONS.hands });
  expect(at(2.9999).out[0]).toBeCloseTo(STATIONS.brain[0], 1);
  expect(at(2.9999).dwelling).toBe(false);
});

it("leaves a station from its own orbit, scrolling down or back up", () => {
  const visit = (trip: number[]) => {
    let home: StationId = "ear";
    return trip.map((p) => (home = lastStation(p, home)));
  };
  expect(visit([0.9, 1.01, 1.9, 2.01, 2.6, 2.75])).toEqual(["ear", "ear", "brain", "brain", "hands", "hands"]);
  expect(visit([2.6, 2.44, 1.9, 1.69, 0.9])).toEqual(["hands", "hands", "brain", "brain", "ear"]);
});
