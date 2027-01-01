"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { lazy, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PHONE_DPR, QUALITY, type Tier } from "@/lib/tier";
import { fx } from "@/lib/fx";
import { createGovernor, levelsFor } from "@/lib/governor";
import { wakeAll } from "@/lib/wake-state";
import "./vignette";
import TargetCursor from "../bits/TargetCursor";
import { Bench, FrameRate } from "./Bench";
import { boot, BOOT_SECONDS, FALL_SECONDS, CITY_READY_EVENT, tellPage, type CityReadyDetail } from "./boot";
import { CameraRig } from "./CameraRig";
import { CityPicker } from "./CityPicker";
import { DoorCard } from "./DoorCard";
import { GrowScreen } from "./GrowScreen";
import { Agents } from "./city/Agents";
import { Air } from "./city/Air";
import { Arrival } from "./city/Arrival";
import { Buildings } from "./city/Buildings";
import { Character } from "./city/Character";
import { Districts } from "./city/Districts";
import { Flare } from "./city/Flare";
import { Glow } from "./city/Glow";
import { Park } from "./city/Park";
import type { CityProject } from "@/lib/districts";
import { Ground } from "./city/Ground";
import { HQ, hqBuildings } from "./city/HQ";
import { generateBuildings } from "./city/layout";
import { Packet } from "./city/Packet";
import { RadioTower } from "./city/RadioTower";
import { Stations } from "./city/Stations";
import { applyLevel, rememberedLevel, rememberLevel } from "./level";
import { palette } from "./palette";
import { Precompile } from "./Precompile";
import { SignAtlas } from "./signs/SignAtlas";
import { SmoothEdges } from "./SmoothEdges";
import { BatchShaders } from "./StaticBatch";

// Post-processing is only downloaded on tiers that use it.
const Effects = lazy(() => import("./Effects"));

type SceneProps = {
  tier: Exclude<Tier, 0>;
  isMobile: boolean;
  gpu?: number;
  projects: CityProject[];
  onReady: () => void;
  onContextLost: () => void;
};

/** Reports the GPU taking the context away. Stops listening before R3F's own unmount releases it. */
function ContextGuard({ onLost }: { onLost: () => void }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [gl, onLost]);
  return null;
}

/** Starts the boot clock on the first frame and tells the page the city is up. */
function BootClock({ agents, still, onReady }: { agents: number; still: boolean; onReady: () => void }) {
  const started = useRef(false);
  const raf = useRef(0);
  useEffect(() => {
    // a city that comes back (from /quick/) boots again
    Object.assign(boot, { startedAt: -1, value: 0, fall: 0, skip: false });
    const onScroll = () => {
      if (started.current) boot.skip = true;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf.current);
    };
  }, []);
  const calm = useRef({ since: 0, frames: 0 });
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    if (!started.current) {
      started.current = true;
      calm.current.since = t;
      if (still) {
        boot.value = 1; // reduced motion: the city is already up, and awake
        wakeAll();
      }
      raf.current = requestAnimationFrame(() => {
        onReady();
        tellPage(new CustomEvent<CityReadyDetail>(CITY_READY_EVENT, { detail: { agents } }));
      });
    }
    if (boot.value >= 1) return;
    if (boot.startedAt < 0 && !boot.skip) {
      // The first frames stutter while the graphics driver warms up, just as the canvas fades in.
      // Start on a steady picture, or after 0.7 seconds at the latest.
      const c = calm.current;
      c.frames = delta < 0.04 ? c.frames + 1 : 0;
      const shown = t - c.since;
      if (shown < 0.7 && (shown < 0.25 || c.frames < 4)) return;
      // The signal only falls for someone looking at the hero; otherwise the city just boots.
      const arrives = fx.arrival && window.scrollY < window.innerHeight / 2;
      boot.startedAt = t + (arrives ? FALL_SECONDS : 0);
      if (!arrives) boot.fall = 1;
    }
    if (boot.skip) {
      boot.fall = 1;
      boot.value = Math.min(1, boot.value + delta * 6);
      return;
    }
    if (boot.fall < 1) boot.fall = Math.min(1, Math.max(0, 1 - (boot.startedAt - t) / FALL_SECONDS));
    boot.value = Math.min(1, Math.max(0, (t - boot.startedAt) / BOOT_SECONDS));
  });
  return null;
}

