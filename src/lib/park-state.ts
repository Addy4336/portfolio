/** Fired on window when a visitor asks the model of the city to build itself again. */
export const PARK_REBUILD_EVENT = "park:rebuild";

/**
 * How much of a building stands when `t` (0…1) of the city is built: the same order as the city's own boot
 * (see Buildings.tsx). The centre rises first; rooftop pieces (`delay` 2) only land on finished roofs.
 */
export function grown(t: number, delay: number): number {
  const p = Math.min(1, Math.max(0, delay >= 2 ? (t - 0.85) / 0.15 : (t - delay * 0.45) / 0.4));
  return 1 - (1 - p) ** 3;
}
