import { fx } from "@/lib/fx";
import type { Level } from "@/lib/governor";

/** The share of the agents that walk. Read every frame (Agents.tsx). */
export const crowd = { share: 1 };

const LOOKS = ["glow", "cones", "fog", "halo"] as const;
const wanted = { ...fx };

/** Applies what a level says about the crowd and the looks. Tiers with bloom keep the looks: there, giving up effects means bloom. */
export function applyLevel({ agents, effects }: Level, hasBloom: boolean) {
  crowd.share = agents;
  for (const look of LOOKS) fx[look] = wanted[look] && (effects || hasBloom);
}

const KEY = "city-level-";

/** The level the last visit settled on, so a slow device starts there instead of stuttering first. */
export function rememberedLevel(tier: number, count: number): number | null {
  try {
    const saved = Number(localStorage.getItem(KEY + tier) ?? NaN);
    return Number.isInteger(saved) && saved >= 0 && saved < count ? saved : null;
  } catch {
    return null; // storage can be blocked
  }
}

export function rememberLevel(tier: number, level: number) {
  try {
    localStorage.setItem(KEY + tier, String(level));
  } catch {
    // the next visit measures again
  }
}