/** Gives up sharpness, agents and effects, in that order, while the city can't keep up (see governor.ts). */
function Governor({ levels, start, resting, onLevel }: { levels: number; start: number; resting: boolean; onLevel: (level: number) => void }) {
  const [govern] = useState(() => createGovernor(levels, start));
  const level = useRef(start);
  useFrame((_, delta) => {
    if (resting || boot.value < 1) return; // a resting city is slow on purpose
    const next = govern(delta);
    if (next === level.current) return;
    level.current = next;
    onLevel(next);
  });
  return null;
}

const REST_AFTER_MS = 10_000;

/** True once nobody has touched the page for 10 seconds. */
function useResting(on: boolean) {
  const [resting, setResting] = useState(false);
  useEffect(() => {
    if (!on) return;
    let timer = 0;
    const wake = () => {
      setResting(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setResting(true), REST_AFTER_MS);
    };
    const inputs = ["pointerdown", "touchstart", "scroll", "keydown"] as const;
    for (const name of inputs) window.addEventListener(name, wake, { passive: true });
    wake();
    return () => {
      window.clearTimeout(timer);
      for (const name of inputs) window.removeEventListener(name, wake);
    };
  }, [on]);
  return resting;
}

/**
 * Phones: asks for every frame, and for 30 a second while the page rests. Changing `frameloop` instead
 * would set the city's clock back to zero, and everything timed by it would stand still until it caught up.
 */
function PhoneLoop({ resting }: { resting: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let last = 0;
    let frame = requestAnimationFrame(function loop(now) {
      frame = requestAnimationFrame(loop);
      if (resting && boot.value >= 1 && now - last < 30) return;
      last = now;
      invalidate(resting ? 1 : 2); // asked for one frame at a time, R3F stops its loop after each and draws only every second one
    });
    return () => cancelAnimationFrame(frame);
  }, [invalidate, resting]);
  return null;
}

function City({
  agents,
  projects,
  bloom,
  still,
  onStaged,
}: {
  agents: number;
  projects: CityProject[];
  bloom: boolean;
  still: boolean;
  onStaged: () => void;
}) {
  // Generic filler everywhere except HQ and the four project districts.
  const buildings = useMemo(
    () => [...generateBuildings(["hq", "studio", "estate", "lab", "exchange"]), ...hqBuildings],
    [],
  );
  // Mount the city in stages, each as a separate (interruptible) transition,
  // so creating hundreds of three.js objects never blocks the page in one
  // long task. The frame loop is off until everything is in and compiled.
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (stage >= LAST_STAGE) {
      onStaged();
      return;
    }
    const t = setTimeout(() => startTransition(() => setStage((s) => s + 1)), 0);
    return () => clearTimeout(t);
  }, [stage, onStaged]);

  return (
    // Named groups so ?bench can report draw calls per part.
    <group>
      <group name="ground"><Ground /></group>
      <group name="buildings"><Buildings buildings={buildings} /></group>
      <group name="hq"><HQ /></group>
      {stage >= 1 && (
        <>
          <group name="adi"><Character /></group>
          <group name="stations"><Stations /></group>
          <group name="packet"><Packet /></group>
          <group name="agents"><Agents count={agents} /></group>
        </>
      )}
      {stage >= 2 && <group name="districts"><Districts projects={projects} /></group>}
      {stage >= 3 && (
        <>
          <group name="park"><Park project={projects.find((p) => p.district === "park")} buildings={buildings} /></group>
          <group name="tower"><RadioTower /></group>
          <group name="flare"><Flare /><Arrival /></group>
          <group name="looks"><Glow projects={projects} bloom={bloom} still={still} /><Air /></group>
        </>
      )}
    </group>
  );
}

const LAST_STAGE = 3;

