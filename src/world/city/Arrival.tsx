"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, Color, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import { boot } from "../boot";
import { palette } from "../palette";
import { SOFT_LIGHT } from "./Glow";

const FROM = 8;
const LENGTH = 6;

/**
 * The arrival: a lime signal falls out of the night onto HQ, and the city
 * boots outward from where it lands. Contact's flare, in reverse. The timing
 * is in boot.ts.
 */
export function Arrival() {
  const mesh = useRef<Mesh>(null);
  const geometry = useMemo(() => new PlaneGeometry(0.9, LENGTH).translate(0, LENGTH / 2, 0), []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uColor: { value: new Color(palette.signal) }, uFade: { value: 1 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            // stands upright and turns to the camera
            vec3 foot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            vec2 toEye = normalize(cameraPosition.xz - foot.xz);
            vec3 world = foot + vec3(toEye.y * position.x, position.y, -toEye.x * position.x);
            gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${SOFT_LIGHT}
          uniform vec3 uColor;
          uniform float uFade;
          varying vec2 vUv;
          void main() {
            float x = abs(vUv.x - 0.5) * 2.0;
            // a thin tail that widens into a bright head at the bottom
            float tail = pow(max(0.0, 1.0 - vUv.y), 2.2) * (1.0 - smoothstep(0.0, 0.16, x));
            vec2 h = vec2(x * 0.45, vUv.y * ${LENGTH.toFixed(1)} - 0.45);
            float head = pow(max(0.0, 1.0 - dot(h, h) / 0.2), 3.0) * 1.6;
            gl_FragColor = vec4(uColor, 1.0);
            #include <colorspace_fragment>
            gl_FragColor.rgb *= softLight((tail + head) * uFade);
          }`,
      }),
    [],
  );
  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const { fall } = boot;
    m.visible = fall > 0 && fall < 1;
    m.position.y = FROM * (1 - fall * fall) - 0.45;
    material.uniforms.uFade.value = Math.min(1, fall * 4);
  });
  return (
    <mesh ref={mesh} geometry={geometry} material={material} visible={false} frustumCulled={false} renderOrder={3} />
  );
}
