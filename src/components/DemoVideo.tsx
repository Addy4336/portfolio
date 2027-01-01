"use client";

import { useState } from "react";

type Props = { src: string; poster: string; posterAlt: string; seconds?: number; title: string; aspect?: number };

const start = (el: HTMLVideoElement | null) => {
  el?.focus();
  void el?.play().catch(() => {}); // the controls are there if the browser says no
};

/** The demo's poster with a play button over it. The clip isn't in the page, so nothing of it downloads, until that is pressed. */
export function DemoVideo({ src, poster, posterAlt, seconds, title, aspect = 1904 / 880 }: Props) {
  const [playing, setPlaying] = useState(false);
  const video = { src, poster, controls: true, playsInline: true, preload: "none", "aria-label": `${title} demo`, className: "absolute inset-0 size-full bg-void" } as const;

  return (
    <div className="relative" style={{ aspectRatio: aspect }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image optimiser */}
      <img data-hero-shot="" src={poster} alt={posterAlt} className="absolute inset-0 size-full object-cover object-top" />
      {playing ? (
        <video {...video} ref={start} />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 flex cursor-pointer items-end p-3 focus-visible:-outline-offset-2">
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-void/95 px-4 text-sm text-paper group-hover:border-paper/40">
            <svg viewBox="0 0 10 12" width="10" height="12" fill="currentColor" aria-hidden><path d="M0 0l10 6-10 6z" /></svg>
            Watch the demo{seconds && `, ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}
          </span>
        </button>
      )}
      <noscript>
        <video {...video} />
      </noscript>
    </div>
  );
}
