export type FrameStats = { fps: number; p95Ms: number; worstMs: number; frames: number };

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Summarises real frame gaps in ms. Average fps is frames over total time, not a mean of rates. */
export function frameStats(gaps: number[]): FrameStats {
  if (!gaps.length) throw new Error("No frames were drawn. Is the tab visible?");
  const sorted = [...gaps].sort((a, b) => a - b);
  return {
    fps: round1((1000 * gaps.length) / gaps.reduce((a, b) => a + b, 0)),
    p95Ms: round1(sorted[Math.ceil(sorted.length * 0.95) - 1]),
    worstMs: round1(sorted[sorted.length - 1]),
    frames: gaps.length,
  };
}
