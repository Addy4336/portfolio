// What the page layer's effects cost the browser's main thread, for docs/baseline.md.
//   npm run build && npm run preview, then: node scripts/page-cost.mjs [baseUrl] [effects] [rounds]
// The scene bench can't see these: they are page elements. Each case loads the page with everything on
// and with one effect off, in turn, and compares main-thread time per frame while the effect is busy.
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
const ONLY = process.argv[3]?.split(",");
const ROUNDS = Number(process.argv[4] ?? 1);
const SECONDS = 4;
const mouse = (page, x, y) => page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none" });
const restartStar = (page) =>
  page.evaluate(`(() => { const i = document.querySelector(".star-border > i"); i.replaceWith(i.cloneNode()); })()`);
const CASES = {
  // the pointer sweeps over buildings, links and text
  cursor: async (page, end) => {
    for (let i = 0; Date.now() < end; i++) {
      await mouse(page, 640 + 560 * Math.sin(i / 14), 290 + 230 * Math.sin(i / 9));
      await sleep(16);
    }
  },
  // stepping through the stations, so the board keeps flipping
  board: async (page, end) => {
    for (let i = 0; Date.now() < end; i++) {
      await page.evaluate(`(() => { const e = document.querySelector("#pipeline"); scrollTo({ top: e.offsetTop + (e.offsetHeight - innerHeight) * (${i % 4} + 0.5) / 4.3, behavior: "instant" }); })()`);
      await sleep(550);
    }
  },
  // the light circles the button for the first ten seconds
  star: async (page, end) => {
    await restartStar(page);
    await sleep(end - Date.now());
  },
  // a steady scroll through the four scroll scenes: About and Experience, then Work to the end
  scenes: async (page, end) => {
    const start = Date.now();
    const [a, b, c, d] = await page.evaluate(`["#about", "#pipeline", "#district-studio", "footer"].map((s) => document.querySelector(s).getBoundingClientRect().top + scrollY)`);
    for (let u; (u = (Date.now() - start) / (end - start)) < 1; await sleep(16)) {
      await page.evaluate(`scrollTo({ top: ${u < 0.5 ? a + (b - a) * u * 2 : c + (d - c) * (u * 2 - 1)}, behavior: "instant" })`);
    }
  },
  // the pointer light, cursor and star at once
  all: async (page, end) => {
    await restartStar(page);
    await CASES.cursor(page, end);
  },
};

await withChrome({ headless: false, args: ["--disable-features=CalculateNativeWinOcclusion"] }, async (page) => {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1258, height: 581, deviceScaleFactor: 1, mobile: false });
  await page.send("Page.bringToFront");
  await page.send("Performance.enable");
  const busy = async () => (await page.send("Performance.getMetrics")).metrics.find((m) => m.name === "TaskDuration").value * 1000;
  for (const [name, run] of Object.entries(CASES).filter(([name]) => !ONLY || ONLY.includes(name))) {
    const ms = { on: [], off: [] };
    const fps = { on: [], off: [] };
    for (const side of Array(ROUNDS).fill(["on", "off", "off", "on"]).flat()) {
      await page.send("Page.navigate", { url: `${BASE}/?tier=1&bench${side === "off" ? `&fx=${{ all: "lamp,cursor,board,star", scenes: "about,card,route,quiet" }[name] ?? name}` : ""}` });
      if (!(await page.waitFor(`!!document.querySelector('.stage-canvas[data-ready="true"]') && !!window.__cityFps`, 30_000))) throw new Error("city never became ready");
      await sleep(2200);
      const from = await busy();
      const stats = page.evaluate(`__cityFps(${SECONDS})`);
      await run(page, Date.now() + SECONDS * 1000);
      const { fps: rate, frames } = await stats;
      ms[side].push((await busy() - from) / frames);
      fps[side].push(rate);
    }
    // middle, not mean: one busy moment on the laptop would swamp the difference
    const middle = (l) => { const s = [...l].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
    console.log(name, `on ${ms.on.map((n) => n.toFixed(2)).join(", ")} ms | off ${ms.off.map((n) => n.toFixed(2)).join(", ")} ms | cost ${(middle(ms.on) - middle(ms.off)).toFixed(2)} ms a frame | fps on ${fps.on.join(", ")}, off ${fps.off.join(", ")}`);
  }
});
