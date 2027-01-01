"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type CatmullRomCurve3, MathUtils, PerspectiveCamera, Vector3 } from "three";
import { whoosh } from "@/lib/ambience";
import { fx } from "@/lib/fx";
import { FLIGHT_END_EVENT } from "@/lib/city-command";
import { pipelineState } from "@/lib/pipeline-state";
import { reach, tickWake } from "@/lib/wake-state";
import { listenToPointer, pointerState } from "@/lib/pointer-state";
import { CAMERA_KEYS, framing, phoneView, type CameraKey, type CameraShot } from "./cameraKeys";
import { dive } from "./door";
import { FLIGHT_SECONDS, flightCurve, flightEase, flightState, rideAt, rideWeight, turnBetween } from "./flight";

/** `hold`: fraction of the section during which its shot stays put before gliding on. */
type Section = { el: HTMLElement; key: string; shot: CameraShot; top: number; height: number; hold: number };

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Reads every `[data-cam]` section's position on the page (and its optional
 * `data-cam-hold`). Re-run on resize / content changes.
 */
function measureSections(): Section[] {
  const heading = document.querySelector("h1");
  framing.heading = heading ? heading.getBoundingClientRect().top + window.scrollY : Infinity;
  return [...document.querySelectorAll<HTMLElement>("[data-cam]")]
    .map((el) => {
      const shot = CAMERA_KEYS[el.dataset.cam as keyof typeof CAMERA_KEYS];
      const rect = el.getBoundingClientRect();
      const hold = Number(el.dataset.camHold ?? 0.45);
      return shot ? { el, key: el.dataset.cam!, shot, top: rect.top + window.scrollY, height: rect.height, hold } : null;
    })
    .filter((s): s is Section => s !== null)
    .sort((a, b) => a.top - b.top);
}

/** Shots far enough apart that a straight line between them would cut through the city. */
const isPlace = (key: string) => key.startsWith("district-") || key === "contact";

function endFlight(landed: boolean) {
  flightState.active = false;
  window.dispatchEvent(new CustomEvent(FLIGHT_END_EVENT, { detail: landed }));
}

const MAX_BANK = MathUtils.degToRad(3);
const FLIGHT_WIDEN = 6;

