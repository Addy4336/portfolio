/** How much of the city is drawn. `agents` is the share of them that walk; without `effects` the glow and haze are off. */
export type Level = { dpr: number; agents: number; effects: boolean };

/** What the city gives up when it can't keep up, in order: sharpness, then half the agents, then effects. */
export function levelsFor([low, high]: readonly [number, number]): Level[] {
  const levels: Level[] = [];
  for (let dpr = high; dpr > low; dpr -= 0.25) levels.push({ dpr, agents: 1, effects: true });
  return [
    ...levels,
    { dpr: low, agents: 1, effects: true },
    { dpr: low, agents: 0.5, effects: true },
    { dpr: low, agents: 0.5, effects: false },
  ];
}

const SLOW_FPS = 40;
const GOOD_FPS = 55;
const LOOK_SECONDS = 2;
const CALM_SECONDS = 20;

/**
 * Watches frame times and says which level to draw at. Slow for 2 seconds: one level down. Smooth for 20: one
 * level up, unless that level was already too slow this visit. If two steps down change nothing, the drawing
 * isn't the cause (a battery saver holds browsers at 30 fps), so it puts them back and settles for that rate.
 */
export function createGovernor(count: number, start = 0) {
  let level = Math.min(Math.max(0, start), count - 1);
  let slow = SLOW_FPS;
  let time = 0;
  let frames = 0;
  let calm = 0;
  let drops: { level: number; fps: number }[] = [];
  const tooMuch = new Set<number>();

  return (delta: number): number => {
    // A gap this long is a hidden tab, not a slow frame.
    if (delta > 0.5) {
      time = frames = 0;
      return level;
    }
    time += delta;
    frames += 1;
    if (time < LOOK_SECONDS) return level;
    const fps = frames / time;
    time = frames = 0;

    if (fps >= slow) {
      drops = [];
      calm = fps >= GOOD_FPS ? calm + LOOK_SECONDS : 0;
      if (calm >= CALM_SECONDS && level > 0 && !tooMuch.has(level - 1)) {
        level -= 1;
        calm = 0;
      }
      return level;
    }

    calm = 0;
    const before = drops.at(-2);
    if (before && fps < before.fps * 1.1) {
      for (const drop of drops) tooMuch.delete(drop.level);
      level = drops[0].level;
      slow = fps * 0.8;
      drops = [];
    } else if (level < count - 1) {
      drops.push({ level, fps });
      tooMuch.add(level);
      level += 1;
    }
    return level;
  };
}
