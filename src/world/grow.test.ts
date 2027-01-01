import { describe, expect, it } from "vitest";
import { facing, mixQuad, quadToMatrix3d, type Quad } from "./grow";

/** What the browser does with a point of the box. */
function apply(css: string, x: number, y: number) {
  const m = css.slice(9, -1).split(",").map(Number);
  const w = m[3] * x + m[7] * y + m[15];
  return [(m[0] * x + m[4] * y + m[12]) / w, (m[1] * x + m[5] * y + m[13]) / w];
}

const rect: Quad = [[700, 120], [1340, 120], [1340, 480], [700, 480]];
const skewed: Quad = [[312.4, 220.1], [601.7, 251.9], [588.2, 401.3], [320.6, 433.8]];

describe("growing a billboard into the page", () => {
  it.each([["a rectangle", rect], ["a skewed quad", skewed]])("lays the box's corners on %s", (_, quad) => {
    const [w, h] = [640, 296];
    const css = quadToMatrix3d(w, h, quad);
    [[0, 0], [w, 0], [w, h], [0, h]].forEach(([x, y], i) => {
      const [px, py] = apply(css, x, y);
      expect(Math.hypot(px - quad[i][0], py - quad[i][1])).toBeLessThan(0.01);
    });
  });

  it("ends exactly on the picture and knows a screen seen from behind", () => {
    expect(mixQuad(skewed, rect, 1)).toEqual(rect);
    expect(facing(skewed)).toBeGreaterThan(0);
    expect(facing([skewed[1], skewed[0], skewed[3], skewed[2]])).toBeLessThan(0);
  });
});