/** `still`: reduced motion with a forced tier. The camera cuts between shots instead of moving. */
export function CameraRig({ isMobile, still }: { isMobile: boolean; still: boolean }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const sections = useRef<Section[]>([]);
  const pointer = useRef({ sx: 0, sy: 0 });
  const current = useRef<{ pos: Vector3; target: Vector3; fov: number; fx: number; fy: number; bank: number } | null>(
    null,
  );
  const flight = useRef<{ from: CameraKey; to: CameraKey; curve: CatmullRomCurve3; width: number } | null>(null);
  const glide = useRef<{ from: CameraKey; to: CameraKey; curve: CatmullRomCurve3 } | null>(null);
  /** Units a second. After a takeover (`grip` 0, back to 1 in under a second) the camera carries on at this speed, not faster. */
  const speed = useRef(0);
  const grip = useRef(1);
  const tmp = useMemo(
    () => ({
      pos: new Vector3(), target: new Vector3(), a: new Vector3(), b: new Vector3(),
      view: { pos: new Vector3(), target: new Vector3(), fov: 0, fx: 0, fy: 0 },
    }),
    [],
  );

  useEffect(() => {
    const refresh = () => (sections.current = measureSections());
    refresh();
    const ro = new ResizeObserver(refresh);
    ro.observe(document.body);
    // The canvas outlives page navigations, so also re-read the sections
    // periodically: a new page can have the same height as the old one.
    const timer = window.setInterval(refresh, 800);
    listenToPointer();
    // Any input hands a flight back to the scroll, from wherever it has got to. So does the browser's Back button.
    const inputs = ["wheel", "pointerdown", "keydown", "popstate"] as const;
    const takeOver = () => {
      if (!flightState.active) return;
      endFlight(false);
      grip.current = 0;
    };
    for (const name of inputs) window.addEventListener(name, takeOver, { capture: true, passive: true });
    return () => {
      for (const name of inputs) window.removeEventListener(name, takeOver, { capture: true });
      if (flightState.active) endFlight(false);
      ro.disconnect();
      window.clearInterval(timer);
    };
  }, []);

  useFrame(({ clock }, delta) => {
    const portrait = phoneView();
    framing.phone = portrait;
    const pick = (shot: CameraShot): CameraKey => (portrait ? shot.mobile : shot.desktop);
    // Beside the text a place needs the width of a 16:10 window, and a little more as the text takes a bigger share.
    const wider = portrait ? 1 : Math.min(1.7, Math.max(1, (1.6 * size.height) / size.width) ** 1.5);
    const lens = ({ fov, fixed }: CameraKey) =>
      fixed ? fov : MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(fov) / 2) * wider));

    // Which section is the middle of the viewport in, and how far through it?
    if (sections.current[0]?.el.isConnected === false) sections.current = measureSections(); // another page has opened
    const list = sections.current;
    const mid = window.scrollY + window.innerHeight * 0.5;
    let from: CameraKey = pick(CAMERA_KEYS.hero);
    let to = from;
    let blend = 0;
    let around: CatmullRomCurve3 | null = null;
    let riding = 0;
    if (list.length) {
      let i = list.findIndex((s, k) => mid < s.top + s.height || k === list.length - 1);
      if (i < 0) i = list.length - 1;
      const s = list[i];
      // a flight passes over sections without waking them: a district lights up when you arrive
      if (!flightState.active) reach(s.key);
      from = pick(s.shot);
      const next = list[i + 1];
      if (next) {
        to = pick(next.shot);
        // hold the shot for the first part of the section, then glide to the next
        blend = smoothstep(s.hold, 1, (mid - s.top) / s.height);
        if (still) blend = Math.round(blend);
        if (isPlace(s.key) && isPlace(next.key) && fx.flight) {
          if (glide.current?.from !== from || glide.current.to !== to) glide.current = { from, to, curve: flightCurve(from, to) };
          around = glide.current.curve;
        }
      } else {
        to = from;
      }
      if (s.key === "pipeline" && !portrait && !isMobile && !still && fx.ride) {
        from = rideAt(pipelineState.progress, from);
        riding = rideWeight(pipelineState.progress);
      }
    }

    tickWake(delta);

    if (around) around.getPoint(blend, tmp.pos);
    else tmp.pos.fromArray(from.position).lerp(tmp.a.fromArray(to.position), blend);
    tmp.target.fromArray(from.target).lerp(tmp.b.fromArray(to.target), blend);
    let fov = lens(from) + (lens(to) - lens(from)) * blend;
    let frameX = from.frame[0] + (to.frame[0] - from.frame[0]) * blend;
    let frameY = from.frame[1] + (to.frame[1] - from.frame[1]) * blend;
    let bank = 0;

    // A flight runs from wherever the camera is to the section's own shot.
    let e = 1;
    if (flightState.active && flightState.key) {
      const c = current.current;
      if (flightState.t === 0 && c) {
        const start: CameraKey = { position: c.pos.toArray(), target: c.target.toArray(), fov: c.fov, frame: [c.fx, c.fy] };
        const end = pick(CAMERA_KEYS[flightState.key]);
        flight.current = { from: start, to: end, curve: flightCurve(start, end), width: size.width };
        whoosh();
      }
      flightState.t = Math.min(1, flightState.t + delta / FLIGHT_SECONDS);
      const f = flight.current;
      if (f) {
        e = flightEase(flightState.t);
        const mix = (a: number, b: number) => a + (b - a) * e;
        window.scrollTo({ top: mix(...flightState.scroll), behavior: "instant" });
        f.curve.getPoint(e, tmp.pos);
        tmp.target.fromArray(f.from.target).lerp(tmp.b.fromArray(f.to.target), e);
        // short hops barely tilt or widen
        const arc = Math.sin(Math.PI * e) * Math.min(1, f.curve.points[0].distanceTo(f.curve.points[f.curve.points.length - 1]) / 10);
        fov = mix(f.from.fov, lens(f.to)) + arc * FLIGHT_WIDEN;
        frameX = mix(f.from.frame[0], f.to.frame[0]);
        frameY = mix(f.from.frame[1], f.to.frame[1]);
        bank = arc * MAX_BANK * Math.max(-1, Math.min(1, turnBetween(f.from, f.to)));
      }
      // a new width moves every section, so the page target is stale (height alone changes as phone toolbars slide)
      if (flightState.t >= 1 || f?.width !== size.width) endFlight(flightState.t >= 1);
    }

    // slow idle drift around the city, plus a little cursor parallax
    const t = clock.elapsedTime;
    const p = pointer.current;
    const k = 1 - Math.exp(-delta * 3);
    p.sx += (pointerState.x - p.sx) * k;
    p.sy += (pointerState.y - p.sy) * k;
    // (it fades in along a flight, which starts from a camera that already has it)
    const angle = still ? 0 : (Math.sin(t * 0.07) * 0.05 + (portrait ? 0 : p.sx * 0.06)) * e;
    const dx = tmp.pos.x - tmp.target.x;
    const dz = tmp.pos.z - tmp.target.z;
    tmp.pos.x = tmp.target.x + dx * Math.cos(angle) - dz * Math.sin(angle);
    tmp.pos.z = tmp.target.z + dx * Math.sin(angle) + dz * Math.cos(angle);
    tmp.pos.y += portrait || still ? 0 : -p.sy * 0.35 * e;

    // damp towards the goal so scroll jumps never snap the camera
    const c = (current.current ??= {
      pos: tmp.pos.clone(),
      target: tmp.target.clone(),
      fov,
      fx: frameX,
      fy: frameY,
      bank: 0,
    });
    // down on the street the camera keeps closer to its path, or rooftops slide in front of the packet
    let d = still || e < 1 ? 1 : 1 - Math.exp(-delta * 4 * (1 + 1.5 * riding));
    const step = c.pos.distanceTo(tmp.pos);
    if (grip.current < 1) {
      grip.current = Math.min(1, grip.current + delta / 0.8);
      const limit = Math.max(speed.current, 3) * (1 + 2 * grip.current ** 2);
      if (step > 0) d = Math.min(d, (limit * delta) / step);
    } else if (delta > 0) speed.current = (step * d) / delta;
    c.pos.lerp(tmp.pos, d);
    c.target.lerp(tmp.target, d);
    c.fov += (fov - c.fov) * d;
    c.fx += (frameX - c.fx) * d;
    c.fy += (frameY - c.fy) * d;
    c.bank += (bank - c.bank) * d;

    // a visit through a gate starts from this shot and comes back to it
    const { view } = tmp;
    view.pos.copy(c.pos);
    view.target.copy(c.target);
    [view.fov, view.fx, view.fy] = [c.fov, c.fx, c.fy];
    dive(view, delta);

    camera.position.copy(view.pos);
    camera.lookAt(view.target);
    camera.rotateZ(c.bank);
    const w = size.width;
    const h = size.height;
    camera.fov = view.fov;
    // the header (64px) covers more of a low window, a phone held sideways, so the city sits lower there
    const drop = Math.max(0, 64 / h - 0.11);
    camera.setViewOffset(w, h, view.fx * w, (view.fy - drop) * h, w, h);
    camera.updateProjectionMatrix();
  });

  return null;
}
