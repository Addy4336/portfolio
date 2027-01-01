import { BLOCKS, STATION_BLOCKS, type BlockId } from "../world/city/layout";

export const BLOCK_IDS = Object.keys(BLOCKS) as BlockId[];

/** 0 (asleep) … 1 (awake) per city block, read every frame. HQ starts awake, so the hero is never a dead city. */
export const wakeState = Object.fromEntries(BLOCK_IDS.map((id) => [id, id === "hq" ? 1 : 0])) as Record<BlockId, number>;

const awake = new Set<BlockId>(["hq"]);
const WAKE_SECONDS = 1.2;

/** The blocks a page section shows, by its `data-cam` name. */
export function blocksOf(section: string): BlockId[] {
  if (section === "pipeline") return STATION_BLOCKS;
  if (section === "contact" || section.endsWith("-park")) return BLOCK_IDS; // both look at the whole city
  const district = section.replace(/^(district|work)-/, "") as BlockId;
  return district in BLOCKS ? [district] : [];
}

/** A section is on screen: its blocks wake up, and stay awake. */
export function reach(section: string) {
  for (const id of blocksOf(section)) awake.add(id);
}

/** For reduced motion: a city that is simply awake. */
export function wakeAll() {
  for (const id of BLOCK_IDS) {
    awake.add(id);
    wakeState[id] = 1;
  }
}

export function tickWake(delta: number) {
  for (const id of awake) wakeState[id] = Math.min(1, wakeState[id] + delta / WAKE_SECONDS);
}
