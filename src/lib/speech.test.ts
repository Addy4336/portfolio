import { afterEach, describe, expect, it, vi } from "vitest";
import { listenOnce, speechMode } from "./speech";

type Handler = ((e: unknown) => void) | null;
class Fake {
  static made: Fake[] = [];
  static available?: () => Promise<string>;
  onstart: Handler = null;
  onresult: Handler = null;
  onerror: Handler = null;
  onend: Handler = null;
  continuous = true;
  processLocally = false;
  phrases: unknown[] = [];
  start = vi.fn();
  stop = vi.fn(() => this.onend?.({}));
  abort = vi.fn(() => this.onend?.({}));
  constructor() {
    Fake.made.push(this);
  }
  hear(...texts: string[]) {
    this.onresult?.({ results: [texts.map((transcript) => ({ transcript }))] });
  }
}
const browser = (extra: object) => vi.stubGlobal("window", { ...extra });
const listen = (signal = new AbortController().signal, mode: "device" | "browser" = "browser") => listenOnce({ phrases: ["InterviewIQ"], signal, mode });

afterEach(() => {
  Fake.made = [];
  delete Fake.available;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("speechMode", () => {
  it("is none without speech recognition", async () => {
    browser({});
    expect(await speechMode()).toBe("none");
  });
  it("is device only when the browser says it is ready on this device", async () => {
    browser({ SpeechRecognition: Fake });
    Fake.available = async () => "available";
    expect(await speechMode()).toBe("device");
    Fake.available = async () => "downloadable"; // never offer the download
    expect(await speechMode()).toBe("browser");
  });
  it("is browser when the check is missing or fails", async () => {
    browser({ webkitSpeechRecognition: Fake });
    expect(await speechMode()).toBe("browser");
    Fake.available = async () => Promise.reject(new Error("no"));
    expect(await speechMode()).toBe("browser");
  });
});

describe("listenOnce", () => {
  it("returns every guess, best first, and hears one phrase only", async () => {
    browser({ SpeechRecognition: Fake });
    const heard = listen();
    expect(Fake.made[0].continuous).toBe(false);
    Fake.made[0].hear("next date", "next state");
    expect((await heard).texts).toEqual(["next date", "next state"]);
  });
  it("keeps the audio on the device when that was promised", () => {
    browser({ SpeechRecognition: Fake });
    void listen(undefined, "device");
    expect(Fake.made[0].processLocally).toBe(true);
  });
  it("stops after 6 seconds and says it heard nothing", async () => {
    vi.useFakeTimers();
    browser({ SpeechRecognition: Fake });
    const heard = expect(listen()).rejects.toThrow("no-speech");
    Fake.made[0].onstart?.({});
    vi.advanceTimersByTime(5900);
    expect(Fake.made[0].stop).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    await heard;
  });
  it("doesn't count the time spent answering the permission prompt", async () => {
    vi.useFakeTimers();
    browser({ SpeechRecognition: Fake });
    const heard = listen();
    vi.advanceTimersByTime(12_000);
    expect(Fake.made[0].stop).not.toHaveBeenCalled();
    Fake.made[0].onstart?.({});
    vi.advanceTimersByTime(2000);
    Fake.made[0].hear("wave at Adi");
    expect((await heard).ms).toBeCloseTo(2000, -1);
  });
  it("gives up when the browser never ends", async () => {
    vi.useFakeTimers();
    browser({ SpeechRecognition: Fake });
    const heard = expect(listen()).rejects.toThrow("no-speech");
    Fake.made[0].stop.mockImplementation(() => undefined);
    Fake.made[0].abort.mockImplementation(() => undefined);
    Fake.made[0].onstart?.({});
    vi.advanceTimersByTime(9000);
    await heard;
    expect(Fake.made[0].abort).toHaveBeenCalled();
  });
  it("passes on a refused mic, and stops when told to", async () => {
    browser({ SpeechRecognition: Fake });
    const refused = listen();
    Fake.made[0].onerror?.({ error: "not-allowed" });
    await expect(refused).rejects.toThrow("not-allowed");
    const stop = new AbortController();
    const stopped = listen(stop.signal);
    stop.abort();
    await expect(stopped).rejects.toThrow("aborted");
    expect(Fake.made[1].abort).toHaveBeenCalled();
  });
});
