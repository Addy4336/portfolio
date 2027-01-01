"use client";

import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { Effect, EffectAttribute, type EffectComposer as Composer } from "postprocessing";
import { useEffect, useMemo, useRef } from "react";
import { fx } from "@/lib/fx";
import { picture } from "./Bench";
import { FXAA } from "./fxaa";

const edges = /* glsl */ `
  #define PICTURE(at) texture2D(inputBuffer, at).rgb
  #define LUMA(c) sqrt(dot(max(c, 0.0), vec3(0.2126, 0.7152, 0.0722)))
  ${FXAA}
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    outputColor = vec4(smoothEdges(uv, texelSize), inputColor.a);
  }
`;

/** Selective-looking glow: only the bright emissives (lime, violet, windows) pass the threshold. Then the edges are smoothed. */
export default function Effects() {
  const composer = useRef<Composer>(null);
  const smooth = useMemo(() => new Effect("SmoothEdges", edges, { attributes: EffectAttribute.CONVOLUTION }), []);
  useEffect(() => {
    picture.draw = () => composer.current!.render(1 / 60);
    return () => {
      picture.draw = null;
    };
  }, []);
  return (
    <EffectComposer ref={composer} multisampling={0}>
      <Bloom mipmapBlur luminanceThreshold={0.6} luminanceSmoothing={0.2} intensity={0.85} radius={0.65} />
      {fx.smooth ? <primitive object={smooth} /> : <></>}
    </EffectComposer>
  );
}
