"use client";

import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type Lenis from "lenis";
import { FLIGHT_END_EVENT } from "@/lib/city-command";
import { fx } from "@/lib/fx";

gsap.registerPlugin(useGSAP, ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
// for scripts/check-scenes.mjs
if (new URLSearchParams(window.location.search).has("bench")) {
  Object.assign(window, { __triggers: () => ScrollTrigger.getAll().length });
}

/** Puts Lenis on GSAP's clock, so the page, the scenes and the triggers all move in the same frame. Returns the undo. */
export function joinClock(lenis: Lenis) {
  const tick = (time: number) => lenis.raf(time * 1000);
  lenis.time = 0; // GSAP counts from its own start: without this the first step would be a huge jump
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(tick);
  const off = lenis.on("scroll", ScrollTrigger.update);
  return () => {
    off();
    gsap.ticker.remove(tick);
  };
}

/**
 * The page's four scroll scenes. Only transform and opacity move, the text is never hidden, and on touch
 * screens each plays once on arrival instead of following the finger. Loaded late, by SmoothScroll.
 */
export default function Scenes() {
  useGSAP(
    (_, contextSafe) => {
      const touch = window.matchMedia("(pointer: coarse)").matches;
      const $ = (query: string) => gsap.utils.toArray<HTMLElement>(query); // inside the scope
      const cleanups: (() => void)[] = [];

      // About: the closing sentence's windows light up, in no particular order, once the transcript has said it.
      const panes = fx.about ? $("[data-window]") : [];
      if (panes.length) {
        gsap.to(panes, {
          opacity: 1,
          duration: 0.2,
          ease: "none",
          stagger: { each: 0.12, from: "random" },
          scrollTrigger: touch
            ? { trigger: panes[0], start: "top 80%", once: true }
            : { trigger: "#about", start: () => `top+=${pinned("#about") * 0.8} top`, end: () => `top+=${pinned("#about") * 0.98} top`, scrub: true },
        });
      }

      // Experience: the line is drawn down to a fixed height on the screen, and lights each stop as it gets there.
      if (fx.route) {
        const [line] = $("[data-route]");
        const trigger = line.parentElement!; // the line itself starts with no height to measure
        const stops = $("[data-stop]");
        if (touch) {
          gsap
            .timeline({ scrollTrigger: { trigger, start: "top 70%", once: true } })
            .fromTo(line, { scaleY: 0 }, { scaleY: 1, duration: 1.2, ease: "power1.inOut" })
            .to(stops, { opacity: 1, duration: 0.2, stagger: 1 / stops.length }, 0.1);
        } else {
          gsap.fromTo(line, { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger, start: "top 65%", end: "bottom 65%", scrub: true } });
          for (const stop of stops) {
            gsap.to(stop, { opacity: 1, duration: 0.2, scrollTrigger: { trigger: stop, start: "center 65%", toggleActions: "play none none reverse" } });
          }
        }
      }

      // Work: each case file waits slightly apart, and closes up once when the camera lands on its district.
      const cards = fx.card
        ? $("[data-card]")
            .map((card) => ({ card, section: card.closest("section")! }))
            // one that is already on screen stays as it is
            .filter(({ section }) => section.getBoundingClientRect().top > window.innerHeight)
            .map(({ card, section }) => {
              const part = (name: string) => card.querySelector(`[data-part="${name}"]`);
              gsap.set(part("tab"), { y: -22 });
              gsap.set(part("file"), { y: 16 });
              gsap.set(part("actions"), { y: 14 });
              const assemble = gsap
                .timeline({ paused: true, defaults: { y: 0, duration: 0.4, ease: "power3.out", clearProps: "transform" } })
                .to(part("file"), {})
                .to(part("tab"), {}, 0.06)
                .to(part("actions"), {}, 0.14);
              return { section, assemble };
            })
        : [];
      if (cards.length) {
        const land = contextSafe!(() => {
          const mid = window.innerHeight / 2;
          for (const { section, assemble } of cards) {
            const { top, bottom } = section.getBoundingClientRect();
            if (top <= mid && bottom > mid) assemble.play();
          }
        });
        const onFlightEnd = (e: Event) => (e as CustomEvent<boolean>).detail && land();
        // for someone who scrolls on without stopping; long enough for a flight to have landed or passed over
        const settle = gsap.delayedCall(0.6, land).pause();
        for (const { section } of cards) ScrollTrigger.create({ trigger: section, start: "top top", onEnter: () => settle.restart(true) });
        window.addEventListener(FLIGHT_END_EVENT, onFlightEnd);
        ScrollTrigger.addEventListener("scrollEnd", land);
        cleanups.push(() => {
          window.removeEventListener(FLIGHT_END_EVENT, onFlightEnd);
          ScrollTrigger.removeEventListener("scrollEnd", land);
        });
      }

      // Contact: the city around the words goes quiet as the page ends.
      if (fx.quiet) {
        gsap.to("[data-quiet]", {
          opacity: 1,
          duration: 1.2,
          ease: "none",
          scrollTrigger: touch
            ? { trigger: "#contact", start: "top 40%", once: true }
            : { trigger: "#contact", start: "top 50%", end: "bottom bottom", scrub: true },
        });
      }

      // Opening "More" on a card moves everything below it.
      const resized = new ResizeObserver(() => ScrollTrigger.refresh(true));
      resized.observe(document.body);
      cleanups.push(() => resized.disconnect());
      return () => cleanups.forEach((undo) => undo());
    },
    { scope: "main" },
  );
  return null;
}

/** How far the page scrolls while a tall section holds its panel still. */
const pinned = (selector: string) => {
  const el = document.querySelector<HTMLElement>(selector);
  return el ? Math.max(0, el.offsetHeight - window.innerHeight) : 0;
};
