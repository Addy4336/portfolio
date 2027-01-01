"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { LiveTranscript } from "@/components/LiveTranscript";
import { adiState } from "@/lib/adi-state";
import { WAVE_EVENT } from "@/lib/voice-state";

type Props = { story: readonly string[]; children: ReactNode };

/**
 * About: the camera settles on Adi at the HQ plaza while the story "speaks"
 * itself as a live transcript. The section is a tall scroll track; the panel
 * stays pinned (CSS sticky) while the transcript plays.
 */
export function About({ story, children }: Props) {
  const track = useRef<HTMLElement>(null);

  // Tell Adi when he's in shot. He waves once the camera has settled (see Character).
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        adiState.aboutVisible = entry.isIntersecting;
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      adiState.aboutVisible = false;
    };
  }, []);

  return (
    <section
      ref={track}
      id="about"
      data-cam="about"
      data-text-right
      data-cam-hold="0.82"
      aria-labelledby="about-title"
      className="relative beside:min-h-[240svh] low:min-h-0"
    >
      <div className="flex px-4 pb-12 pt-[50svh] sm:px-8 beside:sticky beside:top-0 beside:min-h-svh beside:items-center beside:pb-0 beside:pt-24 low:static low:pb-12">
        <div className="mx-auto w-full max-w-7xl">
          <div className="mx-auto max-w-2xl beside:mr-0 beside:w-[min(34rem,46vw)] beside:max-w-none">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(WAVE_EVENT))}
              className="sr-only focus:not-sr-only focus:mb-3 focus:rounded-full focus:bg-signal focus:px-4 focus:py-2 focus:text-sm focus:text-void"
            >
              Wave at Adi
            </button>
            <h2 id="about-title" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Hello from HQ.
            </h2>
            <div className="mt-5">
              <LiveTranscript paragraphs={story} trackRef={track} />
            </div>
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
