const LIMIT_FPS = 40;
const SECONDS = 3;

/**
 * Watches frame times and says `true` once the city has averaged under 40 fps
 * for 3 seconds while already at its lowest resolution, when the only thing
 * left to give up is bloom.
 */
export function createSafetyNet() {
  let time = 0;
  let frames = 0;
  return (delta: number, atLowest: boolean) => {
    // A gap this long is a hidden tab, not a slow frame.
    if (!atLowest || delta > 0.5) {
      time = frames = 0;
      return false;
    }
    time += delta;
    frames += 1;
    if (time < SECONDS) return false;
    const slow = frames / time < LIMIT_FPS;
    time = frames = 0;
    return slow;
  };
}
