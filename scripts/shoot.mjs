// Visual QA screenshots without any extra dependencies: launches the
// installed Chrome headless with the DevTools protocol, then for each shot
// sets the viewport, loads the page, scrolls, waits and saves a PNG.
//
//   node scripts/shoot.mjs [baseUrl]
//
// Shots are defined below; output goes to .shots/ (gitignored).
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:4173";
const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
// SHOTS_DIR sends a run to its own folder, e.g. .shots/before and .shots/after.
const OUT = join(process.cwd(), process.env.SHOTS_DIR || ".shots");

const desktop = { width: 1440, height: 900, mobile: false, scale: 1 };
const phone = { width: 390, height: 844, mobile: true, scale: 2 };
const phone375 = { width: 375, height: 812, mobile: true, scale: 2 };
const laptop700 = { width: 1440, height: 700, mobile: false, scale: 1 };
const phone360 = { width: 360, height: 740, mobile: true, scale: 2 };
const laptop1258 = { width: 1258, height: 581, mobile: false, scale: 1 };
const og = { width: 1200, height: 630, mobile: false, scale: 1 };

// scroll: an element id plus a fraction of the viewport height past its top, or a pixel offset.
const shots = (process.env.SHOTS ?? "").split(",").filter(Boolean);
const ALL = [
  { name: "hero-desktop", path: "/?tier=2", device: desktop, scroll: null, wait: 6000 },
  { name: "about-desktop", path: "/?tier=2", device: desktop, scroll: ["about", 0.9], wait: 6000 },
  { name: "about-late-desktop", path: "/?tier=2", device: desktop, scroll: ["about", 1.6], wait: 6000 },
  // Adi greets you once the page settles on About; settle = ms to wait after the scroll (the wave starts about 0.5 s in).
  { name: "wave-desktop", path: "/?tier=2", device: desktop, scroll: ["about", 0.9], settle: 1700, wait: 6000 },
  { name: "wave-phone", path: "/?tier=1", device: phone, scroll: ["about", 0.9], settle: 1700, wait: 6000 },
  // Hover (mouse: [x, y] in CSS px): the city lights up the thing under the cursor.
  { name: "hover-hq-desktop", path: "/?tier=2", device: desktop, scroll: null, mouse: [1050, 330], wait: 6000 },
  { name: "hover-studio-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-studio", 0.3], mouse: [980, 560], wait: 6000 },
  // click: true also presses the mouse at that spot, which scrolls the page to whatever was clicked.
  { name: "click-studio-desktop", path: "/?tier=2", device: desktop, scroll: null, mouse: [1230, 330], click: true, settle: 4000, wait: 6000 },
  { name: "click-hq-desktop", path: "/?tier=2", device: desktop, scroll: null, mouse: [1050, 330], click: true, settle: 4000, wait: 6000 },
  { name: "hover-adi-desktop", path: "/?tier=2", device: desktop, scroll: ["about", 0.9], mouse: [380, 600], wait: 6000 },
  // The Studio screen only plays once its district is near, so give the video a few seconds.
  { name: "studio-media-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-studio", 0.3], settle: 6500, wait: 6000 },
  { name: "studio-media-phone", path: "/?tier=1", device: phone, scroll: ["cam:district-studio", 0.3], settle: 6500, wait: 6000 },
  { name: "work-iq-video-desktop", path: "/work/interviewiq/?tier=2", device: desktop, scroll: 760, settle: 4500, wait: 6000 },
  { name: "work-iq-video-phone", path: "/work/interviewiq/?tier=1", device: phone, scroll: 900, settle: 4500, wait: 6000 },
  { name: "hover-portal-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-studio", 0.3], mouse: [1285, 705], settle: 6500, wait: 6000 },
  // steps: [expression, ms to wait after it] run in order after the scroll, for multi-page journeys.
  { name: "studio-roundtrip", path: "/?tier=2", device: desktop, scroll: ["cam:district-studio", 0.3], settle: 5000, wait: 6000, steps: [
    ["document.querySelector('a[href=\"/work/interviewiq/\"]').click()", 5000],
    ["document.querySelector('a[href^=\"/#district-studio\"]').click()", 6000],
  ] },
  { name: "studio-back", path: "/?tier=2", device: desktop, scroll: ["cam:district-studio", 0.3], settle: 5000, wait: 6000, steps: [
    ["document.querySelector('a[href=\"/work/interviewiq/\"]').click()", 5000],
    ["history.back()", 6000],
  ] },
  { name: "hover-alex-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-studio", 0.3], mouse: [915, 640], settle: 6500, wait: 6000 },
  { name: "click-alex-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-studio", 0.3], mouse: [915, 640], click: true, settle: 1800, wait: 6000 },
  { name: "estate-media-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-estate", 0.3], settle: 6500, wait: 6000 },
  { name: "estate-media-phone", path: "/?tier=1", device: phone, scroll: ["cam:district-estate", 0.3], settle: 6500, wait: 6000 },
  { name: "estate-book-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-estate", 0.3], mouse: [700, 545], click: true, settle: 1500, wait: 6000 },
  { name: "estate-refuse-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-estate", 0.3], steps: [["window.dispatchEvent(new Event('estate:book'))", 600]], mouse: [700, 545], click: true, settle: 900, wait: 6000 },
  { name: "work-nexstate-desktop", path: "/work/nexstate/?tier=2", device: desktop, scroll: null, wait: 6000 },
  { name: "work-nexstate-video-desktop", path: "/work/nexstate/?tier=2", device: desktop, scroll: 760, settle: 4000, wait: 6000 },
  { name: "work-policydrift-body-desktop", path: "/work/policydrift/?tier=2", device: desktop, scroll: 1150, wait: 6000 },
  { name: "lab-phone", path: "/?tier=1", device: phone, scroll: ["cam:district-lab", 0.3], wait: 6000 },
  { name: "lab-asof-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-lab", 0.3], steps: [["window.dispatchEvent(new Event('lab:asof'))", 2500]], wait: 6000 },
  { name: "hero-phone", path: "/?tier=1", device: phone, scroll: null, wait: 6000 },
  { name: "about-phone", path: "/?tier=1", device: phone, scroll: ["about", 0.9], wait: 6000 },
  { name: "about-late-phone", path: "/?tier=1", device: phone, scroll: ["about", 1.7], wait: 6000 },
  { name: "pipeline-listen-desktop", path: "/?tier=2", device: desktop, scroll: ["pipeline", 0.15], wait: 6000 },
  { name: "pipeline-act-desktop", path: "/?tier=2", device: desktop, scroll: ["pipeline", 1.25], wait: 6000 },
  { name: "pipeline-speak-desktop", path: "/?tier=2", device: desktop, scroll: ["pipeline", 1.95], wait: 6000 },
  { name: "pipeline-phone", path: "/?tier=1", device: phone, scroll: ["pipeline", 1.25], wait: 6000 },
  // Work districts are found by their data-cam attribute; scroll is a fraction into that section.
  { name: "studio-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-studio", 0.3], wait: 6000 },
  { name: "estate-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-estate", 0.3], wait: 6000 },
  { name: "lab-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-lab", 0.3], wait: 6000 },
  { name: "exchange-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-exchange", 0.3], wait: 6000 },
  { name: "studio-phone", path: "/?tier=1", device: phone, scroll: ["cam:district-studio", 0.3], wait: 6000 },
  { name: "static-desktop", path: "/?tier=0", device: desktop, scroll: null, wait: 2500 },
  { name: "work-iq-desktop", path: "/work/interviewiq/?tier=2", device: desktop, scroll: null, wait: 6000 },
  { name: "work-iq-body-desktop", path: "/work/interviewiq/?tier=2", device: desktop, scroll: 1100, wait: 6000 },
  { name: "work-research-desktop", path: "/work/policydrift/?tier=2", device: desktop, scroll: null, wait: 6000 },
  { name: "work-iq-phone", path: "/work/interviewiq/?tier=1", device: phone, scroll: null, wait: 6000 },
  { name: "park-desktop", path: "/?tier=2", device: desktop, scroll: ["cam:district-park", 0.3], wait: 6000 },
  { name: "contact-desktop", path: "/?tier=2", device: desktop, scroll: ["contact", 0.05], wait: 6000 },
  { name: "flare-desktop", path: "/?tier=2", device: desktop, scroll: ["contact", 0.05], wait: 6000, eval: "window.dispatchEvent(new Event('city:flare'))", after: 1300 },
  { name: "contact-phone", path: "/?tier=1", device: phone, scroll: ["contact", 0.05], wait: 6000 },
  // Renders of the city alone (page HTML hidden), saved into public/ for the site to use:
  // the share image and the tier-0 stills (fx=wake turns the sleeping blocks off: stills show the whole city awake). bench locks the sharpness, however busy the laptop is. Re-run after the city changes: SHOTS=og,still-desktop,still-phone
  { name: "og", path: "/?tier=2&bench", device: og, scroll: null, wait: 7000, still: { file: "public/og.jpg", format: "jpeg", quality: 88, keepHtml: true } },
  { name: "still-desktop", path: "/?tier=2&bench&fx=wake", device: desktop, scroll: null, wait: 7000, still: { file: "public/stills/city-desktop.webp", format: "webp", quality: 80 } },
  { name: "still-phone", path: "/?tier=2&bench&fx=wake", device: phone, scroll: null, wait: 7000, still: { file: "public/stills/city-phone.webp", format: "webp", quality: 78 } },
  // This city's own case-study picture: the wide view keeps the model clear of where the page's card would be, then the card's side is cut off.
  // Take it with nothing else running: the board in the park shows the real frames a second.
  { name: "cover-park", path: "/?tier=2&fx=wake", device: { width: 2400, height: 900, mobile: false, scale: 1 }, scroll: ["cam:district-park", 0.05], settle: 5000, wait: 7000, still: { file: "public/projects/this-city/cover.jpg", format: "jpeg", quality: 84, clip: { x: 980, y: 52, width: 1280, height: 720, scale: 1 } } },
  // Performance: renders 120 frames back to back via the ?bench hook and prints the result.
  { name: "bench-t1", path: "/?tier=1&bench", device: desktop, scroll: null, wait: 6000, bench: true },
  { name: "bench-t2", path: "/?tier=2&bench", device: desktop, scroll: null, wait: 6000, bench: true },
];
// Before/after comparison set: the same views at 1440 and 375 px (SHOTS=cmp runs them all).
const CMP_VIEWS = [
  ["hero", null],
  ["about", ["about", 0.9]],
  ["pipeline", ["pipeline", 0.15]],
  ["work-intro", ["work", 0.02]],
  ["studio", ["cam:district-studio", 0.3]],
  ["lab", ["cam:district-lab", 0.3]],
  ["contact", ["contact", 0.05]],
];
for (const [view, scroll] of CMP_VIEWS) {
  ALL.push({ name: `cmp-${view}-1440`, group: "cmp", path: "/?tier=2", device: desktop, scroll, wait: 7000 });
  ALL.push({ name: `cmp-${view}-375`, group: "cmp", path: "/?tier=1", device: phone375, scroll, wait: 7000 });
}
// Fit checks: the pipeline's four stages on a short laptop screen, and the Experience section.
[["listen", 0.15], ["think", 0.75], ["act", 1.35], ["speak", 2.0]].forEach(([stage, f]) =>
  ALL.push({ name: `fit-pipeline-${stage}-1440x700`, group: "fit", path: "/?tier=2", device: laptop700, scroll: ["pipeline", f], wait: 7000 }),
);
ALL.push({ name: "fit-experience-1440", group: "fit", path: "/?tier=2", device: desktop, scroll: ["experience", 0.0], wait: 7000 });
ALL.push({ name: "fit-menu-375", group: "fit", path: "/?tier=1", device: phone375, scroll: null, wait: 5000, eval: "document.querySelector('[aria-controls=mobile-menu]').click()", after: 600 });
ALL.push({ name: "fit-reduced-1440", group: "fit", path: "/", device: desktop, scroll: null, wait: 5000, reduced: true });
ALL.push({ name: "fit-menu-experience-375", group: "fit", path: "/?tier=1", device: phone375, scroll: null, wait: 5000, steps: [
  ["document.querySelector('[aria-controls=mobile-menu]').click()", 500],
  ["document.querySelector('#mobile-menu a[href=\"/#experience\"]').click()", 2500],
] });
ALL.push({ name: "fit-static-1440", group: "fit", path: "/?tier=0", device: desktop, scroll: null, wait: 4000 });
// Every section at the two sizes in docs/baseline.md (SHOTS=base SHOTS_DIR=.shots/baseline), on tier 1: what an ordinary laptop gets.
for (const [view, scroll] of [
  ["hero", null], ["about", ["about", 0.9]], ["experience", ["experience", 0]], ["transit", ["pipeline", 0.15]], ["work", ["work", 0.02]],
  ["studio", ["cam:district-studio", 0.3]], ["estate", ["cam:district-estate", 0.3]], ["lab", ["cam:district-lab", 0.3]],
  ["contact", ["contact", 0.05]],
]) {
  ALL.push({ name: `base-${view}-1440x900`, group: "base", path: "/?tier=1", device: desktop, scroll, wait: 5000 });
  ALL.push({ name: `base-${view}-390x844`, group: "base", path: "/?tier=1", device: phone, scroll, wait: 5000 });
  // The slop check's other two sizes (SHOTS=small).
  ALL.push({ name: `base-${view}-1258x581`, group: "small", path: "/?tier=1", device: laptop1258, scroll, wait: 5000 });
  ALL.push({ name: `base-${view}-360x740`, group: "small", path: "/?tier=1", device: phone360, scroll, wait: 5000 });
}
const list = shots.length ? ALL.filter((s) => shots.includes(s.name) || shots.includes(s.group)) : ALL;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  mkdirSync(OUT, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), "shoot-"));
  const chrome = spawn(
    CHROME,
    ["--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${profile}`, "--hide-scrollbars", "--mute-audio", "about:blank"],
    { stdio: "ignore" },
  );
  try {
    let targets;
    for (let i = 0; i < 50 && !targets; i++) {
      await sleep(200);
      targets = await fetch("http://127.0.0.1:9333/json").then((r) => r.json()).catch(() => null);
    }
    const page = targets.find((t) => t.type === "page");
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener("open", r, { once: true }));
    let id = 0;
    const pending = new Map();
    ws.addEventListener("message", (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    });
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const n = ++id;
        pending.set(n, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
        ws.send(JSON.stringify({ id: n, method, params }));
      });

    await send("Page.enable");
    for (const shot of list) {
      const d = shot.device;
      await send("Emulation.setDeviceMetricsOverride", {
        width: d.width,
        height: d.height,
        deviceScaleFactor: d.scale,
        mobile: d.mobile,
      });
      await send("Emulation.setTouchEmulationEnabled", { enabled: d.mobile });
      // reduced: emulate "prefers-reduced-motion: reduce" for this shot
      await send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: shot.reduced ? "reduce" : "no-preference" }],
      });
      await send("Page.navigate", { url: BASE + shot.path });
      // the pictures the site itself uses must never show a half-loaded city
      for (let i = 0, up = !shot.still; !up; i++) {
        if (i === 120) throw new Error(`${shot.name}: the city never came up`);
        await sleep(500);
        up = (await send("Runtime.evaluate", { expression: `document.querySelector(".stage-canvas")?.dataset.ready === "true"` })).result.value;
      }
      await sleep(shot.wait);
      if (typeof shot.scroll === "number") {
        await send("Runtime.evaluate", { expression: `window.scrollTo(0, ${shot.scroll}); window.dispatchEvent(new Event('scroll'));` });
        await sleep(shot.settle ?? 2500);
      } else if (shot.scroll) {
        const [id, frac] = shot.scroll;
        // "cam:<key>" targets a [data-cam] section; anything else is an element id.
        const selector = id.startsWith("cam:") ? `[data-cam="${id.slice(4)}"]` : `#${id}`;
        await send("Runtime.evaluate", {
          expression: `(() => { const el = document.querySelector(${JSON.stringify(selector)}); const top = el.getBoundingClientRect().top + scrollY; window.scrollTo(0, top + innerHeight * ${frac}); window.dispatchEvent(new Event('scroll')); })()`,
        });
        await sleep(shot.settle ?? 2500);
      }
      for (const [expression, ms] of shot.steps ?? []) {
        await send("Runtime.evaluate", { expression });
        await sleep(ms);
      }
      if (shot.mouse) {
        const [mx, my] = shot.mouse;
        for (const [x, y] of [[mx - 40, my - 20], [mx, my]]) {
          await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, pointerType: "mouse" });
          await sleep(120);
        }
        await sleep(900);
        if (shot.click) {
          for (const type of ["mousePressed", "mouseReleased"]) {
            await send("Input.dispatchMouseEvent", { type, x: mx, y: my, button: "left", clickCount: 1, pointerType: "mouse" });
          }
          await sleep(shot.settle ?? 2500);
        }
      }
      if (shot.bench) {
        const { result } = await send("Runtime.evaluate", {
          expression: "JSON.stringify(window.__cityBench ? window.__cityBench(120) : 'no bench hook')",
          returnByValue: true,
        });
        console.log(`${shot.name}: ${result.value}`);
        continue;
      }
      if (shot.eval) {
        await send("Runtime.evaluate", { expression: shot.eval });
        await sleep(shot.after ?? 1000);
      }
      if (shot.still) {
        if (!shot.still.keepHtml) await send("Runtime.evaluate", {
          expression: "document.querySelector('body > .relative').style.visibility = 'hidden'",
        });
        await sleep(300);
        // a clip counts from the top of the page, not of the screen
        const { result: scrolled } = await send("Runtime.evaluate", { expression: "scrollY" });
        const clip = shot.still.clip && { ...shot.still.clip, y: shot.still.clip.y + scrolled.value };
        const { data } = await send("Page.captureScreenshot", { format: shot.still.format, quality: shot.still.quality, clip });
        const file = join(process.cwd(), shot.still.file);
        mkdirSync(join(file, ".."), { recursive: true });
        writeFileSync(file, Buffer.from(data, "base64"));
        console.log(`${file} (${Math.round(data.length * 0.75 / 1024)} KB)`);
        continue;
      }
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      const file = join(OUT, `${shot.name}.png`);
      writeFileSync(file, Buffer.from(data, "base64"));
      console.log(file);
    }
    ws.close();
  } finally {
    chrome.kill();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
