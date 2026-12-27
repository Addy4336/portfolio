// What each of the city's looks costs on this machine, for docs/baseline.md.
//   npm run build && npm run preview, then: node scripts/fx-cost.mjs [baseUrl] [tier] [live|load] [effects]
// "live" (about a minute) flips each effect on and off on the same page, over and over, so the
// laptop's own drift cancels out. "load" does the ones that need a fresh page for each switch.
// Costs are the median difference in GPU-complete frame time (__cityBench).
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
const TIER = process.argv[3] ?? "1";
const MODE = process.argv[4] ?? "live";
const VIEWS = [["hero", null], ["studio", '[data-cam="district-studio"]'], ["contact", "#contact"]];
const LIVE = (process.argv[5] ?? "windows,halo,glow,fog,cones,wake").split(",");
const LOAD = (process.argv[5] ?? "vignette,lamp").split(",");

if (MODE === "live" && LIVE.some((n) => ["vignette", "arrival", "lamp", "cursor", "board", "star"].includes(n))) throw new Error("those are read once per page: use load, or page-cost.mjs");

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const show = (n) => `${n >= 0 ? "+" : ""}${n.toFixed(2)} ms`;

await withChrome({ headless: false, args: ["--disable-features=CalculateNativeWinOcclusion"] }, async (page) => {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1258, height: 581, deviceScaleFactor: 1, mobile: false });
  await page.send("Page.bringToFront");
  const open = async (off) => {
    await page.send("Page.navigate", { url: `${BASE}/?tier=${TIER}&bench${off ? `&fx=${off}` : ""}` });
    if (!(await page.waitFor(`!!document.querySelector('.stage-canvas[data-ready="true"]') && !!window.__cityBench`, 30_000))) throw new Error("city never became ready");
    await sleep(2500);
    // the pointer over the city, so the visitor's light is on
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 900, y: 300, button: "none" });
  };
  const go = async (selector) => {
    if (!selector) return;
    await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)});
      window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + innerHeight * 0.3, behavior: "instant" }); })()`);
    await sleep(2500);
    // scrolling put the light out until the pointer moves again
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 905, y: 300, button: "none" });
    await sleep(600);
  };
  const bench = (frames) => page.evaluate(`window.__cityBench(${frames}).msPerFrame`);

  if (MODE === "live") {
    await open();
    for (const [view, selector] of VIEWS) {
      await go(selector);
      const diffs = Object.fromEntries([...LIVE, "all"].map((name) => [name, []]));
      for (let round = 0; round < 7; round++) {
        for (const name of Object.keys(diffs)) {
          const names = name === "all" ? LIVE : [name];
          // on-off, then off-on, so neither side always goes first
          const ms = {};
          for (const on of round % 2 ? [true, false] : [false, true]) {
            await page.evaluate(`new Promise((r) => { ${names.map((n) => `__cityFx.${n} = ${on};`).join(" ")} requestAnimationFrame(() => requestAnimationFrame(r)); })`);
            ms[on] = await bench(12);
          }
          await page.evaluate(names.map((n) => `__cityFx.${n} = true`).join(";"));
          diffs[name].push(ms.true - ms.false);
        }
      }
      console.log(view, Object.entries(diffs).map(([name, list]) => `${name} ${show(median(list))}`).join(" | "));
    }
  } else {
    const times = Object.fromEntries(["", ...LOAD].map((name) => [name, VIEWS.map(() => [])]));
    for (let round = 0; round < 3; round++) {
      for (const name of Object.keys(times)) {
        await open(name);
        for (const [i, [, selector]] of VIEWS.entries()) {
          await go(selector);
          times[name][i].push(await bench(60));
        }
      }
    }
    for (const [i, [view]] of VIEWS.entries()) {
      console.log(view, `everything on ${median(times[""][i]).toFixed(2)} ms |`, LOAD.map((name) => `${name} ${show(median(times[""][i]) - median(times[name][i]))}`).join(" | "));
    }
  }
});
