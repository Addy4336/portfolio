// Films the site as a vertical 1080x1920 clip, one drawn frame at a time, so it plays smoothly however slow the laptop is.
//   npm run build && npm run preview, then: node scripts/film.mjs arrival|ride|flight out.mp4 [baseUrl]
// Needs ffmpeg: on the PATH, or its full path in FFMPEG.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { sleep, withChrome } from "./cdp.mjs";

const [what, out, BASE = "http://localhost:4173"] = process.argv.slice(2);
const FPS = 30;

// The page's clock only moves when __step is called: timers, animation frames, CSS animations, dates and the billboards' videos with it.
const CLOCK = `(() => {
  const start = Date.now(), frames = new Map(), timers = new Map(), ages = new Map(), playing = new Set();
  const wait = window.setTimeout.bind(window);
  let t = 0, id = 0;
  performance.now = () => t;
  Date.now = () => start + t;
  window.requestAnimationFrame = (run) => (frames.set(++id, run), id);
  window.cancelAnimationFrame = (i) => frames.delete(i);
  const timer = (repeats) => (run, ms = 0, ...args) => (timers.set(++id, { run, args, at: t + Math.max(1, ms), every: repeats && Math.max(1, ms) }), id);
  window.setTimeout = timer(false);
  window.setInterval = timer(true);
  window.clearTimeout = window.clearInterval = (i) => timers.delete(i);
  const media = HTMLMediaElement.prototype;
  delete HTMLVideoElement.prototype.requestVideoFrameCallback; // three.js then reads the picture on every frame
  media.play = function () { if (!this.readyState) this.load(); playing.add(this); return Promise.resolve(); };
  media.pause = function () { playing.delete(this); };
  Object.defineProperty(media, "paused", { get() { return !playing.has(this); } });
  const seek = (video, ms) => new Promise((done) => {
    video.addEventListener("seeked", done, { once: true });
    wait(done, 1000);
    video.currentTime = (video.currentTime + ms / 1000) % video.duration;
  }).then(() => video.dispatchEvent(new Event("playing")));
  window.__step = async (ms) => {
    t += ms;
    await Promise.all([...playing].filter((v) => v.readyState >= 2).map((v) => seek(v, ms)));
    for (const a of document.getAnimations()) {
      if (!ages.has(a)) a.pause();
      const age = (ages.get(a) ?? 0) + ms;
      ages.set(a, age);
      if (age >= a.effect.getComputedTiming().endTime) a.finish();
      else a.currentTime = age;
    }
    for (const [i, x] of [...timers].sort((a, b) => a[1].at - b[1].at)) {
      if (x.at > t || !timers.has(i)) continue;
      if (x.every) x.at += x.every;
      else timers.delete(i);
      x.run(...x.args);
    }
    const now = [...frames.values()];
    frames.clear();
    for (const run of now) run(t);
  };
})()`;

/** The two phone clips show the page as a phone does; the ride is a desktop scene, so it is cut out of a wider picture without the page. */
const VIEWS = {
  arrival: { width: 450, height: 800, scale: 2.4 },
  flight: { width: 450, height: 800, scale: 2.4 },
  ride: { width: 940, height: 960, scale: 2, cut: { x: 397, width: 540 } },
};
const view = VIEWS[what];
if (!view || !out) throw new Error("usage: node scripts/film.mjs arrival|ride|flight out.mp4 [baseUrl]");
const dir = mkdtempSync(join(tmpdir(), "film-"));
let shot = 0;
let first = 0;

await withChrome({ width: view.width, height: view.height, args: ["--hide-scrollbars"] }, async (page) => {
  const { width, height, scale, cut = { x: 0, width } } = view;
  await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: CLOCK });
  const step = () => page.evaluate(`__step(${1000 / FPS}).then(() => scrollY)`);
  /** Moves the page on by a number of seconds, filming each frame (or not). */
  const run = async (seconds, { film = true, until = "" } = {}) => {
    for (let i = 0; i < seconds * FPS; i++) {
      const top = await step();
      if (film) {
        const { data } = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 96, clip: { x: cut.x, y: top, width: cut.width, height, scale: 1 } });
        writeFileSync(join(dir, `${String(shot++).padStart(4, "0")}.jpg`), Buffer.from(data, "base64"));
      } else await sleep(20);
      if (until && (await page.evaluate(until))) return;
    }
    if (until) throw new Error(`gave up waiting for ${until}`);
  };
  const ready = `document.querySelector(".stage-canvas")?.dataset.ready === "true"`;
  const click = async (selector) => {
    const [x, y] = await page.evaluate(`(() => { const r = ${selector}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    for (const type of ["mousePressed", "mouseReleased"]) await page.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
  };
  await page.send("Page.navigate", { url: `${BASE}/?tier=3&bench` });
  await page.waitFor(`document.readyState === "complete" && typeof __step === "function"`);

  if (what === "arrival") {
    await run(60, { until: ready });
    first = Math.max(0, shot - FPS); // the clip starts one second before the signal
    await run(6);
  }
  if (what === "ride") {
    await page.evaluate(`document.head.insertAdjacentHTML("beforeend", "<style>body * { visibility: hidden } .stage, .stage * { visibility: visible }</style>")`);
    await run(60, { film: false, until: ready });
    await page.evaluate(`document.querySelector("#pipeline").scrollIntoView({ behavior: "instant" })`);
    await run(4, { film: false });
    await run(0.8);
    await page.evaluate(`[...document.querySelectorAll("#pipeline button")].find((b) => b.textContent.includes("Play the trip")).click()`);
    await run(10);
  }
  if (what === "flight") {
    await run(60, { film: false, until: ready });
    await run(4, { film: false });
    await run(0.8);
    await click(`[...document.querySelectorAll("[aria-label='Ask the city'][data-ui] button")].find((b) => b.checkVisibility())`);
    await run(0.6);
    for (const letter of "show me the interview project") {
      await page.send("Input.insertText", { text: letter });
      await run(letter === " " ? 0.1 : 0.05);
    }
    await run(0.4);
    await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
    await run(6);
  }
});

mkdirSync(dirname(out), { recursive: true });
execFileSync(process.env.FFMPEG ?? "ffmpeg", [
  "-y", "-v", "error", "-framerate", String(FPS), "-start_number", String(first), "-i", join(dir, "%04d.jpg"),
  "-vf", "scale=1080:1920:in_range=full:out_range=tv,format=yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
  "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-movflags", "+faststart", out,
], { stdio: "inherit" });
rmSync(dir, { recursive: true, force: true });
console.log(`${out}: ${((shot - first) / FPS).toFixed(1)} seconds`);
