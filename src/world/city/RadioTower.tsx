"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, BoxGeometry, BufferAttribute, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { easeLevel, towerState } from "@/lib/tower-audio";
import { boot } from "../boot";
import { palette } from "../palette";
import { useUnderglowMaterial } from "./Ground";
import { ISLAND_HALF, TOWER } from "./layout";

const LEGS_TOP = 4.9;
const TIP = TOWER.top - TOWER.base;
const WARM = new Color("#f0d9a0");
const LIVE = new Color(palette.signal);

type P = [number, number, number];

/** Rock, hut, footbridge and lattice, merged into one mesh with its colours in the vertices. */
function towerGeometry() {
  const parts: BoxGeometry[] = [];
  const paint = (g: BoxGeometry, colour: string, bright: number) => {
    const rgb = new Color(colour).multiplyScalar(bright).toArray();
    const n = g.attributes.position.count;
    g.setAttribute("color", new BufferAttribute(new Float32Array(n * 3).map((_, i) => rgb[i % 3]), 3));
    parts.push(g);
  };
  const box = ([w, h, d]: P, [x, y, z]: P, colour: string, bright = 1) => paint(new BoxGeometry(w, h, d).translate(x, y, z), colour, bright);
  // The city's light comes from the other side, so the steel is painted brighter than it should look.
  const beam = (a: P, b: P, thick: number, bright = 2.6) => {
    const [from, to] = [new Vector3(...a), new Vector3(...b)];
    const along = to.clone().sub(from);
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.clone().normalize());
    const at = from.lerp(to, 0.5);
    paint(new BoxGeometry(thick, along.length(), thick).applyQuaternion(turn).translate(at.x, at.y, at.z), "#9aa5d6", bright);
  };

  const w = TOWER.half * 2;
  box([w, 0.4, w], [0, -0.2, 0], "#1a2136");
  box([w * 0.74, 0.5, w * 0.8], [0.1, -0.65, -0.05], "#12182a");
  box([w * 0.42, 0.5, w * 0.46], [-0.1, -1.15, 0.1], "#0d1220");
  // footbridge to the island
  const gap = -ISLAND_HALF - TOWER.z - TOWER.half;
  beam([0, -0.03, TOWER.half], [0, -TOWER.base, TOWER.half + gap], 0.07, 0.6);
  // the studio at its foot, with somebody in
  box([0.66, 0.4, 0.5], [-0.86, 0.2, -0.7], palette.buildingLight);
  box([0.74, 0.05, 0.58], [-0.86, 0.42, -0.7], "#9aa5d6");
  box([0.34, 0.14, 0.02], [-0.92, 0.24, -0.96], "#f0d9a0", 8);

  const half = (y: number) => 0.13 + 0.62 * (1 - y / LEGS_TOP) ** 1.35;
  const levels = [0, 0.95, 1.8, 2.55, 3.2, 3.8, 4.35, LEGS_TOP];
  const corner = (y: number, i: number): P => {
    const [sx, sz] = [[1, 1], [1, -1], [-1, -1], [-1, 1]][i % 4];
    return [sx * half(y), y, sz * half(y)];
  };
  for (let l = 1; l < levels.length; l++) {
    const [lo, hi] = [levels[l - 1], levels[l]];
    for (let i = 0; i < 4; i++) {
      beam(corner(lo, i), corner(hi, i), 0.07);
      beam(corner(hi, i), corner(hi, i + 1), 0.035);
      beam(corner(lo, i), corner(hi, i + 1), 0.025, 1.9);
      beam(corner(lo, i + 1), corner(hi, i), 0.025, 1.9);
    }
  }
  box([0.62, 0.05, 0.62], [0, LEGS_TOP, 0], "#9aa5d6", 2.6);
  beam([0, LEGS_TOP, 0], [0, TIP - 0.08, 0], 0.06);
  for (const y of [LEGS_TOP + 0.4, LEGS_TOP + 0.75]) box([0.5 - (y - LEGS_TOP) * 0.3, 0.04, 0.04], [0, y, 0], "#9aa5d6", 2.6);
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}

const RINGS = 3;

/**
 * The city's radio tower, the subject of Contact. A slow warm light at rest;
 * while a recording plays the light turns lime and rings leave it as loud as the voice.
 */
export function RadioTower() {
  const root = useRef<Group>(null);
  const light = useRef<Mesh>(null);
  const rings = useRef<InstancedMesh>(null);
  const underglow = useUnderglowMaterial();
  const level = useRef(0);
  const geometry = useMemo(() => towerGeometry(), []);
  const mats = useMemo(
    () => ({
      steel: new MeshLambertMaterial({ vertexColors: true }),
      light: new MeshBasicMaterial({ color: WARM, toneMapped: false }),
      rings: new MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false }),
    }),
    [],
  );
  const tmp = useMemo(() => ({ m: new Matrix4(), at: new Vector3(), scale: new Vector3(), colour: new Color() }), []);

  useFrame(({ clock, camera }, delta) => {
    root.current?.scale.setScalar(Math.max(0.001, Math.min(1, (boot.value - 0.6) / 0.4)));
    const t = clock.elapsedTime;
    const loud = (level.current = easeLevel(level.current, towerState.level, delta));
    const live = towerState.speaking ? 1 : Math.min(1, loud * 4);
    mats.light.color.copy(WARM).multiplyScalar(0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.3)) ** 2).lerp(LIVE, live);
    light.current?.scale.setScalar(1 + loud * 0.9);
    const r = rings.current;
    if (!r) return;
    r.visible = loud > 0.01;
    if (!r.visible) return;
    for (let i = 0; i < RINGS; i++) {
      const out = (t * 0.55 + i / RINGS) % 1;
      // facing the camera, so they read as waves from every side
      r.setMatrixAt(i, tmp.m.compose(tmp.at.set(0, TIP, 0), camera.quaternion, tmp.scale.setScalar(0.2 + out * 1.9)));
      r.setColorAt(i, tmp.colour.copy(LIVE).multiplyScalar(Math.min(1, loud * 1.6) * (1 - out) ** 1.4));
    }
    r.instanceMatrix.needsUpdate = true;
    if (r.instanceColor) r.instanceColor.needsUpdate = true;
  });

  return (
    <group ref={root} position={[TOWER.x, TOWER.base, TOWER.z]}>
      <mesh geometry={geometry} material={mats.steel} />
      <mesh rotation-x={-Math.PI / 2} position-y={-1.7} material={underglow}>
        <planeGeometry args={[6, 6]} />
      </mesh>
      <mesh ref={light} position-y={TIP} material={mats.light}>
        <sphereGeometry args={[0.11, 14, 10]} />
      </mesh>
      <instancedMesh ref={rings} args={[undefined, mats.rings, RINGS]} frustumCulled={false}>
        <torusGeometry args={[1, 0.022, 6, 56]} />
      </instancedMesh>
    </group>
  );
}
