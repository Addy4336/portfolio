"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, Camera, GLSL3, Mesh, RawShaderMaterial, Scene, SRGBColorSpace, Vector2, WebGLRenderTarget } from "three";
import { picture } from "./Bench";
import { FXAA } from "./fxaa";

/**
 * Tier 1's last step: the city is drawn off screen, then onto the page with its edges smoothed.
 * About 1.3 ms a frame on an Intel UHD 620, where the graphics chip's own smoothing (4x MSAA) costs 4 to 6.
 */
export function SmoothEdges() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);

  const kit = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1);
    // Treated like the screen itself, so colours are stored ready to show and every shader compiled for the screen is reused.
    target.texture.colorSpace = SRGBColorSpace;
    target.texture.internalFormat = "RGBA8";
    (target as WebGLRenderTarget & { isXRRenderTarget?: boolean }).isXRRenderTarget = true;
    const size = new Vector2();
    const texel = new Vector2(1, 1);
    const geometry = new BufferGeometry(); // one triangle that covers the screen
    geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const material = new RawShaderMaterial({
      glslVersion: GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: { uPicture: { value: target.texture }, uTexel: { value: texel } },
      vertexShader: "in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform sampler2D uPicture;
        uniform vec2 uTexel;
        in vec2 vUv;
        out vec4 colour;
        #define PICTURE(at) texture(uPicture, at).rgb
        #define LUMA(c) dot(c, vec3(0.299, 0.587, 0.114))
        ${FXAA}
        void main() { colour = vec4(smoothEdges(vUv, uTexel), 1.0); }
      `,
    });
    const page = new Scene();
    const cover = new Mesh(geometry, material);
    cover.frustumCulled = false;
    page.add(cover);
    return { target, size, texel, geometry, material, page, eye: new Camera() };
  }, []);

  const draw = useMemo(
    () => () => {
      // Exactly the canvas's own pixels: one more or less and the whole picture is resampled, which blurs it.
      const { x, y } = gl.getDrawingBufferSize(kit.size);
      if (x !== kit.target.width || y !== kit.target.height) {
        kit.target.setSize(x, y);
        kit.texel.set(1 / x, 1 / y);
      }
      gl.setRenderTarget(kit.target);
      gl.render(scene, camera);
      gl.setRenderTarget(null);
      gl.render(kit.page, kit.eye);
    },
    [gl, scene, camera, kit],
  );

  useEffect(() => {
    picture.draw = draw;
    return () => {
      picture.draw = null;
    };
  }, [draw]);
  useEffect(
    () => () => {
      kit.target.dispose();
      kit.geometry.dispose();
      kit.material.dispose();
    },
    [kit],
  );

  // a priority above 0 takes the drawing over from R3F
  useFrame(draw, 1);

  // never drawn here: it lets Precompile build the shader with the rest
  return <mesh visible={false} geometry={kit.geometry} material={kit.material} />;
}
