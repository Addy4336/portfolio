"use client";

import type Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { scrollState } from "../lib/scroll-state";
import { CITY_TIER_EVENT } from "../world/boot";

type ScenesModule = typeof import("./Scenes");

let lenis: Lenis | null = null;
let scenes: ScenesModule | null = null;
/** Stops whatever is running Lenis: its own loop at first, GSAP's ticker once that is here. */
let stopClock = () => {};

function startClock() {
  stopClock();
  stopClock = () => {};
  if (!lenis) return;
  if (scenes) {
    stopClock = scenes.joinClock(lenis);
    return;
  }
  let frame = requestAnimationFrame(function loop(time) {
    lenis?.raf(time);
    frame = requestAnimationFrame(loop);
  });
  stopClock = () => cancelAnimationFrame(frame);
}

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

/** Keeps the page where it is while something covers it. */
export const holdScroll = (on: boolean) => (on ? lenis?.stop() : lenis?.start());

/**
 * Lenis smooth scrolling and the GSAP scenes, both loaded after first paint
 * and sharing one clock. Every scroll effect on the site reads the native
 * scroll position, so the page works the same before they arrive, if they
 * never do, and for people who prefer reduced motion (who never get them).
 */
export function SmoothScroll() {
  const home = usePathname() === "/";
  const [Scenes, setScenes] = useState<ScenesModule["default"]>();

  // GSAP waits for the device tier: a page showing the still image (tier 0) never downloads it.
  useEffect(() => {
    if (!home || Scenes || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    const load = () => {
      const { tier } = document.documentElement.dataset;
      if (!tier || tier === "0") return;
      window.removeEventListener(CITY_TIER_EVENT, load);
      import("./Scenes")
        .then((m) => {
          if (cancelled) return;
          scenes = m;
          startClock();
          setScenes(() => m.default);
        })
        .catch(() => {}); // Lenis keeps its own loop
    };
    window.addEventListener(CITY_TIER_EVENT, load);
    load();
    return () => {
      cancelled = true;
      window.removeEventListener(CITY_TIER_EVENT, load);
    };
  }, [home, Scenes]);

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
      const instance = new LenisCtor({ autoRaf: false, anchors: true, lerp: 0.1 });
      lenis = instance;
      startClock();
      const off = instance.on("scroll", (l) => {
        scrollState.progress = l.progress;
        scrollState.velocity = l.velocity;
      });
      cleanup = () => {
        off();
        stopClock();
        stopClock = () => {};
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

  return home && Scenes ? <Scenes /> : null;
}
