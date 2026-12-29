"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { lines } from "../../content/tower";
import { playClip, unlockAudio } from "@/lib/tower-audio";

const READING_MS = 250; // per word
const VOICE_WAIT_MS = 2000; // the words wait this long for a recording to load
const INTERIM = 4; // the newest words stay grey, as in the About transcript

/** The header's sound button is the one place that knows whether the city may make noise. */
const soundButton = () => document.querySelector('[aria-label^="Turn city sound"]');
export const soundOn = () => soundButton()?.getAttribute("aria-pressed") === "true";

type Props = {
  text: string;
  /** Which recording goes with this turn, and its length in seconds if there is one. */
  voice?: string;
  seconds?: number;
  /** Broadcasts arrive word by word; short replies are simply there. */
  slowly: boolean;
};

/** What the tower says: a caption, and the recording if there is one. Taking it off the page stops both. */
export function TowerCaption({ text, voice, seconds, slowly }: Props) {
  const caption = useRef<HTMLParagraphElement>(null);
  const [playing, setPlaying] = useState(() => !!seconds && soundOn());
  const [failed, setFailed] = useState(false);
  /** Counts the presses of "Hear it", which start the words again with the voice. */
  const [take, setTake] = useState(0);
  const [wordMs] = useState(() => (seconds ? (seconds * 1000) / text.split(/\s+/).length : READING_MS));
  const [autoplayed] = useState(playing);
  /** False while a recording loads, so the words don't run ahead of the voice. */
  const [ready, setReady] = useState(!playing);
  const pace = autoplayed || take ? wordMs : READING_MS;

  useEffect(() => {
    if (!playing) return;
    const stop = new AbortController();
    const muted = new MutationObserver(() => soundOn() || stop.abort());
    const button = soundButton();
    if (button) muted.observe(button, { attributeFilter: ["aria-pressed"] });
    let live = true;
    const late = setTimeout(() => setReady(true), VOICE_WAIT_MS);
    playClip(`/tower/${voice}.mp3`, stop.signal, () => setReady(true))
      .catch(() => live && !stop.signal.aborted && setFailed(true)) // the caption carries on without it
      .finally(() => {
        if (!live) return;
        setPlaying(false);
        setReady(true);
      });
    return () => {
      live = false;
      clearTimeout(late);
      muted.disconnect();
      stop.abort();
    };
  }, [playing, voice]);

  // Before the first paint, so the whole text never flashes. The words stay in the page; only their look changes.
  useLayoutEffect(() => {
    const el = caption.current;
    if (!el || !slowly || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const words = [...el.querySelectorAll<HTMLElement>("[data-w]")];
    let head = 0;
    const finish = () => {
      clearInterval(timer);
      delete el.dataset.armed;
      words.forEach((w) => delete w.dataset.s);
    };
    const next = () => {
      if (++head > words.length) return finish();
      words.forEach((w, i) => (w.dataset.s = i >= head ? "" : i === head - 1 ? "c" : i >= head - INTERIM ? "i" : "f"));
      const { offsetTop, offsetHeight } = words[head - 1];
      el.scrollTop = Math.max(0, offsetTop + offsetHeight - el.clientHeight);
    };
    const timer = ready ? setInterval(next, pace) : undefined;
    el.dataset.armed = "true";
    el.scrollTop = 0;
    return finish;
  }, [text, slowly, pace, take, ready]);

  const press = () => {
    setReady(playing); // stopping lets the words carry on; starting makes them wait for the voice
    if (playing) return setPlaying(false);
    unlockAudio();
    setFailed(false);
    setTake(take + 1);
    setPlaying(true);
  };

  return (
    <>
      <p ref={caption} data-caption="" className="transcript relative mt-0.5 mr-10 max-h-[42svh] overflow-y-auto leading-snug text-paper">
        {slowly
          ? text.split(/\s+/).map((word, i) => (
              <span key={i}>
                <span data-w="">{word}</span>{" "}
              </span>
            ))
          : text}
      </p>
      {/* after a flight the caption is about the place, not the words of the recording */}
      {!!seconds && voice && lines[voice] === text && (
        <button type="button" onClick={press} className="mt-3 min-h-11 rounded-full border border-line px-4 text-sm text-paper transition-colors hover:border-paper/40">
          {playing ? "Stop" : failed ? "It didn't play. Try again" : "Hear it"}
        </button>
      )}
    </>
  );
}
