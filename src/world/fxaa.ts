/**
 * Smooths the jagged edges of a finished picture (FXAA). Where the brightness jumps it works out which
 * way the edge runs, walks along it both ways to the next step, and slides the sample across by how near
 * that step is. The shader around it defines PICTURE(uv), a colour, and LUMA(c), its brightness to the eye.
 */
export const FXAA = /* glsl */ `
  const float STRIDE[7] = float[7](1.0, 1.5, 2.0, 2.0, 2.0, 4.0, 8.0);

  vec3 smoothEdges(vec2 uv, vec2 px) {
    vec3 here = PICTURE(uv);
    float m = LUMA(here);
    float n = LUMA(PICTURE(uv + vec2(0.0, px.y)));
    float s = LUMA(PICTURE(uv - vec2(0.0, px.y)));
    float e = LUMA(PICTURE(uv + vec2(px.x, 0.0)));
    float w = LUMA(PICTURE(uv - vec2(px.x, 0.0)));
    float high = max(m, max(max(n, s), max(e, w)));
    float range = high - min(m, min(min(n, s), min(e, w)));
    // most of the night sky and every flat wall stops here
    if (range < max(0.03, high * 0.08)) return here;

    float ne = LUMA(PICTURE(uv + px));
    float sw = LUMA(PICTURE(uv - px));
    float nw = LUMA(PICTURE(uv + vec2(-px.x, px.y)));
    float se = LUMA(PICTURE(uv + vec2(px.x, -px.y)));
    bool level = abs(n + s - 2.0 * m) * 2.0 + abs(ne + se - 2.0 * e) + abs(nw + sw - 2.0 * w)
      >= abs(e + w - 2.0 * m) * 2.0 + abs(ne + nw - 2.0 * n) + abs(se + sw - 2.0 * s);

    float ahead = level ? n : e;
    float behind = level ? s : w;
    bool back = abs(behind - m) > abs(ahead - m);
    float other = back ? behind : ahead;
    vec2 across = (level ? vec2(0.0, px.y) : vec2(px.x, 0.0)) * (back ? -1.0 : 1.0);
    vec2 along = level ? vec2(px.x, 0.0) : vec2(0.0, px.y);
    float edge = (m + other) * 0.5;
    float enough = abs(other - m) * 0.25;

    vec2 from = uv + across * 0.5;
    float a = 0.0, b = 0.0, endA = 0.0, endB = 0.0;
    bool doneA = false, doneB = false;
    for (int i = 0; i < 7; i++) {
      if (!doneA) { a += STRIDE[i]; endA = LUMA(PICTURE(from + along * a)) - edge; doneA = abs(endA) >= enough; }
      if (!doneB) { b += STRIDE[i]; endB = LUMA(PICTURE(from - along * b)) - edge; doneB = abs(endB) >= enough; }
      if (doneA && doneB) break;
    }
    bool towards = ((a < b ? endA : endB) >= 0.0) != (m >= edge);
    float slide = towards ? 0.5 - min(a, b) / (a + b) : 0.0;

    // specks and hairlines have no edge to walk along: lean them a little towards their neighbours
    float lone = clamp(abs((2.0 * (n + s + e + w) + ne + nw + se + sw) / 12.0 - m) / range, 0.0, 1.0);
    lone = lone * lone * (3.0 - 2.0 * lone);
    return PICTURE(uv + across * max(slide, lone * lone * 0.35));
  }
`;
