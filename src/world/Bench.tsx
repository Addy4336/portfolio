"use client";

import { useThree } from "@react-three/fiber";
import type { EffectComposer } from "postprocessing";
import { createRef, useEffect } from "react";
import type { PerspectiveCamera } from "three";
import { fx, type Fx } from "@/lib/fx";
import { frameStats, type FrameStats } from "@/lib/frame-stats";
import { flightState } from "./flight";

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
    __cityFx?: Fx;
    /** Where the camera is now, for checking flights. */
    __cityCamera?: () => { position: number[]; quaternion: number[]; fov: number; time: number; flying: boolean };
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
  const { gl, scene, camera, clock } = useThree();

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("bench")) return;
    const pixel = new Uint8Array(4);
    window.__cityBench = (frames = 120, { effects = false } = {}) => {
      const ctx = gl.getContext();
      const composer = composerRef.current;
      if (effects && !composer) throw new Error("This tier has no effects to measure. Try ?tier=2&bench.");
      const draw = effects ? () => composer!.render(1 / 60) : () => gl.render(scene, camera);
      // The composer turns autoClear off for good and its React wrapper turns it on around each
      // frame. Without it, leftover depth hides most of the scene and the bench reads too cheap.
      const { autoClear } = gl;
      const { autoReset } = gl.info;
      gl.autoClear = true;
      let ms = 0;
      let drawCalls = 0;
      let triangles = 0;
      try {
        draw(); // warm up
        ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel);
        const start = performance.now();
        for (let i = 0; i < frames; i++) {
          draw();
          ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel);
        }
        ms = (performance.now() - start) / frames;
        // One more frame, counted whole: by default three resets its counters on every pass.
        gl.info.autoReset = false;
        gl.info.reset();
        draw();
        drawCalls = gl.info.render.calls;
        triangles = gl.info.render.triangles;
      } finally {
        gl.autoClear = autoClear;
        gl.info.autoReset = autoReset;
      }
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
        drawCalls,
        triangles,
        parts,
      };
    };
    window.__cityFx = fx;
    window.__cityCamera = () => ({
      position: camera.position.toArray(),
      quaternion: camera.quaternion.toArray(),
      fov: (camera as PerspectiveCamera).fov,
      time: clock.elapsedTime,
      flying: flightState.active,
    });
    window.__cityFps = (seconds = 3) =>
      new Promise((resolve, reject) => {
        if (document.hidden) return reject(new Error("The tab is hidden, so the browser isn't drawing real frames."));
        const gaps: number[] = [];
        let first = 0;
        let last = 0;
        let raf = 0;
        // Hidden tabs get no frames, so the frame loop can't notice this itself.
        const onHide = () => {
          cancelAnimationFrame(raf);
          reject(new Error("The tab was hidden while measuring."));
        };
        document.addEventListener("visibilitychange", onHide, { once: true });
        const step = (now: number) => {
          if (last) gaps.push(now - last);
          else first = now;
          last = now;
          if (!gaps.length || now - first < seconds * 1000) {
            raf = requestAnimationFrame(step);
            return;
          }
          document.removeEventListener("visibilitychange", onHide);
          resolve(frameStats(gaps));
        };
        raf = requestAnimationFrame(step);
      });
    return () => {
      delete window.__cityBench;
      delete window.__cityFps;
      delete window.__cityFx;
      delete window.__cityCamera;
    };
  }, [gl, scene, camera, clock]);

  return null;
}
