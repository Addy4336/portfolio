/** The browser's own speech recognition. TypeScript's DOM types don't have it yet. */
type Recognition = {
  lang: string;
  continuous: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  phrases?: unknown[];
  onstart: (() => void) | null;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionClass = {
  new (): Recognition;
  available?(options: { langs: string[]; processLocally: boolean }): Promise<string>;
};
type SpeechWindow = {
  SpeechRecognition?: RecognitionClass;
  webkitSpeechRecognition?: RecognitionClass;
  SpeechRecognitionPhrase?: new (phrase: string, boost: number) => unknown;
};

export type SpeechMode = "device" | "browser" | "none";

const LISTEN_MS = 6000;
/** How long the browser gets to turn what it has into text after that. */
const FINISH_MS = 2000;

const speechWindow = () => window as unknown as SpeechWindow;
const recognition = () => speechWindow().SpeechRecognition ?? speechWindow().webkitSpeechRecognition;
/** The commands are English, in the visitor's own accent when the browser says so. */
const language = () => (globalThis.navigator?.language?.startsWith("en") ? navigator.language : "en-US");

/** Where speech becomes text. "device" only if the browser confirms it is ready now; the language download is never offered. */
export async function speechMode(): Promise<SpeechMode> {
  const Speech = recognition();
  if (!Speech) return "none";
  try {
    if ((await Speech.available?.({ langs: [language()], processLocally: true })) === "available") return "device";
  } catch {
    // an older or stricter browser: its normal service still works
  }
  return "browser";
}

/** Hears one phrase. Rejects with the browser's error code as the message ("not-allowed", "no-speech", "aborted", ...). */
export function listenOnce({ phrases, signal, mode }: { phrases: string[]; signal: AbortSignal; mode: SpeechMode }): Promise<{ texts: string[]; ms: number }> {
  return new Promise((resolve, reject) => {
    const Speech = recognition();
    if (!Speech) return reject(new Error("service-not-allowed"));
    const speech = new Speech();
    speech.lang = language();
    speech.continuous = false; // on iPhone, continuous may never give the final text
    speech.maxAlternatives = 3;
    if (mode === "device") {
      speech.processLocally = true;
      const Phrase = speechWindow().SpeechRecognitionPhrase;
      if (Phrase && "phrases" in speech) speech.phrases = phrases.map((p) => new Phrase(p, 3));
    }

    let started = performance.now();
    let timers: ReturnType<typeof setTimeout>[] = [];
    // The clock starts when it really listens: the first time, the visitor answers a permission prompt before that.
    speech.onstart = () => {
      started = performance.now();
      timers = [
        setTimeout(() => speech.stop(), LISTEN_MS),
        setTimeout(() => {
          fail("no-speech");
          speech.abort();
        }, LISTEN_MS + FINISH_MS),
      ];
    };
    const onAbort = () => {
      fail("aborted");
      speech.abort();
    };
    const clean = () => {
      timers.forEach(clearTimeout);
      signal.removeEventListener("abort", onAbort);
    };
    const fail = (code: string) => {
      clean();
      reject(new Error(code));
    };
    signal.addEventListener("abort", onAbort);

    speech.onresult = (e) => {
      clean();
      resolve({ texts: Array.from(e.results[0], (guess) => guess.transcript), ms: performance.now() - started });
    };
    speech.onerror = (e) => fail(e.error);
    speech.onend = () => fail("no-speech"); // after a result this changes nothing
    try {
      speech.start();
    } catch {
      fail("service-not-allowed");
    }
  });
}
