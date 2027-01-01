"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { hoverState } from "@/lib/hover-state";
import "./TargetCursor.css";

/*
 * Adapted from React Bits' TargetCursor (see LICENSE-react-bits.md). Changed for this site: it never
 * spins or blends, and besides links and buttons it locks onto whatever the city says is under the pointer.
 */

const LINKS = 'a, button, summary, [role="button"]';
const OWN_POINTER = "input, textarea, select, video, dialog";
const HALF = 15; // half the brackets' width when free
const PADDING = 7;
const NAV_HEIGHT = 64;
const SNAP = 4.6 / 0.2; // settles on a target in about 200 ms
const CORNERS = [0, 90, 180, 270];

type Spring = { x: number; v: number };
const spring = (): Spring => ({ x: 0, v: 0 });

/** Critically damped or a touch under it; sub-stepped so it stays stable when a frame runs long. */
function step(s: Spring, goal: number, stiffness: number, damping: number, dt: number) {
  const steps = Math.max(2, Math.ceil(dt * 480));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    s.v += (stiffness * (goal - s.x) - damping * s.v) * h;
    s.x += s.v * h;
  }
}

/** Mounted with the city, so tier 0, reduced motion and touch screens keep the normal pointer. */
export default function TargetCursor() {
  const root = useRef<HTMLDivElement>(null);
  const corners = useRef<(HTMLSpanElement | null)[]>([]);
  const dot = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLElement>(null);
  const hint = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const html = document.documentElement;
    const pointer = { x: 0, y: 0, inside: false, seen: false, pressed: false };
    const [cx, cy, w, h, lock, press, presence] = Array.from({ length: 7 }, spring);
    let link: Element | null = null;
    // What the brackets follow, and where it was last frame: they are carried by the same amount,
    // so they never trail the dot or a target that scrolls.
    let anchor: { id: unknown; x: number; y: number } | null = null;
    let raf = 0;
    let last = 0;
    let idle = 0;
    let labelSize = [0, 0];
    let opacity = "";
    let labelOpacity = "";

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      if (link && !link.isConnected) link = null;
      const city = link ? null : hoverState.target && hoverState.rect;
      const rect = pointer.inside ? (link?.getBoundingClientRect() ?? city) : null;
      const goalX = rect ? rect.left + rect.width / 2 : pointer.x;
      const goalY = rect ? rect.top + rect.height / 2 : pointer.y;
      const goalW = rect ? rect.width / 2 + PADDING : HALF;
      const goalH = rect ? rect.height / 2 + PADDING : HALF;

      step(presence, pointer.inside ? 1 : 0, 260, 32, dt);
      step(lock, rect ? 1 : 0, SNAP * SNAP, 2 * SNAP, dt);
      step(press, pointer.pressed ? 1 : 0, 900, 40, dt);
      if (!pointer.seen) {
        Object.assign(cx, { x: goalX, v: 0 });
        Object.assign(cy, { x: goalY, v: 0 });
        Object.assign(w, { x: goalW, v: 0 });
        Object.assign(h, { x: goalH, v: 0 });
        pointer.seen = pointer.inside;
      }
      const id = rect ? (link ?? hoverState.target?.id) : "pointer";
      if (anchor?.id === id) {
        cx.x += goalX - anchor!.x;
        cy.x += goalY - anchor!.y;
      }
      anchor = { id, x: goalX, y: goalY };
      for (const [s, goal] of [[cx, goalX], [cy, goalY], [w, goalW], [h, goalH]] as const) {
        step(s, goal, SNAP * SNAP, 1.6 * SNAP, dt);
      }

      const squeeze = 1 - press.x * 0.14;
      const hw = Math.max(0, w.x) * squeeze;
      const hh = Math.max(0, h.x) * squeeze;
      corners.current.forEach((el, i) => {
        const x = cx.x + (i === 0 || i === 3 ? -hw : hw);
        const y = cy.x + (i < 2 ? -hh : hh);
        el!.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${CORNERS[i]}deg)`;
      });
      dot.current!.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0) translate(-50%, -50%) scale(${(1 - press.x * 0.35).toFixed(3)})`;
      const seen = Math.max(0, Math.min(1, presence.x)).toFixed(2);
      if (seen !== opacity) root.current!.style.opacity = opacity = seen;
      root.current!.toggleAttribute("data-locked", !!rect);

      if (city) {
        const { title: name, hint: what } = hoverState.target!;
        if (title.current!.textContent !== name || hint.current!.textContent !== what) {
          title.current!.textContent = name;
          hint.current!.textContent = what;
          labelSize = [label.current!.offsetWidth, label.current!.offsetHeight];
        }
      }
      // above the brackets, or just inside them when that would put it under the header
      const top = cy.x - hh - labelSize[1] - 6;
      const x = Math.max(8, Math.min(cx.x - hw, window.innerWidth - labelSize[0] - 8));
      const named = city ? Math.max(0, Math.min(1, lock.x)).toFixed(2) : "0";
      if (city) label.current!.style.transform = `translate3d(${x.toFixed(1)}px, ${Math.max(NAV_HEIGHT, top).toFixed(1)}px, 0)`;
      if (named !== labelOpacity) label.current!.style.opacity = labelOpacity = named;

      const moving =
        [cx, cy, w, h].some((s) => Math.abs(s.v) > 0.05) ||
        [lock, press, presence].some((s) => Math.abs(s.v) > 0.001) ||
        Math.abs(goalX - cx.x) + Math.abs(goalY - cy.x) + Math.abs(goalW - w.x) + Math.abs(goalH - h.x) > 0.1;
      if (moving || rect) raf = requestAnimationFrame(frame);
      else {
        last = 0;
        if (!pointer.inside) pointer.seen = false;
      }
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const setInside = (inside: boolean) => {
      pointer.inside = inside;
      html.toggleAttribute("data-target-cursor", inside);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return pointer.inside ? onLeave() : undefined; // a pen brings its own pointer
      const over = e.target instanceof Element ? e.target : null;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      const inside = !over?.closest(OWN_POINTER);
      if (inside !== pointer.inside) setInside(inside);
      link = over?.closest(LINKS) ?? null;
      wake();
    };
    const onPress = (e: PointerEvent) => {
      pointer.pressed = e.type === "pointerdown" && e.pointerType === "mouse";
      wake();
    };
    const onLeave = () => {
      setInside(false);
      pointer.pressed = false;
      link = null;
      wake();
    };
    // While the page scrolls under a still pointer, hold a link only as long as it stays there, and
    // don't jump onto others passing by; pick up the new one once scrolling stops.
    const under = () => document.elementFromPoint(pointer.x, pointer.y)?.closest(LINKS) ?? null;
    const onScroll = () => {
      if (!pointer.inside) return;
      if (link && under() !== link) link = null;
      clearTimeout(idle);
      idle = window.setTimeout(() => {
        if (pointer.inside) link = under();
        wake();
      }, 120);
      wake();
    };

    hoverState.wake = wake;
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onPress, { passive: true });
    window.addEventListener("pointerup", onPress, { passive: true });
    window.addEventListener("pointercancel", onPress, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("blur", onLeave);
    html.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(idle);
      hoverState.wake = undefined;
      html.removeAttribute("data-target-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onPress);
      window.removeEventListener("pointerup", onPress);
      window.removeEventListener("pointercancel", onPress);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("blur", onLeave);
      html.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return createPortal(
    <div ref={root} className="target-cursor" aria-hidden="true">
      {CORNERS.map((angle, i) => (
        <span
          key={angle}
          ref={(el) => {
            corners.current[i] = el;
          }}
          className="target-cursor__corner"
        />
      ))}
      <div ref={label} className="target-cursor__label">
        <b ref={title} />
        <span ref={hint} />
      </div>
      <span ref={dot} className="target-cursor__dot" />
    </div>,
    document.body,
  );
}
