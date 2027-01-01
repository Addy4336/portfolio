"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Object3D } from "three";
import { chirp } from "@/lib/ambience";
import { DISTRICT_NAMES, type CityProject } from "@/lib/districts";
import { grown, PARK_REBUILD_EVENT } from "@/lib/park-state";
import { boot } from "../boot";
import { phoneView } from "../cameraKeys";
import { palette } from "../palette";
import { SignBoard, type Board } from "../signs/SignAtlas";
import { StaticBatch } from "../StaticBatch";
import { Character } from "./Character";
import { useUnderglowMaterial } from "./Ground";
import { blockCentre, districtRotation, ISLAND_HALF, PARK, STREETS, type Building } from "./layout";
import { Sign } from "./Sign";

/** A tenth of the real city, in the same directions, so the two line up from the camera's side. */
const SCALE = 0.1;
const SINK_SECONDS = 0.3;
const BUILD_SECONDS = 2.4;

type Piece = Pick<Building, "x" | "y" | "z" | "w" | "d" | "h" | "delay"> & { turn?: number; project?: true };

/** The four project districts as plain blocks, in city units: what you would recognise from a helicopter. */
const PROJECT_PIECES: Piece[] = (
  [
    ["studio", [[0, 0, 1.9, 1.3, 1.1], [1.15, -0.3, 1.5, 0.1, 0.75]]],
    ["estate", [[0, 0.2, 2.1, 1.2, 0.5], [0.55, 0.3, 1.2, 0.9, 0.45]]],
    ["lab", [[0, 0.3, 1.7, 1.2, 0.7], [0.75, 0.3, 0.9, 0.9, 0.9]]],
    ["exchange", [[0, 0.1, 2, 1.2, 0.9], [0.95, 0, 1.3, 0.1, 0.8]]],
  ] as const
).flatMap(([id, parts]) => {
  const [x, z] = blockCentre(id);
  const turn = districtRotation(id);
  const delay = Math.hypot(x, z) / Math.hypot(5, 5);
  // [base height, distance back from the district's front, width, depth, height]
  return parts.map(([y, back, w, d, h], i) => ({
    x: x + Math.sin(turn) * back,
    y,
    z: z + Math.cos(turn) * back,
    w,
    d,
    h,
    turn,
    delay: i ? 2 : delay,
    project: true as const,
  }));
});

