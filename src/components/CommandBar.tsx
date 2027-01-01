"use client";

import { ArrowUp, Mic, Square, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { broadcasts } from "../../content/tower";
import { soundOn, TowerCaption } from "@/components/TowerCaption";
import { ASK_EVENT } from "@/lib/city-command";
import { CHIPS } from "@/lib/commands";
import type { CityProject } from "@/lib/districts";
import { newTurn, runCommand, type Turn } from "@/lib/run-command";
import { listenOnce, speechMode, type SpeechMode } from "@/lib/speech";
import { unlockAudio } from "@/lib/tower-audio";

const PRIVACY = {
  device: "Your voice stays on this device.",
  browser:
    "Your browser's speech service turns this into text, by Google in Chrome or Apple in Safari. This site only gets the text.",
};

const MIC_ERRORS: Record<string, string> = {
  "not-allowed": "The mic is blocked for this site. Typing does the same job.",
  "service-not-allowed": "This browser won't turn speech into text here. Typing does the same job.",
  "audio-capture": "No mic found. Typing does the same job.",
  network: "The speech service can't be reached. Typing does the same job.",
};

const time = (ms: number) => (ms < 10 ? `${ms.toFixed(1)} ms` : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);

/** "Ask the city": type, tap or say a command from a fixed list, and the camera goes there. */
export function CommandBar({ projects, recorded }: { projects: CityProject[]; recorded: Record<string, number> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const [left, setLeft] = useState(false);
  const [text, setText] = useState("");
  const [turn, setTurn] = useState<Turn | null>(null);
  const [mode, setMode] = useState<SpeechMode>("none");
  const [mic, setMic] = useState<"idle" | "asking" | "on">("idle");
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const agreed = useRef(false);
  const returning = useRef(false);
  const listening = useRef<AbortController | null>(null);

  useEffect(() => {
    void speechMode().then(setMode);
    const hero = document.querySelector('[data-cam="hero"]');
    const io = new IntersectionObserver(([e]) => setAtTop(e.isIntersecting), { threshold: 0.6 });
    if (hero) io.observe(hero);
    // On wide screens the bar keeps to the side the text is not on, judged just above the bar: that is the text it could cover.
    // shortcut: 10% up is right to about 1080 px tall; on taller windows use pixels (about 100) and redo it on resize.
    const under = new Set<Element>();
    const sides = new IntersectionObserver(
      (entries) => {
        for (const e of entries) under[e.isIntersecting ? "add" : "delete"](e.target);
        setLeft(under.size > 0);
      },
      { rootMargin: "-90% 0px -10%" },
    );
    document.querySelectorAll("[data-text-right]").forEach((section) => sides.observe(section));
    return () => {
      io.disconnect();
      sides.disconnect();
      listening.current?.abort();
      newTurn(-1);
    };
  }, []);

  const close = () => {
    listening.current?.abort();
    newTurn(-1);
    setMic("idle");
    setTurn(null);
    setOpen(false);
  };

  useEffect(() => {
    if (!open && !turn) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open, turn]);

  // An answer about the place on screen steps aside, unless a keyboard is in it.
  useEffect(() => {
    if (!turn?.brief || open) return;
    const timer = setTimeout(() => {
      if (!panel.current?.querySelector(":focus-visible") && !panel.current?.matches(":focus-visible")) setTurn(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [turn, open]);

  /** For when the button that has the focus is about to go. The panel is only there once drawn. */
  const focusPanel = () => requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));
  /** Closes for a keyboard: the focus goes back to where the bar was opened from. */
  const closeToBar = () => {
    close();
    const from = document.activeElement;
    requestAnimationFrame(() => {
      // a quick Tab has already moved on: leave it there
      if (document.activeElement !== from && document.activeElement !== document.body) return;
      if (opener.current?.offsetParent) return opener.current.focus();
      returning.current = true; // the input opens the bar when it is focused
      input.current?.focus();
      returning.current = false;
    });
  };

  const run = (texts: string[], listened?: number) => {
    listening.current?.abort();
    setMic("idle");
    setOpen(false);
    // A phone's keyboard goes away; a laptop's cursor stays, ready for the next command.
    const typing = document.activeElement === input.current && !window.matchMedia("(pointer: coarse)").matches;
    if (!typing) focusPanel();
    return runCommand(texts, { projects, show: setTurn, visit: router.push }, listened);
  };

  // Nothing to play, no audio channel: opening one can pause a phone's own music.
  const unlock = () => Object.keys(recorded).length > 0 && soundOn() && unlockAudio();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return input.current?.focus();
    unlock();
    void run([text.trim()]);
    setText("");
  };

  const listen = async () => {
    if (mic === "on") return listening.current?.abort();
    unlock();
    setOpen(true);
    setTurn(null);
    // the first press only says where the voice goes
    if (!agreed.current && mic !== "asking") return setMic("asking");
    if (!agreed.current) focusPanel();
    agreed.current = true;
    setMic("on");
    const current = newTurn(0);
    const stop = (listening.current = new AbortController());
    try {
      const { texts, ms } = await listenOnce({ phrases: projects.map((p) => p.title), signal: stop.signal, mode });
      if (current()) await run(texts, ms);
    } catch (e) {
      if (!current()) return;
      setMic("idle");
      newTurn(-1);
      const code = (e as Error).message;
      if (code === "aborted") return;
      setTurn({ id: 0, said: "", text: MIC_ERRORS[code] ?? "I didn't catch that. Try the mic again, or type it.", times: [] });
    }
  };

  const chips = (
    <ul className="flex flex-wrap gap-2" aria-label="Things to ask">
      {CHIPS.map((chip) => (
        <li key={chip}>
          <button
            type="button"
            onClick={() => {
              unlock();
              void run([chip]);
            }}
            className="min-h-11 rounded-full border border-line bg-void px-4 text-sm text-paper hover:border-paper/40"
          >
            {chip}
          </button>
        </li>
      ))}
    </ul>
  );
  const shown = open || mic !== "idle" || !!turn;
  // Escape stops it wherever the focus is, and only moves the focus if it was in here.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !shown) return;
      if (root.current?.contains(document.activeElement)) closeToBar();
      else close();
    };
    const onAsk = (e: Event) => {
      unlock();
      void run([(e as CustomEvent<string>).detail]);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(ASK_EVENT, onAsk);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(ASK_EVENT, onAsk);
    };
  });

  return (
    <div
      ref={root}
      data-ui
      role="region"
      aria-label="Ask the city"
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-end gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] *:pointer-events-auto desk:beside:px-8 print:hidden ${left ? "desk:beside:items-start" : ""}`}
      onBlur={(e) => {
        // tabbing out closes it; a press that focuses nothing (Safari's buttons) does not
        if (e.relatedTarget && !root.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      {/* Always on the page: a live region that appears together with its text is often not read out. */}
      <p role="status" className="sr-only">
        {turn?.text ?? (mic === "on" ? "Listening." : mic === "asking" && mode !== "none" ? PRIVACY[mode] : "")}
      </p>
      <div
        ref={panel}
        tabIndex={-1}
        className={`relative w-full max-w-md rounded-2xl desk:beside:max-w-[min(28rem,46vw)] border border-line bg-void p-4 outline-none! ${shown ? "" : "hidden"}`}
      >
        <div>
          {turn && (
            <>
              {turn.said && <p className="text-sm text-paper-dim">“{turn.said}”</p>}
              <TowerCaption
                key={`${turn.id} ${turn.voice}`}
                text={turn.text}
                voice={turn.voice}
                seconds={recorded[turn.voice ?? ""]}
                slowly={broadcasts.some((b) => b.id === turn.voice)}
              />
            </>
          )}
          {mic === "on" && <p className="text-paper">Listening. Say it in one go.</p>}
        </div>
        {turn?.link && (
          <a href={turn.link.href} target={turn.link.href.startsWith("/") ? "_blank" : undefined} rel="noreferrer" className="inline-flex min-h-11 items-center text-sm text-paper underline underline-offset-4">
            {turn.link.label}
          </a>
        )}
        {!!turn?.times.length && (
          <p className="mt-2 font-mono text-[13px] text-paper-dim">{turn.times.map(([what, ms]) => `${what} ${time(ms)}`).join(" · ")}</p>
        )}
        {mic === "asking" && mode !== "none" && (
          <div>
            <p className="pr-10 text-paper">{PRIVACY[mode]}</p>
            <button type="button" onClick={() => void listen()} className="mt-3 min-h-11 rounded-full bg-signal px-4 text-sm font-medium text-void">
              Start listening
            </button>
          </div>
        )}
        {!turn && mic === "idle" && (
          <p className="pr-10 text-sm leading-relaxed text-paper-dim">
            Name a project or a place, or ask for the résumé. Commands run in your browser. No AI model involved.
          </p>
        )}
        {mic === "idle" && (!turn || turn.unknown) && <div className="mt-3">{chips}</div>}
        <button type="button" onClick={(e) => (e.detail ? close() : closeToBar())} aria-label="Close" className="absolute right-0 top-0 grid size-11 place-items-center text-paper-dim hover:text-paper">
          <X size={16} aria-hidden />
        </button>
      </div>

      <div className={`w-full items-center gap-2 desk:beside:flex desk:beside:w-auto ${shown ? "flex" : "hidden"}`}>
        <form
          onSubmit={submit}
          className="flex w-full items-center gap-1 rounded-full border border-line bg-void p-1 pl-5 outline-signal has-[input:focus-visible]:outline-2 desk:beside:w-80"
        >
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => !returning.current && setOpen(true)}
            maxLength={200}
            enterKeyHint="go"
            autoComplete="off"
            aria-label="Ask the city"
            placeholder="Ask the city"
            className="h-11 min-w-0 flex-1 bg-transparent text-base text-paper outline-none! placeholder:text-paper-dim"
          />
          {mode !== "none" && (
            <button
              type="button"
              onClick={() => void listen()}
              aria-label={mic === "on" ? "Stop listening" : "Ask by voice"}
              className={`grid size-11 shrink-0 place-items-center rounded-full ${mic === "on" ? "bg-signal text-void" : "text-paper hover:bg-paper/10"}`}
            >
              {mic === "on" ? <Square size={14} aria-hidden /> : <Mic size={17} aria-hidden />}
            </button>
          )}
          <button type="submit" aria-label="Go" className="grid size-11 shrink-0 place-items-center rounded-full text-paper hover:bg-paper/10">
            <ArrowUp size={17} aria-hidden />
          </button>
        </form>
        {atTop && !left && !shown && <div className="hidden lg:beside:block">{chips}</div>}
      </div>

      {/* With the text under the city it sits in the header's free space, left of its buttons, so it is always there and never over the page. */}
      <div className="pointer-events-none! fixed inset-x-4 top-2.5 mx-auto flex max-w-7xl justify-end pr-24 sm:inset-x-8 md:pr-54.5 desk:beside:hidden">
        <button
          ref={opener}
          type="button"
          onClick={() => setOpen(true)}
          className={`pointer-events-auto min-h-11 rounded-full border border-line bg-void px-3 text-sm whitespace-nowrap text-paper ${shown ? "hidden" : ""}`}
        >
          Ask<span className="max-[389px]:sr-only"> the city</span>
        </button>
      </div>
    </div>
  );
}
