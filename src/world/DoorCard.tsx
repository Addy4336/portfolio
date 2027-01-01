"use client";

import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { holdScroll } from "@/components/SmoothScroll";
import { whoosh } from "@/lib/ambience";
import type { CityProject } from "@/lib/districts";
import { door, shutDoor } from "./door";

/**
 * What waits behind a district's gate: the violet you fly into, then the product with a real link to it
 * (a link opens in its own tab, so no popup blocker ever stands in the way). door.ts flies the camera.
 */
export function DoorCard({ projects }: { projects: CityProject[] }) {
  const [{ slug, open }, setState] = useState({ slug: "", open: false });
  const veil = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDialogElement>(null);
  const link = useRef<HTMLAnchorElement>(null);
  const project = projects.find((p) => p.slug === slug);

  useEffect(() => {
    door.paint = (amount) => {
      const { style } = veil.current!;
      style.opacity = String(amount);
      style.visibility = amount ? "visible" : "hidden";
    };
    door.tell = () => {
      if (door.phase === "in") whoosh();
      setState({ slug: door.slug, open: door.phase === "open" });
    };
    // any input on the way in turns you round
    const turnBack = (e: Event) => (door.phase === "in" || e.type === "popstate") && shutDoor();
    const inputs = ["wheel", "touchstart", "pointerdown", "keydown", "popstate"] as const;
    for (const name of inputs) window.addEventListener(name, turnBack, { capture: true, passive: true });
    return () => {
      for (const name of inputs) window.removeEventListener(name, turnBack, { capture: true });
      Object.assign(door, { phase: "shut", t: 0, paint: () => {}, tell: () => {} });
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const el = card.current!;
    const root = document.documentElement;
    el.showModal();
    link.current?.focus({ preventScroll: true });
    holdScroll(true);
    // phones scroll without Lenis
    if (window.matchMedia("(pointer: coarse)").matches) root.style.overflow = "hidden";
    return () => {
      el.close();
      holdScroll(false);
      root.style.overflow = "";
    };
  }, [open]);

  return createPortal(
    <>
      <div ref={veil} aria-hidden className="pointer-events-none invisible fixed inset-0 z-60 bg-violet opacity-0" />
      <dialog
        ref={card}
        aria-labelledby="door-title"
        onClose={shutDoor}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-0 size-full max-h-none max-w-none place-items-center overflow-y-auto overscroll-contain bg-[color-mix(in_oklab,var(--violet)_24%,var(--void))] p-4 text-paper opacity-0 transition-[opacity,overlay,display] transition-discrete duration-200 ease-out backdrop:hidden open:grid open:opacity-100 starting:open:opacity-0"
      >
        {project?.still && (
          // picture above the words; beside them in a low, wide window
          <div className="grid w-full max-w-2xl items-center overflow-hidden rounded-3xl border border-line bg-void [@media(max-height:760px)_and_(min-width:600px)]:max-w-4xl [@media(max-height:760px)_and_(min-width:600px)]:grid-cols-[1.35fr_1fr]">
            {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image optimiser */}
            <img src={project.still.src} alt="" style={{ aspectRatio: project.still.aspect }} className="w-full" />
            <div className="p-5 sm:p-7">
              <h2 id="door-title" className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{project.title}</h2>
              <p className="mt-2 text-lg leading-snug">{project.tagline}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <a ref={link} href={project.live} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-signal px-5 text-sm font-medium text-void">
                  Open {project.title} <ArrowUpRight size={16} aria-hidden />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <button type="button" onClick={() => card.current!.close()} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-5 text-sm hover:border-paper/40">
                  <ArrowLeft size={15} aria-hidden /> Back to the city
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </>,
    document.body,
  );
}
