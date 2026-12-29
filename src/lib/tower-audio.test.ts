import { expect, it, vi } from "vitest";
import { muffleHz } from "./ambience";
import { easeLevel, loudness, playClip, towerState, unlockAudio } from "./tower-audio";

it("measures silence as 0, and never goes over 1", () => {
  expect(loudness(new Float32Array(64))).toBe(0);
  expect(loudness(new Float32Array(64).fill(0.1))).toBeCloseTo(0.4);
  expect(loudness(new Float32Array(64).fill(1))).toBe(1);
});

it("rises faster than it falls, at any frame rate", () => {
  expect(easeLevel(0, 1, 0.05)).toBeGreaterThan(1 - easeLevel(1, 0, 0.05));
  expect(easeLevel(easeLevel(0, 1, 0.01), 1, 0.01)).toBeCloseTo(easeLevel(0, 1, 0.02));
  expect(easeLevel(0.5, 0.5, 1)).toBe(0.5);
});

it("muffles from open to a closed door, and survives odd input", () => {
  expect(muffleHz(0)).toBeCloseTo(18000);
  expect(muffleHz(1)).toBeCloseTo(320);
  expect(muffleHz(0.5)).toBeLessThan(muffleHz(0.4));
  expect(muffleHz(7)).toBe(muffleHz(1));
});

it("won't play before a press, and leaves nothing speaking", async () => {
  await expect(playClip("/x.mp3", new AbortController().signal)).rejects.toThrow("press");
  await expect(playClip("/x.mp3", AbortSignal.abort())).resolves.toBeUndefined();
  expect(towerState).toEqual({ speaking: false, level: 0 });
});

it("speaks while a clip plays, goes quiet while the next one loads, and again at the end", async () => {
  const nodes: { onended?: () => void; stop: () => void; start: () => void; connect: () => void; disconnect: () => void }[] = [];
  const node = () => ({ stop: vi.fn(), start: vi.fn(), connect: vi.fn(), disconnect: vi.fn() });
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("AudioContext", class {
    state = "running";
    resume = async () => {};
    createAnalyser = node;
    decodeAudioData = async () => ({});
    createBufferSource = () => (nodes.push(node()), nodes.at(-1));
  });
  let load = () => {};
  vi.stubGlobal("fetch", async (src: string) => {
    if (src === "/slow.mp3") await new Promise<void>((r) => (load = r));
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(0) };
  });
  unlockAudio();
  const never = new AbortController().signal;
  const first = playClip("/a.mp3", never);
  await vi.waitFor(() => expect(towerState.speaking).toBe(true));

  let started = false;
  const second = playClip("/slow.mp3", never, () => (started = true));
  expect(nodes[0].stop).toHaveBeenCalled();
  expect(towerState).toEqual({ speaking: false, level: 0 });
  await first;
  expect(started).toBe(false);
  load();
  await vi.waitFor(() => expect(started && towerState.speaking).toBe(true));
  nodes[1].onended!();
  await second;
  expect(towerState).toEqual({ speaking: false, level: 0 });
  vi.unstubAllGlobals();
});
