import { duck } from "./ambience";

/** The radio tower's voice, shared by the page and the 3D tower. Plain and mutable: read every frame. */
export const towerState = { speaking: false, level: 0 };

let audio: { ctx: AudioContext; analyser: AnalyserNode } | null = null;
let stopCurrent: (() => void) | null = null;

/** Call straight from a press: iPhones only allow sound that starts inside one. */
export function unlockAudio() {
  if (!audio) {
    try {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.connect(ctx.destination);
      audio = { ctx, analyser };
    } catch {
      return; // playClip says so; the command itself must still run
    }
  }
  audio.ctx.resume().catch(() => {}); // playClip checks that it worked
}

/** Loudness of one buffer of samples (−1..1) as 0..1. Speech sits around 0.1 RMS, so it's scaled up to use the range. */
export function loudness(samples: Float32Array) {
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.min(1, Math.sqrt(sum / samples.length) * 4);
}

/** Up fast, down slowly, the same at any frame rate. */
export const easeLevel = (from: number, to: number, seconds: number) =>
  from + (to - from) * (1 - Math.exp(-seconds * (to > from ? 25 : 7)));

const quiet = () => {
  Object.assign(towerState, { speaking: false, level: 0 });
  duck(false);
};

/** Plays one recording. Resolves when it ends or `signal` stops it; rejects if it can't be played. */
export async function playClip(src: string, signal: AbortSignal, onStart?: () => void): Promise<void> {
  if (stopCurrent) {
    stopCurrent(); // one voice at a time: the earlier clip resolves
    quiet(); // nobody speaks while this one loads
  }
  const own = new AbortController();
  const stop = () => own.abort();
  stopCurrent = stop;
  signal.addEventListener("abort", stop);
  if (signal.aborted) stop();
  let raf = 0;
  try {
    if (own.signal.aborted) return;
    if (!audio) throw new Error("Sound needs a press first: call unlockAudio()");
    const { ctx, analyser } = audio;
    const res = await fetch(src, { signal: own.signal });
    if (!res.ok) throw new Error(`${src}: ${res.status}`);
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
    // resume() can stay pending for good when the browser says no
    if (ctx.state !== "running") await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 1000))]);
    if (own.signal.aborted) return;
    if (ctx.state !== "running") throw new Error("The browser didn't allow sound");

    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let last = performance.now();
    const listen = (now: number) => {
      analyser.getFloatTimeDomainData(samples);
      towerState.level = easeLevel(towerState.level, loudness(samples), Math.max(0, now - last) / 1000);
      last = now;
      raf = requestAnimationFrame(listen);
    };
    await new Promise<void>((resolve) => {
      node.onended = () => resolve();
      own.signal.addEventListener("abort", () => {
        node.stop();
        resolve();
      });
      towerState.speaking = true;
      duck(true);
      node.start();
      onStart?.();
      raf = requestAnimationFrame(listen);
    });
    node.disconnect();
  } catch (error) {
    if (!own.signal.aborted) throw error;
  } finally {
    if (raf) cancelAnimationFrame(raf);
    signal.removeEventListener("abort", stop);
    // a newer clip may have taken over already
    if (stopCurrent === stop) {
      stopCurrent = null;
      quiet();
    }
  }
}
