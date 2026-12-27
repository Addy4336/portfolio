"use client";

import { useEffect } from "react";
import type Lenis from "lenis";
import { scrollState } from "../lib/scroll-state";

let lenis: Lenis | null = null;

/**
 * Scrolls to an element or y offset, smoothly when Lenis is running.
 * `duration` (seconds) makes a slow glide, e.g. to "play" a section; `lock` ignores the wheel until it is done.
 */
export function scrollToTarget(
  target: string | number | HTMLElement,
  options: { duration?: number; easing?: (t: number) => number; lock?: boolean } = {},
) {
  if (lenis) {
    lenis.scrollTo(target, options);
    return;
  }
  if (typeof target === "number") {
    window.scrollTo({ top: target, behavior: options.duration ? "smooth" : "auto" });
    return;
  }
  const el = typeof target === "string" ? document.querySelector(target) : target;
  el?.scrollIntoView();
}

/** Ends any glide where it is, a locked one too, so something else can move the page. */
export function stopScroll() {
  lenis?.stop();
  lenis?.start();
}

/**
 * Lenis smooth scrolling, loaded after first paint and running on its own
 * animation loop. Every scroll effect on the site reads the native scroll
 * position, so the page works the same before Lenis arrives and for people
 * who prefer reduced motion (who never get it).
 */
export function SmoothScroll() {
  useEffect(() => {
    const updateFromNative = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      scrollState.progress = max > 0 ? window.scrollY / max : 0;
    };
    window.addEventListener("scroll", updateFromNative, { passive: true });
    updateFromNative();

    // Touch screens keep native scrolling (Lenis doesn't smooth touch anyway), which also
    // spares phones its download and start-up work.
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return () => window.removeEventListener("scroll", updateFromNative);
    }

    let cancelled = false;
    let cleanup = () => {};
    import("lenis").then(({ default: LenisCtor }) => {
      if (cancelled) return;
      window.removeEventListener("scroll", updateFromNative);
      const instance = new LenisCtor({ autoRaf: true, anchors: true, lerp: 0.1 });
      lenis = instance;
      const off = instance.on("scroll", (l) => {
        scrollState.progress = l.progress;
        scrollState.velocity = l.velocity;
      });
      cleanup = () => {
        off();
        instance.destroy();
        lenis = null;
      };
    });

    return () => {
      cancelled = true;
      window.removeEventListener("scroll", updateFromNative);
      cleanup();
    };
  }, []);

  return null;
}
