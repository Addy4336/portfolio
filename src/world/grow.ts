/** Corners in screen pixels: top left, top right, bottom right, bottom left. */
export type Quad = [number, number][];

/** The CSS transform that lays a w×h box (`transform-origin: 0 0`) exactly over four points: a homography, so perspective is kept. */
export function quadToMatrix3d(w: number, h: number, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: Quad): string {
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const ax = x1 - x2;
  const ay = y1 - y2;
  const bx = x3 - x2;
  const by = y3 - y2;
  const det = ax * by - bx * ay;
  const g = (sx * by - bx * sy) / det;
  const k = (ax * sy - sx * ay) / det;
  const m = [
    [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w],
    [(x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h],
    [0, 0, 1, 0],
    [x0, y0, 0, 1],
  ];
  return `matrix3d(${m.flat().join(",")})`;
}

export const mixQuad = (a: Quad, b: Quad, e: number): Quad =>
  a.map(([x, y], i) => [x + (b[i][0] - x) * e, y + (b[i][1] - y) * e]);

/** Twice the quad's area, positive when its corners run clockwise on screen: the picture faces the viewer. */
export const facing = (q: Quad) => q.reduce((sum, [x, y], i) => sum + x * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * y, 0);
