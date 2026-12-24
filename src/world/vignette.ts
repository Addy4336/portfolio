import { ShaderChunk } from "three";
import { fx } from "@/lib/fx";

/**
 * Darkens the edges of the picture inside the fog that every city material
 * already runs, so it costs a few instructions and no extra layer. Signs and
 * glows have no fog, so they keep their full brightness. Runs once, before any
 * shader is compiled.
 */
if (fx.vignette && !ShaderChunk.fog_vertex.includes("vScreen")) {
  ShaderChunk.fog_pars_vertex = ShaderChunk.fog_pars_vertex.replace("#ifdef USE_FOG", "#ifdef USE_FOG\n  varying vec3 vScreen;");
  ShaderChunk.fog_vertex = ShaderChunk.fog_vertex.replace("#ifdef USE_FOG", "#ifdef USE_FOG\n  vScreen = gl_Position.xyw;");
  ShaderChunk.fog_pars_fragment = ShaderChunk.fog_pars_fragment.replace("#ifdef USE_FOG", "#ifdef USE_FOG\n  varying vec3 vScreen;");
  ShaderChunk.fog_fragment = ShaderChunk.fog_fragment.replace(
    /#endif\s*$/,
    "  vec2 toEdge = vScreen.xy / vScreen.z;\n  gl_FragColor.rgb *= 1.0 - 0.55 * smoothstep(0.55, 1.75, dot(toEdge, toEdge));\n#endif",
  );
}
