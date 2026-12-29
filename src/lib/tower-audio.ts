/** The radio tower's voice, shared by the page and the 3D tower. Plain and mutable: read every frame. */
export const towerState = { speaking: false, level: 0 };

/** Call straight from a press: iPhones only allow sound that starts inside one. */
export function unlockAudio() {}

/** Plays one recording. Resolves when it ends or `signal` stops it; rejects if it can't be played. */
export async function playClip(src: string, signal: AbortSignal): Promise<void> {
  throw new Error(`not built yet: ${src} ${signal.aborted}`);
}
