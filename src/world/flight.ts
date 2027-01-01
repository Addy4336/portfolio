import { CatmullRomCurve3, Vector3 } from "three";
import { scrollToTarget, stopScroll } from "../components/SmoothScroll";
import { fx } from "../lib/fx";
import type { CameraKey, CameraKeyName } from "./cameraKeys";
import { packetAt } from "./city/route";

type P3 = [number, number, number];

export const FLIGHT_SECONDS = 1.8;

/** Plain and mutable: CameraRig advances it every frame, moving the camera and the page (`scroll`: from, to) together. */
export const flightState: { active: boolean; t: number; key: CameraKeyName | null; scroll: [number, number] } = {
  active: false,
  t: 0,
  key: null,
  scroll: [0, 0],
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Leaves promptly, lands softly. */
export const flightEase = (t: number) => smooth(0, 1, 1 - (1 - clamp01(t)) ** 1.6);

/** How far the camera turns around HQ between two shots, the short way round (radians, signed). */
export function turnBetween(from: CameraKey, to: CameraKey) {
  const d = Math.atan2(to.position[2], to.position[0]) - Math.atan2(from.position[2], from.position[0]);
  return Math.atan2(Math.sin(d), Math.cos(d));
}

/** The path between two shots: up and around HQ, never through it. */
export function flightCurve(from: CameraKey, to: CameraKey): CatmullRomCurve3 {
  const [ax, ay, az] = from.position;
  const [bx, by, bz] = to.position;
  const start = Math.atan2(az, ax);
  const turn = turnBetween(from, to);
  const ra = Math.hypot(ax, az);
  const rb = Math.hypot(bx, bz);
  // A long hop between two low shots needs the most height; a dive already has it.
  const lift = Math.max(0, Math.hypot(bx - ax, bz - az) * 0.29 - Math.abs(by - ay) * 0.25);
  const steps = 10;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const u = i / steps;
    const r = ra + (rb - ra) * u;
    const angle = start + turn * u;
    return new Vector3(Math.cos(angle) * r, ay + (by - ay) * u + Math.sin(Math.PI * u) * lift, Math.sin(angle) * r);
  });
  points[0].set(ax, ay, az);
  points[steps].set(bx, by, bz);
  return new CatmullRomCurve3(points);
}

/**
 * Flies to a section's shot and scrolls the page to that section. Scroll stays
 * in charge: the flight ends on the shot scrolling there would have given.
 */
export function flyTo(key: CameraKeyName) {
  const el = document.querySelector<HTMLElement>(`[data-cam="${key}"]`);
  if (!el) return;
  // a little way into the section, so its own camera shot is the one held
  const top = Math.round(el.getBoundingClientRect().top + window.scrollY + Math.min(el.offsetHeight * 0.08, 160));
  if (!fx.flight || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return scrollToTarget(top);
  stopScroll(); // "Play the trip" may be holding the page
  const end = Math.min(top, document.documentElement.scrollHeight - window.innerHeight);
  Object.assign(flightState, { active: true, t: 0, key, scroll: [window.scrollY, end] });
}

/* ---- The ride: "How I build", from the map down to street level and back. ---- */

/** Trip progress (see pipeline-state.ts) where the camera has reached the street, and where it leaves it. */
export const RIDE_START = 1;
export const RIDE_END = 2.6;
const DIVE_FROM = 0.3;
const CLIMB_TO = 3.2;

/** [trip progress, x, y, z]: over the Ear, then along the ring road behind the packet, just above the rooftops beside it. */
const CHASE: [number, number, number, number][] = [
  [RIDE_START, 0.4, 2.2, -6.9],
  [1.16, 0, 2.8, -4.2],
  [1.25, -0.1, 2.5, -2.8],
  [1.36, 0, 2, -2.4],
  [1.5, 0.4, 1.8, -2.2],
  [1.62, 1, 1.8, -2],
  [1.75, 1.45, 1.7, -1.2],
  [2, 1.4, 1.75, -1.3],
  [2.11, 1.6, 1.9, -1.9],
  [2.24, 1.9, 1.8, -0.7],
  [2.34, 1.9, 1.75, 0.6],
  [2.46, 1.3, 1.8, 1.5],
  [RIDE_END, 1.1, 1.9, 1.6],
];
const chaseCurve = new CatmullRomCurve3(CHASE.map(([, x, y, z]) => new Vector3(x, y, z)));

function chaseAt(progress: number, frame: CameraKey["frame"]): CameraKey {
  const p = Math.min(RIDE_END, Math.max(RIDE_START, progress));
  const i = Math.min(CHASE.length - 2, CHASE.findLastIndex(([at]) => at <= p));
  const [a, b] = [CHASE[i][0], CHASE[i + 1][0]];
  const at = chaseCurve.getPoint((i + (p - a) / (b - a)) / (CHASE.length - 1));
  // Look a little ahead of the packet, averaged so its square corners don't whip the camera round.
  const target: P3 = [0, 0.8, 0];
  const out: [number, number] = [0, 0];
  const samples = 5;
  for (let k = 0; k < samples; k++) {
    packetAt(p + k * 0.02, out);
    target[0] += out[0] / samples;
    target[2] += out[1] / samples;
  }
  return { position: at.toArray() as P3, target, fov: 56, frame };
}

/** 0 = the map view, 1 = down on the street. */
export const rideWeight = (progress: number) =>
  smooth(DIVE_FROM, RIDE_START, progress) * (1 - smooth(RIDE_END, CLIMB_TO, progress));

let paths: { map: CameraKey; dive: CatmullRomCurve3; climb: CatmullRomCurve3 } | null = null;

/** Transit's shot at a point of the trip. `map` is the view it leaves from and returns to. */
export function rideAt(progress: number, map: CameraKey): CameraKey {
  const w = rideWeight(progress);
  if (w === 0) return map;
  const chase = chaseAt(progress, map.frame);
  if (w === 1) return chase;
  if (paths?.map !== map) {
    paths = {
      map,
      dive: flightCurve(map, chaseAt(RIDE_START, map.frame)),
      climb: flightCurve(map, chaseAt(RIDE_END, map.frame)),
    };
  }
  const mix = (a: number, b: number) => a + (b - a) * w;
  return {
    position: (progress < RIDE_START ? paths.dive : paths.climb).getPoint(w).toArray() as P3,
    target: map.target.map((v, i) => mix(v, chase.target[i])) as P3,
    fov: mix(map.fov, chase.fov),
    frame: map.frame,
  };
}
