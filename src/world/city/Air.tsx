"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { AdditiveBlending, BackSide, Color, CylinderGeometry, InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry, ShaderMaterial } from "three";
import { boot } from "../boot";
import { palette } from "../palette";
import { EXCHANGE_SIGN_Y } from "./ExchangeLive";
import { FxMesh, SOFT_LIGHT } from "./Glow";
import { districtToWorld, PARK } from "./layout";

/** Distances from the city's centre, away from the camera: behind HQ, between the rows, in front of it. */
const LAYERS = [5.2, 1.9, -2];

/**
 * Night haze between the rows of blocks: three soft cards standing across the
 * camera's view, so each row sits a little further back than the one before it.
 */
function Haze() {
  const { geometry, material } = useMemo(() => {
    const geometry = new InstancedBufferGeometry().copy(new PlaneGeometry(1, 1) as unknown as InstancedBufferGeometry);
    geometry.instanceCount = LAYERS.length;
    geometry.setAttribute("aBack", new InstancedBufferAttribute(new Float32Array(LAYERS), 1));
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uColor: { value: new Color("#39409a") }, uUp: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float aBack;
        varying vec2 vAt;
        varying float vFade;
        void main() {
          vec2 away = -normalize(cameraPosition.xz);
          vec2 across = vec2(-away.y, away.x);
          vec3 world = vec3(0.0, uv.y * 3.4, 0.0);
          world.xz = away * aBack + across * position.x * 19.0;
          vec4 view = viewMatrix * vec4(world, 1.0);
          vAt = vec2(position.x * 2.0, uv.y);
          // only a distant camera sees the haze as a layer
          vFade = smoothstep(4.0, 12.0, length(cameraPosition.xz) + aBack);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        ${SOFT_LIGHT}
        uniform vec3 uColor;
        uniform float uUp;
        varying vec2 vAt;
        varying float vFade;
        void main() {
          // no edge anywhere: it fades to the sides, upwards, and into the street
          float a = smoothstep(0.0, 0.3, vAt.y) * (1.0 - smoothstep(0.3, 1.0, vAt.y)) * (1.0 - smoothstep(0.35, 1.0, abs(vAt.x)));
          gl_FragColor = vec4(uColor, softLight(a * 0.3 * vFade * uUp));
          #include <colorspace_fragment>
        }`,
    });
    return { geometry, material };
  }, []);
  useFrame(() => {
    material.uniforms.uUp.value = Math.max(0, (boot.value - 0.7) / 0.3);
  });
  return <FxMesh name="fog" geometry={geometry} material={material} order={0} />;
}

/** Light falling from the district signs, and from the park's lamp: [x, y, z, height, radius]. */
const CONES = (() => {
  const under = (id: "studio" | "estate" | "lab" | "exchange", y: number, z: number, h: number) =>
    [...districtToWorld(id, [0, y, z]).toArray(), h, 1.05];
  const { x: px, y: py, z: pz } = PARK;
  return [
    under("studio", 2.05, 0, 2),
    under("estate", 2.05, 0.2, 2),
    under("lab", 2.25, 0.3, 2.2),
    under("exchange", EXCHANGE_SIGN_Y - 0.2, 0.1, 2),
    [px + PARK.lamp[0], py + PARK.lamp[1], pz + PARK.lamp[2], PARK.lamp[1], 0.6],
  ];
})();

function Cones() {
  const { geometry, material } = useMemo(() => {
    const geometry = new InstancedBufferGeometry().copy(
      new CylinderGeometry(0.18, 1, 1, 24, 1, true).translate(0, -0.5, 0) as unknown as InstancedBufferGeometry,
    );
    geometry.instanceCount = CONES.length;
    geometry.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(CONES.flatMap((c) => c.slice(0, 3))), 3));
    geometry.setAttribute("aShape", new InstancedBufferAttribute(new Float32Array(CONES.flatMap((c) => c.slice(3))), 2));
    const colours = CONES.flatMap((_, i) => new Color(i === CONES.length - 1 ? "#ffb35c" : palette.signal).toArray());
    geometry.setAttribute("aColor", new InstancedBufferAttribute(new Float32Array(colours), 3));
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: BackSide, // the far half only, so the light falls behind a billboard instead of over its picture
      uniforms: { uUp: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec3 aAt;
        attribute vec2 aShape;
        attribute vec3 aColor;
        varying float vDown;
        varying vec3 vN;
        varying vec3 vToEye;
        varying vec3 vColor;
        void main() {
          vec3 world = aAt + position * vec3(aShape.y, aShape.x, aShape.y);
          vDown = -position.y;
          vN = normal;
          vToEye = cameraPosition - world;
          vColor = aColor;
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${SOFT_LIGHT}
        uniform float uUp;
        varying float vDown;
        varying vec3 vN;
        varying vec3 vToEye;
        varying vec3 vColor;
        void main() {
          // strongest under the sign, gone at the ground, and soft at the sides
          float side = abs(dot(normalize(vN.xz), normalize(vToEye.xz)));
          float a = pow(max(0.0, 1.0 - vDown), 1.6) * smoothstep(0.0, 0.06, vDown) * side * side;
          gl_FragColor = vec4(vColor, 1.0);
          #include <colorspace_fragment>
          gl_FragColor.rgb *= softLight(a * 0.2 * uUp);
        }`,
    });
    return { geometry, material };
  }, []);
  useFrame(() => {
    material.uniforms.uUp.value = Math.max(0, (boot.value - 0.7) / 0.3);
  });
  return <FxMesh name="cones" geometry={geometry} material={material} />;
}

export function Air() {
  return (
    <>
      <Haze />
      <Cones />
    </>
  );
}
