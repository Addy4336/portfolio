import { Vector3 } from "three";
import { fx } from "@/lib/fx";

/**
 * The visitor's own light: whatever is near the pointer, measured from the line
 * between the camera and the cursor. CityPicker writes it; the buildings and the
 * ground share these two uniforms, so it adds no draw call.
 */
export const lamp = { uLampDir: { value: new Vector3(0, -1, 0) }, uLamp: { value: 0 } };

export const LAMP = !fx.lamp ? "float lampAt(vec3 world) { return 0.0; }" : /* glsl */ `
  uniform vec3 uLampDir;
  uniform float uLamp;
  float lampAt(vec3 world) {
    vec3 v = world - cameraPosition;
    // reaches a little further in wide shots, so it stays about the same size on screen
    float reach = 0.35 + 0.045 * length(v);
    float d = length(cross(v, uLampDir)) / reach;
    return uLamp * exp(-d * d);
  }
`;
