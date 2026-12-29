"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import type { CityProject } from "@/lib/districts";
import { fx } from "@/lib/fx";
import { pipelineState } from "@/lib/pipeline-state";
import { wakeState } from "@/lib/wake-state";
import { boot } from "../boot";
import { framing } from "../cameraKeys";
import { palette } from "../palette";
import { wideShot } from "../signs/layout";
import { ESTATE_PORTAL_LOCAL } from "./EstateLive";
import { EXCHANGE_PORTAL_LOCAL, EXCHANGE_SIGN_Y } from "./ExchangeLive";
import { HQ_TOP } from "./HQ";
import { labPortalLocal } from "./LabLive";
import { districtToWorld, type BlockId } from "./layout";
import { OFFCLOCK_CENTRE } from "./OffClock";
import { STATIONS } from "./route";

type Light = {
  at: [number, number, number];
  size: [number, number];
  color: string;
  strength: number;
  block?: BlockId;
  /** "sign": gone in whole-city shots, like the sign itself. "beacon": pulses. */
  kind?: "sign" | "beacon";
};

const WARM = "#ffb35c";

/** Where light really comes from in the city: signs, gates, lit rooms, screens, stations, the beacon. */
function cityLights(projects: CityProject[], portrait: boolean): Light[] {
  const at = (id: BlockId, local: [number, number, number]) => districtToWorld(id, local).toArray() as [number, number, number];
  const live = (id: string) => projects.some((p) => p.district === id && p.live);
  const side = portrait ? 1 : -1;
  const [px, py, pz] = OFFCLOCK_CENTRE;
  const gate = (id: BlockId, [x, y, z]: [number, number, number]): Light[] =>
    live(id) ? [{ at: at(id, [x, y + 0.26, z]), size: [1.5, 1.5], color: palette.violet, strength: 0.4, block: id }] : [];
  const name = (id: BlockId, y: number, z = 0): Light => ({ at: at(id, [0, y, z]), size: [2.8, 1.3], color: palette.signal, strength: 0.16, kind: "sign" });
  return [
    { at: [0, HQ_TOP + 0.62, 0], size: [3, 3], color: palette.signal, strength: 0.5, kind: "beacon" },
    { at: [0, 4.55, 0], size: [2.4, 1.1], color: palette.violet, strength: 0.4 },
    { at: [0, 3.45, 0], size: [3, 1.2], color: palette.violet, strength: 0.42 },
    { at: [0, 1.95, 0], size: [3.7, 1.3], color: palette.violet, strength: 0.42 },
    // the studio's lit room and its screen
    { at: at("studio", [0, 0.55, -0.9]), size: [3, 1.7], color: WARM, strength: 0.3, block: "studio" },
    { at: at("studio", [-0.15, 1.58, -0.4]), size: [2.6, 1.8], color: palette.signal, strength: 0.16, block: "studio" },
    { at: at("estate", [-0.1, 0.45, -0.5]), size: [2.7, 1.6], color: WARM, strength: 0.4, block: "estate" },
    { at: at("lab", [0, 0.3, -0.1]), size: [2.6, 0.8], color: palette.signal, strength: 0.28, block: "lab" },
    { at: at("lab", [0, 0.95, 0.4]), size: [2.4, 1.6], color: palette.paper, strength: 0.14, block: "lab" },
    // the reception window and the film on its roof
    { at: at("exchange", [0, 0.45, -0.6]), size: [2.7, 1.5], color: WARM, strength: 0.38, block: "exchange" },
    { at: at("exchange", [0.05, 1.53, 0]), size: [2.4, 1.7], color: palette.paper, strength: 0.14, block: "exchange" },
    ...gate("studio", [side, 0.04, -1.15]),
    ...gate("estate", ESTATE_PORTAL_LOCAL),
    ...gate("lab", labPortalLocal(portrait)),
    ...gate("exchange", EXCHANGE_PORTAL_LOCAL),
    name("studio", 2.25),
    name("estate", 2.25, 0.2),
    name("lab", 2.45, 0.3),
    name("exchange", EXCHANGE_SIGN_Y, 0.1),
    { at: [STATIONS.brain[0], 1.12, STATIONS.brain[1]], size: [2.4, 2.4], color: palette.violet, strength: 0.6, block: "east" },
    { at: [STATIONS.hands[0], 0.6, STATIONS.hands[1]], size: [2.2, 0.9], color: palette.signal, strength: 0.18, block: "south" },
    { at: [STATIONS.voice[0], 0.8, STATIONS.voice[1]], size: [1.6, 1.9], color: palette.signal, strength: 0.18, block: "west" },
    { at: [STATIONS.ear[0], 1.3, STATIONS.ear[1]], size: [1.2, 1.2], color: palette.signal, strength: 0.25, block: "north" },
    // the park's lamp and fairy lights
    { at: [px + 0.85, py + 0.87, pz - 0.25], size: [1.7, 1.7], color: WARM, strength: 0.55 },
    { at: [px - 0.55, py + 0.7, pz - 0.35], size: [1.7, 1.5], color: WARM, strength: 0.28 },
  ];
}