/** The city's own building plan in white card. One draw call; clicking it builds it again. */
function Model({ buildings }: { buildings: Building[] }) {
  const mesh = useRef<InstancedMesh>(null);
  const pieces = useMemo<Piece[]>(() => [...buildings, ...PROJECT_PIECES], [buildings]);
  const box = useMemo(() => new BoxGeometry().translate(0, 0.5, 0), []);
  const card = useMemo(() => new MeshLambertMaterial({ color: "#ffffff", emissive: "#2b2118" }), []);
  const dummy = useMemo(() => new Object3D(), []);
  /** `again`: a rebuild was asked for. `from`: when it started. `drawn`: how much of it stands now. */
  const build = useRef({ again: false, from: -1, drawn: -1 });

  useLayoutEffect(() => {
    const white = new Color("#dfe1ee");
    const violet = new Color(palette.violet).lerp(white, 0.15);
    pieces.forEach((p, i) => mesh.current!.setColorAt(i, p.project ? violet : white));
    mesh.current!.instanceColor!.needsUpdate = true;
    build.current.drawn = -1;
  }, [pieces]);

  useEffect(() => {
    const onRebuild = () => {
      build.current.again = true;
      chirp();
    };
    window.addEventListener(PARK_REBUILD_EVENT, onRebuild);
    return () => window.removeEventListener(PARK_REBUILD_EVENT, onRebuild);
  }, []);

  useFrame(({ clock }) => {
    const b = build.current;
    if (b.again) [b.again, b.from] = [false, clock.elapsedTime];
    const since = clock.elapsedTime - b.from;
    const t = b.from < 0 ? boot.value : since < SINK_SECONDS ? 1 - since / SINK_SECONDS : Math.min(1, (since - SINK_SECONDS) / BUILD_SECONDS);
    if (t === b.drawn || !mesh.current) return;
    b.drawn = t;
    pieces.forEach((p, i) => {
      dummy.position.set(p.x, p.y ?? 0, p.z);
      dummy.rotation.y = p.turn ?? 0;
      dummy.scale.set(p.w, Math.max(0.001, p.h * grown(t, p.delay)), p.d);
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh key={pieces.length} ref={mesh} args={[box, card, pieces.length]} frustumCulled={false} />;
}

const STATS = [512, 300] as const;

/** A board beside the model with what the last frame really cost, measured once a second while it can be read. */
function FrameCost({ position }: { position: [number, number, number] }) {
  const board = useRef<Board>(null);
  const seen = useRef({ calls: 0, triangles: 0, fps: 0, frames: 0, since: 0, counting: false });

  const draw = useCallback((ctx: CanvasRenderingContext2D) => {
    const [W, H] = STATS;
    const { calls, triangles, fps } = seen.current;
    ctx.fillStyle = "rgba(7, 8, 12, 0.93)";
    ctx.strokeStyle = palette.signal;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(4, 4, W - 8, H - 8, 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.signal;
    ctx.font = '500 25px "Geist Mono", ui-monospace, monospace';
    ctx.fillText("THIS FRAME, MEASURED", 34, 46);
    const rows: [string, string][] = [
      [calls ? String(calls) : "…", "draw calls"],
      [triangles ? `${Math.round(triangles / 1000)}k` : "…", "triangles"],
      [fps ? String(fps) : "…", "frames a second"],
    ];
    rows.forEach(([value, label], i) => {
      const y = 108 + i * 64;
      ctx.fillStyle = palette.paper;
      ctx.font = "600 44px Unbounded, system-ui, sans-serif";
      ctx.fillText(value, 34, y);
      ctx.fillStyle = "rgba(237, 234, 226, 0.78)";
      ctx.font = "500 28px Geist, system-ui, sans-serif";
      ctx.fillText(label, 196, y + 2);
    });
  }, []);

  useFrame(({ gl, clock }) => {
    const s = seen.current;
    const b = board.current;
    const { info } = gl;
    if (s.counting) {
      // everything drawn since the reset below is one whole frame, every pass included
      s.calls = info.render.calls;
      s.triangles = info.render.triangles;
      info.autoReset = true;
      s.counting = false;
      if (b) b.dirty = true;
    }
    s.frames++;
    const t = clock.elapsedTime;
    if (!b?.shown) [s.frames, s.since] = [0, t];
    if (t - s.since < 1) return;
    s.fps = Math.round(s.frames / (t - s.since));
    [s.frames, s.since] = [0, t];
    // three counts each pass on its own unless it is told not to
    info.autoReset = false;
    info.reset();
    s.counting = true;
  });

  return <SignBoard handle={board} size={STATS} width={0.86} letters={28} position={position} draw={draw} />;
}

/** Where the model's table stands on the island, and its height. */
export const MODEL_LOCAL: [number, number, number] = [-0.4, 0.5, 0];
const TABLE = ISLAND_HALF * 2 * SCALE + 0.1;
/** Turns a board on the table towards the park's camera, which looks along the line from here to HQ. */
const VIEW = Math.atan2(PARK.x + MODEL_LOCAL[0], PARK.z + MODEL_LOCAL[2]);

/** Where the packet travels (see route.ts): the ring around HQ and a spur to each station. [x, z, width, depth] */
const ROUTE: [number, number, number, number][] = [
  [0, -2, 4, 0.14], [0, 2, 4, 0.14], [-2, 0, 0.14, 4], [2, 0, 0.14, 4],
  [0, -4.7, 0.14, 5.4], [0, 3, 0.14, 2], [3, 0, 2, 0.14], [-3, 0, 2, 0.14],
];

/**
 * This city's own place: a small park island to the west, joined by a footbridge, where a scale model of the city
 * stands on a table in front of the real thing. A tree with fairy lights, a lamp, and Adi on a bench behind it.
 */
export function Park({ project, buildings }: { project?: CityProject; buildings: Building[] }) {
  const small = useThree((s) => phoneView() || s.size.height <= 500); // a phone, upright or sideways
  const root = useRef<Group>(null);
  const fairy = useRef<InstancedMesh>(null);
  const spot = useMemo(() => new Matrix4(), []);
  const mats = useMemo(
    () => ({
      slab: new MeshLambertMaterial({ color: "#0a0d16" }),
      lawn: new MeshLambertMaterial({ color: "#0f2a24" }),
      trunk: new MeshLambertMaterial({ color: "#3a2e44" }),
      leaves: new MeshLambertMaterial({ color: "#1c4d42" }),
      wood: new MeshLambertMaterial({ color: "#4a3f5c" }),
      walnut: new MeshLambertMaterial({ color: "#5b4532" }),
      stone: new MeshLambertMaterial({ color: "#39435f" }),
      leavesLit: new MeshLambertMaterial({ color: "#2b6a56" }),
      metal: new MeshLambertMaterial({ color: "#2b3247" }),
      board: new MeshLambertMaterial({ color: "#1b2136" }),
      street: new MeshLambertMaterial({ color: "#2f3858" }),
      warm: new MeshBasicMaterial({ color: "#f0d9a0", toneMapped: false }),
      lime: new MeshBasicMaterial({ color: palette.signal, toneMapped: false }),
      fairy: new MeshBasicMaterial({ color: "#ffdf9e", toneMapped: false }),
      violet: new MeshBasicMaterial({ color: palette.violet, toneMapped: false }),
    }),
    [],
  );
  const underglow = useUnderglowMaterial();

  // a string of lights wound twice around the tree
  const lights = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const u = i / 21;
        const a = u * Math.PI * 4;
        const r = 0.35 * Math.sin(Math.PI * (0.24 + 0.68 * u)) + 0.05;
        return [Math.cos(a) * r, 0.58 + u * 0.56, Math.sin(a) * r] as [number, number, number];
      }),
    [],
  );

  useFrame(({ clock }) => {
    if (root.current) root.current.scale.setScalar(Math.max(0.001, Math.min(1, (boot.value - 0.6) / 0.4)));
    const f = fairy.current;
    if (!f) return;
    lights.forEach(([x, y, z], i) => {
      const s = Math.sin(clock.elapsedTime * 2 + i * 2.3) > -0.3 ? 1 : 0.0001;
      f.setMatrixAt(i, spot.makeScale(s, s, s).setPosition(x, y, z));
    });
    f.instanceMatrix.needsUpdate = true;
  });

  const { halfW: HALF_W, halfD: HALF_D } = PARK;
  // Footbridge from the main island's west edge to this island's east edge.
  const bridgeFrom = -ISLAND_HALF;
  const bridgeTo = PARK.x + HALF_W;
  const bridgeLen = bridgeFrom - bridgeTo;
  const [mx, my, mz] = MODEL_LOCAL;

  return (
    <group>
      <mesh
        position={[(bridgeFrom + bridgeTo) / 2, PARK.y / 2, PARK.z]}
        rotation-z={Math.atan2(PARK.y, bridgeLen)}
        material={mats.lime}
      >
        <boxGeometry args={[Math.hypot(bridgeLen, PARK.y), 0.02, 0.06]} />
      </mesh>
      <group ref={root} position={[PARK.x, PARK.y, PARK.z]}>
        <StaticBatch>
        <mesh position-y={-0.25} material={mats.slab}>
          <boxGeometry args={[HALF_W * 2, 0.5, HALF_D * 2]} />
        </mesh>
        <mesh position-y={0.005} material={mats.lawn}>
          <boxGeometry args={[HALF_W * 2 - 0.08, 0.02, HALF_D * 2 - 0.08]} />
        </mesh>
        {/* violet rim, so it reads as a different place from the lime city */}
        {[
          [0, HALF_D, HALF_W * 2, 0.03],
          [0, -HALF_D, HALF_W * 2, 0.03],
          [HALF_W, 0, 0.03, HALF_D * 2],
          [-HALF_W, 0, 0.03, HALF_D * 2],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, 0.012, z]} material={mats.violet}>
            <boxGeometry args={[w, 0.024, d]} />
          </mesh>
        ))}
        <mesh rotation-x={-Math.PI / 2} position-y={-1.4} material={underglow}>
          <planeGeometry args={[7, 7]} />
        </mesh>

        {/* the table, and the model's streets and transit line on it */}
        <mesh position={[mx, my - 0.03, mz]} material={mats.walnut}>
          <boxGeometry args={[TABLE, 0.05, TABLE]} />
        </mesh>
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`${sx}${sz}`} position={[mx + sx * (TABLE / 2 - 0.08), (my - 0.05) / 2, mz + sz * (TABLE / 2 - 0.08)]} material={mats.metal}>
              <boxGeometry args={[0.05, my - 0.05, 0.05]} />
            </mesh>
          )),
        )}
        <group position={MODEL_LOCAL} scale={SCALE}>
          <mesh material={mats.board}>
            <boxGeometry args={[ISLAND_HALF * 2, 0.16, ISLAND_HALF * 2]} />
          </mesh>
          {STREETS.flatMap((s) => [
            <mesh key={`x${s}`} position={[s, 0.085, 0]} material={mats.street}>
              <boxGeometry args={[0.62, 0.02, ISLAND_HALF * 2 - 0.4]} />
            </mesh>,
            <mesh key={`z${s}`} position={[0, 0.087, s]} material={mats.street}>
              <boxGeometry args={[ISLAND_HALF * 2 - 0.4, 0.02, 0.62]} />
            </mesh>,
          ])}
          {ROUTE.map(([x, z, w, d]) => (
            <mesh key={`${x},${z}`} position={[x, 0.12, z]} material={mats.lime}>
              <boxGeometry args={[w, 0.06, d]} />
            </mesh>
          ))}
          <group position-y={0.08}>
            <Model buildings={buildings} />
          </group>
        </group>

        {/* tree with fairy lights */}
        <group position={[1.05, 0, -1.0]}>
          <mesh position-y={0.28} material={mats.trunk}>
            <cylinderGeometry args={[0.035, 0.055, 0.56, 8]} />
          </mesh>
          {(
            [
              [0, 0.72, 0, 0.3],
              [-0.17, 0.66, -0.12, 0.2],
              [0.12, 0.7, 0.18, 0.21],
              [-0.03, 0.95, 0.02, 0.23],
            ] as const
          ).map(([x, y, z, r], i) => (
            <mesh key={i} position={[x, y, z]} material={i === 3 ? mats.leavesLit : mats.leaves}>
              <icosahedronGeometry args={[r, 2]} />
            </mesh>
          ))}
          <instancedMesh ref={fairy} args={[undefined, mats.fairy, lights.length]} frustumCulled={false}>
            <sphereGeometry args={[0.017, 6, 4]} />
          </instancedMesh>
        </group>

        {/* stepping stones from the footbridge to the table */}
        {[1.5, 1.22, 0.94, 0.66].map((x, i) => (
          <mesh key={x} position={[x, 0.02, i % 2 ? 0.05 : -0.05]} rotation-y={i * 0.5} material={mats.stone}>
            <cylinderGeometry args={[0.1, 0.1, 0.02, 7]} />
          </mesh>
        ))}

        {/* lamp post, leaning its light over the table */}
        <group position={[PARK.lamp[0], 0, PARK.lamp[2]]}>
          <mesh position-y={PARK.lamp[1] / 2} material={mats.metal}>
            <cylinderGeometry args={[0.015, 0.02, PARK.lamp[1], 6]} />
          </mesh>
          <mesh position-y={PARK.lamp[1]} material={mats.warm}>
            <sphereGeometry args={[0.05, 10, 8]} />
          </mesh>
        </group>

        {/* bench, with Adi off duty */}
        <group position={[0.95, 0, 0.85]} rotation-y={-2.1}>
          <mesh position-y={0.2} material={mats.wood}>
            <boxGeometry args={[0.72, 0.035, 0.22]} />
          </mesh>
          <mesh position={[0, 0.34, -0.1]} rotation-x={-0.15} material={mats.wood}>
            <boxGeometry args={[0.72, 0.18, 0.03]} />
          </mesh>
          {[-0.32, 0.32].map((x) => (
            <mesh key={x} position={[x, 0.1, 0]} material={mats.metal}>
              <boxGeometry args={[0.03, 0.2, 0.2]} />
            </mesh>
          ))}
          <Character position={[0.12, 0.09, 0.02]} facing={0} sitting interactive={false} />
        </group>

        {/* a plaque on the front of the table, facing the camera, so nothing hides the skyline */}
        {project && (
          <Sign
            kind="name"
            lines={[DISTRICT_NAMES.park, project.title]}
            width={0.72}
            billboard={false}
            rotationY={VIEW}
            position={[mx - TABLE / 2 - 0.09, my - 0.17, mz - 0.2]}
            accent={project.accent}
          />
        )}
        {/* too small to read on a phone */}
        {!small && (
          <>
            <mesh position={[mx - 0.34, 0.34, mz + 1.3]} material={mats.metal}>
              <boxGeometry args={[0.03, 0.68, 0.03]} />
            </mesh>
            <FrameCost position={[mx - 0.34, 0.92, mz + 1.3]} />
          </>
        )}
        </StaticBatch>
      </group>
    </group>
  );
}