export default function Scene({ tier, isMobile, gpu = 2, projects, onReady, onContextLost }: SceneProps) {
  // The tier is fixed for the session; the governor moves between its levels.
  const quality = QUALITY[tier];
  const levels = useMemo(() => {
    const [low, high] = isMobile ? PHONE_DPR : quality.dpr;
    return levelsFor([low, Math.max(low, Math.min(high, window.devicePixelRatio))]); // never sharper than the screen
  }, [isMobile, quality]);
  const [benching] = useState(() => new URLSearchParams(window.location.search).has("bench")); // timings need a level that stays put
  const [start] = useState(() => {
    const sharp = isMobile && gpu < 2 ? 1 : window.devicePixelRatio;
    return (benching ? null : rememberedLevel(tier, levels.length)) ?? levels.findIndex((l) => l.dpr <= Math.max(1, sharp));
  });
  const [level, setLevel] = useState(start);
  const now = levels[level];
  const bloom = quality.bloom && now.effects;
  const onLevel = useCallback(
    (next: number) => {
      setLevel(next);
      rememberLevel(tier, levels.length, next);
    },
    [tier, levels],
  );
  const resting = useResting(isMobile);
  // Nothing renders until the whole city is mounted and every shader has
  // compiled in the background.
  const [staged, setStaged] = useState(false);
  const onStaged = useCallback(() => setStaged(true), []);
  // Only reached with a forced ?tier=: otherwise reduced motion gets the still picture.
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [compiled, setCompiled] = useState(false);
  const onCompiled = useCallback(() => setCompiled(true), []);
  const agents = isMobile ? Math.round(quality.agents * 0.6) : quality.agents;
  const walking = Math.ceil(agents * now.agents);
  useLayoutEffect(() => applyLevel(now, quality.bloom), [now, quality]);
  const told = useRef(walking);
  useEffect(() => {
    if (told.current === walking) return;
    told.current = walking;
    tellPage(new CustomEvent<CityReadyDetail>(CITY_READY_EVENT, { detail: { agents: walking } }));
  }, [walking]);

  return (
    <>
    {fx.cursor && !still && !isMobile && <TargetCursor />}
    {fx.door && <DoorCard projects={projects} />}
    <Canvas
      flat
      dpr={now.dpr}
      frameloop={compiled ? (isMobile ? "demand" : "always") : "never"} // phones are paced by PhoneLoop
      gl={{ antialias: false, powerPreference: "high-performance" }} // edges are smoothed in SmoothEdges and Effects
      camera={{ position: [14, 11, 15], fov: 30, near: 0.1, far: 120 }}
      onCreated={({ gl }) => {
        // Checking each shader for errors forces a synchronous wait on the
        // GPU; keep it for development only.
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
      }}
    >
      <color attach="background" args={[palette.void]} />
      <fogExp2 attach="fog" args={[palette.void, 0.022]} />
      <hemisphereLight args={["#8d97c9", palette.ground, 0.55]} />
      <directionalLight position={[-6, 12, 5]} intensity={1.1} color="#c3cbff" />
      <pointLight position={[0, 1.2, 0]} intensity={6} distance={9} color={palette.violet} />
      <SignAtlas>
        <City agents={agents} projects={projects} bloom={bloom} still={still} onStaged={onStaged} />
        <CameraRig isMobile={isMobile} still={still} />
      </SignAtlas>
      <CityPicker projects={projects} />
      <GrowScreen projects={projects} />
      <BatchShaders />
      {staged && <Precompile onDone={onCompiled} />}
      <BootClock agents={walking} still={still} onReady={onReady} />
      <ContextGuard onLost={onContextLost} />
      <Bench />
      <FrameRate />
      {isMobile && <PhoneLoop resting={resting} />}
      {!benching && <Governor levels={levels.length} start={start} resting={resting} onLevel={onLevel} />}
      {bloom ? (
        <Suspense fallback={null}>
          <Effects />
        </Suspense>
      ) : (
        fx.smooth && <SmoothEdges />
      )}
    </Canvas>
    </>
  );
}