/**
 * Soft light is shaped for the eye, on the screen's own scale. With bloom the scene is drawn into a
 * linear buffer first and converted later, which would swell every glow into a disc, so there the
 * same shape is bent the other way. The probe tells which of the two is being drawn into.
 */
export const SOFT_LIGHT = /* glsl */ `
  float softLight(float a) {
    return linearToOutputTexel(vec4(0.2)).r > 0.3 ? a : pow(a, 2.2);
  }`;

/** What a light in a block that is still asleep keeps of its strength. */
const ASLEEP = 0.45;

/**
 * Glow around every light source: one set of soft, camera-facing quads added
 * on top of the scene. One draw call, and no post-processing. Tiers with real
 * bloom get less of it, so the two don't add up to a haze.
 */
export function Glow({ projects, bloom, still }: { projects: CityProject[]; bloom: boolean; still: boolean }) {
  const portrait = useThree((s) => s.size.width / s.size.height < 0.9);
  const { lights, geometry, material, strength } = useMemo(() => {
    const lights = cityLights(projects, portrait);
    const geometry = new InstancedBufferGeometry().copy(new PlaneGeometry(1, 1) as unknown as InstancedBufferGeometry);
    geometry.instanceCount = lights.length;
    const strength = new InstancedBufferAttribute(new Float32Array(lights.length), 1).setUsage(DynamicDrawUsage);
    geometry.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(lights.flatMap((l) => l.at)), 3));
    geometry.setAttribute("aSize", new InstancedBufferAttribute(new Float32Array(lights.flatMap((l) => l.size)), 2));
    geometry.setAttribute("aColor", new InstancedBufferAttribute(new Float32Array(lights.flatMap((l) => new Color(l.color).toArray())), 3));
    geometry.setAttribute("aStrength", strength);
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aAt;
        attribute vec2 aSize;
        attribute vec3 aColor;
        attribute float aStrength;
        varying vec2 vAt;
        varying vec3 vColor;
        varying float vStrength;
        void main() {
          vec4 view = viewMatrix * vec4(aAt, 1.0);
          float away = -view.z;
          // thins out with the scene's fog, and before the camera flies through it
          float fade = exp(-away * away * 0.000484) * smoothstep(0.8, 2.6, away / max(aSize.x, aSize.y));
          vColor = aColor;
          vStrength = aStrength * fade;
          vAt = position.xy * 2.0;
          // a little in front of the light, so the wall it sits on doesn't cut the glow in half
          view.xyz *= 1.0 - min(0.6 * aSize.x, away * 0.5) / away;
          view.xy += position.xy * aSize * (fade > 0.001 ? 1.0 : 0.0);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        ${SOFT_LIGHT}
        varying vec2 vAt;
        varying vec3 vColor;
        varying float vStrength;
        void main() {
          float a = max(0.0, 1.0 - dot(vAt, vAt));
          gl_FragColor = vec4(vColor, 1.0);
          #include <colorspace_fragment>
          // after the conversion, which would lift the faint outer part into a visible disc
          gl_FragColor.rgb *= softLight(vStrength * a * a * a);
        }`,
    });
    return { lights, geometry, material, strength };
  }, [projects, portrait]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(({ clock, camera }) => {
    const up = Math.max(0, (boot.value - 0.7) / 0.3) * (bloom ? 0.7 : 1);
    const wide = wideShot((camera as PerspectiveCamera).position.length(), framing.phone);
    lights.forEach((l, i) => {
      let s = l.strength * up;
      if (l.block && fx.wake) s *= ASLEEP + (1 - ASLEEP) * wakeState[l.block];
      if (l.kind === "sign") s *= 1 - wide;
      if (l.kind === "beacon" && !still) s *= 0.85 + Math.sin(clock.elapsedTime * 2.2) * 0.15;
      if (l.block === "east") s *= 0.7 + pipelineState.presence * 0.5;
      strength.setX(i, s);
    });
    strength.needsUpdate = true;
  });

  return <FxMesh name="glow" geometry={geometry} material={material} />;
}

/** A mesh that is only drawn while its effect is on. */
export function FxMesh({ name, geometry, material, order = 1 }: { name: "glow" | "fog" | "cones"; geometry: InstancedBufferGeometry; material: ShaderMaterial; order?: number }) {
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (mesh.current) mesh.current.visible = fx[name] && boot.value > 0.7;
  });
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={order} />;
}
