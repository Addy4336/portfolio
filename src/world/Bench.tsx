"use client";

import { useThree } from "@react-three/fiber";
import type { EffectComposer } from "postprocessing";
import { createRef, useEffect } from "react";
import { frameStats, type FrameStats } from "@/lib/frame-stats";

/** Filled by Effects.tsx on tiers that have post-processing. */
export const composerRef = createRef<EffectComposer>();

declare global {
  interface Window {
    __cityBench?: (frames?: number, options?: { effects?: boolean }) => {
      msPerFrame: number;
      fpsEquivalent: number;
      drawCalls: number;
      triangles: number;
      parts: Record<string, number>;
    };
    __cityFps?: (seconds?: number) => Promise<FrameStats>;
  }
}

/**
 * With `?bench` in the URL, exposes `window.__cityBench()`, which renders N
 * frames back to back and waits for the GPU after each one (a 1-pixel
 * readPixels forces completion). That measures real frame cost even when the
 * tab is hidden and requestAnimationFrame is throttled.
 *
 * That is the scene alone. `__cityBench(120, { effects: true })` renders
 * through the EffectComposer, as tiers 2 and 3 really do, and
 * `__cityFps(5)` times what the visitor actually sees, page included.
 */
export function Bench() {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("bench")) return;
    const pixel = new Uint8Array(4);
    window.__cityBench = (frames = 120, { effects = false } = {}) => {
      const ctx = gl.getContext();
      const composer = composerRef.current;
      if (effects && !composer) throw new Error("This tier has no effects to measure. Try ?tier=2&bench.");
      const draw = effects ? () => composer!.render(1 / 60) : () => gl.render(scene, camera);
      draw(); // warm up
      ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel);
      const start = performance.now();
      for (let i = 0; i < frames; i++) {
        draw();
        ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel);
      }
      const ms = (performance.now() - start) / frames;
      // One more frame, counted whole: by default three resets its counters on every pass.
      gl.info.autoReset = false;
      gl.info.reset();
      draw();
      gl.info.autoReset = true;
      // Visible meshes per named part ≈ draw calls per part.
      const parts: Record<string, number> = {};
      scene.traverseVisible((o) => {
        if (!(o as { isMesh?: boolean }).isMesh) return;
        let p = o.parent;
        while (p && !p.name) p = p.parent;
        const key = p?.name || "other";
        parts[key] = (parts[key] ?? 0) + 1;
      });
      return {
        msPerFrame: Math.round(ms * 100) / 100,
        fpsEquivalent: Math.round(1000 / ms),
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        parts,
      };
    };
    window.__cityFps = (seconds = 3) =>
      new Promise((resolve, reject) => {
        if (document.hidden) return reject(new Error("The tab is hidden, so the browser isn't drawing real frames."));
        const gaps: number[] = [];
        let first = 0;
        let last = 0;
        const step = (now: number) => {
          if (last) gaps.push(now - last);
          else first = now;
          last = now;
          if (now - first < seconds * 1000) return requestAnimationFrame(step);
          resolve(frameStats(gaps));
        };
        requestAnimationFrame(step);
      });
    return () => {
      delete window.__cityBench;
      delete window.__cityFps;
    };
  }, [gl, scene, camera]);

  return null;
}
