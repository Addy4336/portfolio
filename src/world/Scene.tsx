"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { lazy, startTransition, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { QUALITY, type Tier } from "@/lib/tier";
import { fx } from "@/lib/fx";
import { createSafetyNet } from "@/lib/safety-net";
import { wakeAll } from "@/lib/wake-state";
import "./vignette";
import TargetCursor from "../bits/TargetCursor";
import { Bench } from "./Bench";
import { boot, BOOT_SECONDS, FALL_SECONDS, CITY_READY_EVENT, tellPage, type CityReadyDetail } from "./boot";
import { CameraRig } from "./CameraRig";
import { CityPicker } from "./CityPicker";
import { Agents } from "./city/Agents";
import { Air } from "./city/Air";
import { Arrival } from "./city/Arrival";
import { Buildings } from "./city/Buildings";
import { Character } from "./city/Character";
import { Districts } from "./city/Districts";
import { Flare } from "./city/Flare";
import { Glow } from "./city/Glow";
import { OffClock } from "./city/OffClock";
import { site } from "@content/site";
import type { CityProject } from "@/lib/districts";
import { Ground } from "./city/Ground";
import { HQ, hqBuildings } from "./city/HQ";
import { generateBuildings } from "./city/layout";
import { Packet } from "./city/Packet";
import { RadioTower } from "./city/RadioTower";
import { Stations } from "./city/Stations";
import { palette } from "./palette";
import { Precompile } from "./Precompile";
import { SignAtlas } from "./signs/SignAtlas";
import { BatchShaders } from "./StaticBatch";

// Post-processing is only downloaded on tiers that use it.
const Effects = lazy(() => import("./Effects"));

type SceneProps = {
  tier: Exclude<Tier, 0>;
  isMobile: boolean;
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

/** Gives up bloom when the lowest resolution isn't enough (see safety-net.ts). */
function SafetyNet({ atLowest, onTrip }: { atLowest: boolean; onTrip: () => void }) {
  const net = useMemo(() => createSafetyNet(), []);
  useFrame((_, delta) => {
    if (net(delta, atLowest && boot.value >= 1)) onTrip();
  });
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
          <group name="offclock"><OffClock items={site.offClock} /></group>
          <group name="tower"><RadioTower /></group>
          <group name="flare"><Flare /><Arrival /></group>
          <group name="looks"><Glow projects={projects} bloom={bloom} still={still} /><Air /></group>
        </>
      )}
    </group>
  );
}

const LAST_STAGE = 3;

export default function Scene({ tier, isMobile, projects, onReady, onContextLost }: SceneProps) {
  const quality = QUALITY[tier];
  // The tier is fixed for the session; PerformanceMonitor nudges DPR within its range.
  const [dpr, setDpr] = useState(quality.dpr[1]);
  // Nothing renders until the whole city is mounted and every shader has
  // compiled in the background.
  const [staged, setStaged] = useState(false);
  const onStaged = useCallback(() => setStaged(true), []);
  const [bloom, setBloom] = useState(quality.bloom);
  // Only reached with a forced ?tier=: otherwise reduced motion gets the still picture.
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [compiled, setCompiled] = useState(false);
  const onCompiled = useCallback(() => setCompiled(true), []);
  const agents = isMobile ? Math.round(quality.agents * 0.6) : quality.agents;

  return (
    <>
    {fx.cursor && !still && !isMobile && <TargetCursor />}
    <Canvas
      flat
      dpr={dpr}
      frameloop={compiled ? "always" : "never"}
      gl={{ antialias: quality.antialias, powerPreference: "high-performance" }}
      camera={{ position: [14, 11, 15], fov: 30, near: 0.1, far: 120 }}
      onCreated={({ gl }) => {
        // Checking each shader for errors forces a synchronous wait on the
        // GPU; keep it for development only.
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
      }}
    >
      <color attach="background" args={[palette.void]} />
      <fogExp2 attach="fog" args={[palette.void, 0.022]} />
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(quality.dpr[0], d - 0.25))}
        onIncline={() => setDpr((d) => Math.min(quality.dpr[1], d + 0.25))}
      />
      <hemisphereLight args={["#8d97c9", palette.ground, 0.55]} />
      <directionalLight position={[-6, 12, 5]} intensity={1.1} color="#c3cbff" />
      <pointLight position={[0, 1.2, 0]} intensity={6} distance={9} color={palette.violet} />
      <SignAtlas>
        <City agents={agents} projects={projects} bloom={bloom} still={still} onStaged={onStaged} />
        <CameraRig isMobile={isMobile} still={still} />
      </SignAtlas>
      <CityPicker projects={projects} />
      <BatchShaders />
      {staged && <Precompile onDone={onCompiled} />}
      <BootClock agents={agents} still={still} onReady={onReady} />
      <ContextGuard onLost={onContextLost} />
      <Bench />
      {bloom && <SafetyNet atLowest={dpr <= quality.dpr[0]} onTrip={() => setBloom(false)} />}
      {bloom && (
        <Suspense fallback={null}>
          <Effects />
        </Suspense>
      )}
    </Canvas>
    </>
  );
}
