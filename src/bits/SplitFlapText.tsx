"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { fx } from "@/lib/fx";

/*
 * Adapted from React Bits' SplitFlapText (see LICENSE-react-bits.md). Changed for this site: it shows
 * one word, never loops, and a new word starts from whatever letters are showing. Styles are loaded by Pipeline.
 */

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const FLIP_MS = 75;
const STAGGER_MS = 15; // six tiles settle within 300 ms
const FLIPS = 3; // two passing letters, then the right one

type Tile = { current: string; next: string; tick: number };

const tilesOf = (text: string, width: number): Tile[] =>
  [...text.toUpperCase().padEnd(width)].map((c) => ({ current: c, next: c, tick: 0 }));

/** A station board. Decorative: the same words are plain text beside it. */
export default function SplitFlapText({ text, width }: { text: string; width: number }) {
  const [tiles, setTiles] = useState(() => tilesOf(text, width));
  const shown = useRef(tiles);

  useEffect(() => {
    const target = tilesOf(text, width);
    const from = shown.current.map((t) => t.next);
    const still = !fx.board || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const plan = target.map(({ next }, i) =>
      from[i] === next
        ? [next]
        : [from[i], ...Array.from({ length: FLIPS - 1 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]), next],
    );
    if (plan.every((letters) => letters.length === 1)) return;
    const start = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      let running = false;
      const next = plan.map((letters, i): Tile => {
        const end = letters.length - 1;
        const step = still ? end : Math.max(-1, Math.min(end, Math.floor((now - start - i * STAGGER_MS) / FLIP_MS)));
        if (step < end) running = true;
        if (step >= end) return { current: letters[end], next: letters[end], tick: end };
        if (step < 0) return { current: letters[0], next: letters[0], tick: -1 };
        return { current: letters[step], next: letters[step + 1], tick: step };
      });
      if (next.some((t, i) => t.next !== shown.current[i].next || t.current !== shown.current[i].current)) {
        shown.current = next;
        setTiles(next);
      }
      if (running) raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [text, width]);

  return (
    <span className="split-flap" style={{ "--flip": `${FLIP_MS}ms` } as React.CSSProperties} aria-hidden="true">
      {tiles.map(({ current, next, tick }, i) => (
        <span key={i}>
          {current === next ? (
            current
          ) : (
            <Fragment key={tick}>
              <span className="split-flap__half split-flap__half--top">{next}</span>
              <span className="split-flap__half split-flap__half--bottom">{current}</span>
              <span className="split-flap__half split-flap__half--top split-flap__half--front">{current}</span>
              <span className="split-flap__half split-flap__half--bottom split-flap__half--back">{next}</span>
            </Fragment>
          )}
        </span>
      ))}
    </span>
  );
}
