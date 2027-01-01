"use client";

import { useEffect, useRef, useState } from "react";
import { scrollToTarget } from "@/components/SmoothScroll";
import type SplitFlapText from "@/bits/SplitFlapText";
import "@/bits/SplitFlapText.css";
import { PIPELINE_STAGES, pipelineState } from "@/lib/pipeline-state";

export type Stage = {
  id: string;
  station: string;
  title: string;
  body: string;
  stack: readonly string[];
  log: string;
};

type Props = { stages: readonly Stage[] };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Scroll fraction of the pinned range → trip progress (0…4).
const toProgress = (s: number) => clamp(s * 4.3 - 0.15, 0, PIPELINE_STAGES);
const fromProgress = (p: number) => (p + 0.15) / 4.3;

/**
 * "How I build": one example request rides the city's transit loop through
 * the four stations as you scroll. The station board and the request log follow
 * the same progress the 3D packet reads.
 */
export function Pipeline({ stages }: Props) {
  const track = useRef<HTMLElement>(null);
  const [active, setActive] = useState(-1);
  // The flipping board is a finishing touch, so it stays out of the first load.
  const [Board, setBoard] = useState<typeof SplitFlapText>(() => PlainBoard);
  const width = Math.max(...stages.map((s) => s.title.length));

  useEffect(() => {
    import("@/bits/SplitFlapText").then((m) => setBoard(() => m.default)).catch(() => {}); // the plain letters stay
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const range = rect.height - window.innerHeight;
      const s = range > window.innerHeight ? -rect.top / range : -1; // a low window lists the stops (low: below), so there is no trip to ride
      pipelineState.progress = toProgress(s);
      pipelineState.presence = clamp(Math.min((s + 0.1) / 0.1, (1.12 - s) / 0.1));
      const next = s < -0.02 ? -1 : Math.min(PIPELINE_STAGES - 1, Math.floor(pipelineState.progress));
      setActive((prev) => (prev === next ? prev : next));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
      pipelineState.presence = 0;
    };
  }, []);

  /** Scroll to the point in the pinned range where stage `i` begins (or to the end). */
  const offsetFor = (fraction: number) => {
    const el = track.current!;
    const top = el.getBoundingClientRect().top + window.scrollY;
    return top + (el.offsetHeight - window.innerHeight) * clamp(fraction);
  };
  const goTo = (i: number) => scrollToTarget(offsetFor(fromProgress(i + 0.02)));
  const play = () => {
    const start = offsetFor(0);
    if (window.scrollY < start - 4 || active >= PIPELINE_STAGES - 1) {
      // Jump to the start of the trip first, then ride it.
      window.scrollTo({ top: start });
    }
    requestAnimationFrame(() => scrollToTarget(offsetFor(1), { duration: 9, easing: (t) => t, lock: true }));
  };

  const current = stages[Math.max(0, active)];

  return (
    <section
      ref={track}
      id="pipeline"
      data-cam="pipeline"
      data-cam-hold="0.85"
      aria-labelledby="pipeline-title"
      className="relative min-h-[330svh] low:min-h-0"
    >
      <div className="sticky top-0 flex min-h-svh items-end px-4 pb-8 pt-24 sm:px-8 md:pb-24 beside:items-center beside:pb-0 [@media(max-height:820px)]:md:pt-18 low:static low:min-h-0 low:py-12">
        <div className="mx-auto w-full max-w-7xl">
          <div className="mx-auto max-w-2xl beside:mx-0 beside:w-[min(31rem,44vw)] beside:max-w-none">
            <h2 id="pipeline-title" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Every request takes the same trip.
            </h2>
            <p className="mt-4 hidden max-w-md leading-relaxed text-paper-dim md:block [@media(max-height:820px)]:md:hidden">
              A voice agent is a relay: audio comes in, gets understood, gets thought about,
              sometimes does something in the world, and goes back out as speech. Scroll to
              ride one request around the city.
            </p>

            <div className="mt-5 border border-line bg-void/90">
              <div className="flex items-end justify-between gap-4 px-4 pt-4 low:hidden">
                <Board text={current.title} width={width} />
                <p className="whitespace-nowrap text-sm text-paper-dim">{current.station} station</p>
              </div>

              {/* the line and its four stops */}
              <ol className="mt-3 grid grid-cols-4 px-1 low:hidden">
                {stages.map((stage, i) => (
                  <li key={stage.id} className="relative">
                    {i > 0 && (
                      <span aria-hidden className={`absolute right-1/2 top-3 h-0.5 w-full ${i <= active ? "bg-signal" : "bg-paper/20"}`} />
                    )}
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-current={i === active ? "step" : undefined}
                      className={`group relative flex min-h-11 w-full flex-col items-center gap-1.5 pb-2 pt-1.5 text-sm transition-colors hover:text-paper ${
                        i === active ? "text-paper" : "text-paper-dim"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`size-3.5 rounded-full border-2 transition-colors ${
                          i === active ? "border-signal bg-signal" : i < active ? "border-signal bg-void" : "border-paper/40 bg-void group-hover:border-paper"
                        }`}
                      />
                      <span>{i + 1} {stage.title}</span>
                    </button>
                  </li>
                ))}
              </ol>

              {/* All four explanations share one cell, so the board keeps its height as they change. */}
              <div className="grid px-4 pb-4 pt-2 low:gap-5 low:pt-4">
                {stages.map((stage, i) => (
                  <div key={stage.id} className={`[grid-area:1/1] low:visible low:[grid-area:auto] ${stage === current ? "" : "invisible"}`}>
                    <p className="hidden font-medium low:block">{i + 1} {stage.title}</p>
                    <p className="text-[15px] leading-relaxed text-paper">{stage.body}</p>
                    <p className="mt-2 text-sm text-paper-dim">
                      <span className="sr-only">Stack: </span>
                      {stage.stack.join(", ")}
                    </p>
                  </div>
                ))}
              </div>

              <RequestLog stages={stages} active={active} onPlay={play} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The board's letters before its script arrives. */
const PlainBoard: typeof SplitFlapText = ({ text, width }) => (
  <span className="split-flap" aria-hidden>
    {[...text.padEnd(width)].map((c, i) => (
      <span key={i}>{c}</span>
    ))}
  </span>
);

/** The example request's log: one line per stage, revealed as the trip progresses. */
function RequestLog({ stages, active, onPlay }: { stages: readonly Stage[]; active: number; onPlay: () => void }) {
  return (
    <div className="border-t border-line px-4 py-3 font-mono text-[13px] leading-relaxed">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <p className="font-sans text-paper-dim">Example request</p>
        <button
          type="button"
          onClick={onPlay}
          className="inline-flex items-center gap-1.5 rounded-full low:hidden pointer-coarse:min-h-11 border border-line px-3 py-1 font-sans text-[13px] text-paper hover:border-signal hover:text-signal"
        >
          <svg viewBox="0 0 10 12" aria-hidden className="w-2 fill-current">
            <path d="M0 0l10 6-10 6z" />
          </svg>
          Play the trip
        </button>
      </div>
      <ol aria-label="Example request log">
        {stages.map((stage, i) => (
          <li
            key={stage.id}
            className={`transition-opacity duration-300 md:truncate low:block low:opacity-100 ${
              i < active ? "text-paper-dim" : i === active ? "text-paper" : "opacity-0"
            } ${i === active ? "" : "max-md:hidden"}`}
          >
            <span className={i === active ? "text-signal" : ""}>›</span> {stage.log}
          </li>
        ))}
      </ol>
    </div>
  );
}
