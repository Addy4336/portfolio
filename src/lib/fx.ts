/**
 * The city's looks, each of which can be switched off by name to see or
 * measure what it does: `?fx=halo,fog` turns those two off, `?fx=all` turns
 * everything off. With `?bench` the live switches are at `window.__cityFx`
 * (`vignette`, `arrival`, `lamp`, `cursor`, `board`, `star`, `smooth` and the four
 * scroll scenes `about`, `card`, `route` and `quiet` are read once, so they need a reload).
 */
export const FX = ["windows", "halo", "glow", "fog", "cones", "vignette", "wake", "arrival", "flight", "ride", "lamp", "cursor", "board", "star", "about", "card", "route", "quiet", "smooth", "door", "grow"] as const;
export type Fx = Record<(typeof FX)[number], boolean>;

export function parseFx(search: string): Fx {
  const off = new URLSearchParams(search).get("fx")?.split(",") ?? [];
  return Object.fromEntries(FX.map((name) => [name, !off.includes("all") && !off.includes(name)])) as Fx;
}

/** Read every frame. */
export const fx: Fx = parseFx(typeof window === "undefined" ? "" : window.location.search);
