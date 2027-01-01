// Real frame rates and render cost on this machine, for docs/baseline.md.
//   npm run build && npm run preview, then: node scripts/measure.mjs [baseUrl] [tiers, e.g. 1,2]
// Opens a visible Chrome window: hidden tabs don't draw real frames. Leave it in front while it runs.
// HEADLESS=1 needs no window or screen. It uses the same graphics chip, but skips showing the frames on a screen.
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
const TIERS = (process.argv[3] ?? "1,2").split(",");
const VIEWS = [["hero", null], ["studio", '[data-cam="district-studio"]'], ["contact", "#contact"]];

await withChrome({ headless: !!process.env.HEADLESS, args: ["--disable-features=CalculateNativeWinOcclusion"] }, async (page) => {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1258, height: 581, deviceScaleFactor: 1, mobile: false });
  await page.send("Page.bringToFront");
  for (const tier of TIERS) {
    await page.send("Page.navigate", { url: `${BASE}/?tier=${tier}&bench` });
    if (!(await page.waitFor(`!!document.querySelector('.stage-canvas[data-ready="true"]')`, 30_000))) throw new Error("city never became ready");
    await sleep(3000); // let the boot animation finish
    for (const [name, selector] of VIEWS) {
      if (selector) {
        await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)});
          window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + innerHeight * 0.3, behavior: "instant" }); })()`);
        await sleep(3000);
      }
      if (await page.evaluate("document.hidden")) throw new Error("The Chrome window is hidden, so it draws nothing. Keep it open and the screen on, then run this again.");
      const fps = await page.evaluate("window.__cityFps(5)");
      const scene = await page.evaluate("window.__cityBench(60)");
      const full = await page.evaluate("(() => { try { return window.__cityBench(60, { effects: true }); } catch { return null; } })()");
      console.log(JSON.stringify({ tier, view: name, ...fps, sceneMs: scene.msPerFrame, effectsMs: full?.msPerFrame ?? null, drawCalls: scene.drawCalls, triangles: scene.triangles, drawCallsWithEffects: full?.drawCalls ?? null, dpr: await page.evaluate("document.querySelector('.stage-canvas canvas').width / innerWidth") }));
    }
  }
});
