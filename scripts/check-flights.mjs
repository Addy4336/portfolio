// Do flights land where scrolling lands, and does the visitor's own input take over without a jump?
//   npm run build && npm run preview, then: node scripts/check-flights.mjs [baseUrl]
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
let failed = 0;
const check = (ok, what) => {
  console.log(ok ? "PASS" : "FAIL", what);
  if (!ok) failed = 1;
};
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

await withChrome({ headless: false, args: ["--disable-features=CalculateNativeWinOcclusion"] }, async (page) => {
  const open = async (reduced) => {
    await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }] });
    await page.send("Page.navigate", { url: `${BASE}/?tier=1&bench` });
    if (!(await page.waitFor(`document.querySelector('.stage-canvas')?.dataset.ready === "true" && !!window.__cityCamera`, 30_000))) throw new Error("city never became ready");
    await sleep(3000);
    // Records the camera on every frame: [ms, position, scrollY, flying, scene time]
    await page.evaluate(`(() => { window.__log = []; const step = () => { const c = __cityCamera(); __log.push([performance.now(), c.position, scrollY, c.flying, c.time]); requestAnimationFrame(step); }; step(); })()`);
  };
  const mouse = (type, x, y, extra = {}) => page.send("Input.dispatchMouseEvent", { type, x, y, button: "none", ...extra });
  // Clicks the first point of the city that offers this place.
  const clickPlace = async (title) => {
    for (let y = 90; y < 560; y += 14) for (let x = 1240; x > 620; x -= 20) {
      await mouse("mouseMoved", x, y);
      await sleep(18);
      if ((await page.evaluate(`document.documentElement.dataset.cityHover !== undefined ? document.querySelector("#city-hover [data-t]").textContent : ""`)) !== title) continue;
      await page.evaluate("__log.length = 0");
      await mouse("mousePressed", x, y, { button: "left", clickCount: 1 });
      await mouse("mouseReleased", x, y, { button: "left", clickCount: 1 });
      return;
    }
    throw new Error(`nothing in the city offers "${title}"`);
  };
  const camera = () => page.evaluate("__cityCamera().position");
  const park = async () => { await mouse("mouseMoved", 629, 290); await sleep(1500); };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1258, height: 581, deviceScaleFactor: 1, mobile: false });
  await open(false);
  await clickPlace("InterviewIQ");
  await sleep(3000);
  const log = await page.evaluate("__log");
  const flying = log.filter((f) => f[3]);
  const seconds = (flying.at(-1)[0] - flying[0][0]) / 1000;
  check(flying.length > 0 && seconds <= 2, `a click flies there in ${seconds.toFixed(2)} s (2 or less)`);
  await park();
  const flown = await camera();
  const y = await page.evaluate("scrollY");
  await page.evaluate("window.scrollTo({ top: 0, behavior: 'instant' })");
  await sleep(2500);
  await page.evaluate(`window.scrollTo({ top: ${y}, behavior: 'instant' })`);
  await sleep(3500);
  const scrolled = await camera();
  check(dist(flown, scrolled) < 0.5, `flying and scrolling end on the same view (${dist(flown, scrolled).toFixed(2)} apart, idle drift included)`);

  for (const [name, act] of [
    ["the wheel", () => mouse("mouseWheel", 629, 290, { deltaX: 0, deltaY: 100 })],
    ["a key", () => page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 })],
  ]) {
    await page.evaluate("window.scrollTo({ top: 0, behavior: 'instant' })");
    await sleep(3000);
    await clickPlace("InterviewIQ");
    await sleep(700);
    await page.evaluate(`window.__input = 0; for (const t of ["wheel", "keydown"]) addEventListener(t, () => { __input ||= performance.now(); }, { once: true, capture: true })`);
    await act();
    if (!(await page.waitFor("__input > 0", 5000))) throw new Error(`${name} never reached the page`);
    await sleep(1200);
    const [frames, at] = await page.evaluate("[__log, __input]");
    const after = frames.findIndex((f) => f[0] > at);
    // By the scene's clock, which is what the camera moves by: a late frame isn't mistaken for a jump.
    const speed = (i) => (frames[i][4] > frames[i - 1][4] ? (dist(frames[i][1], frames[i - 1][1]) / (frames[i][4] - frames[i - 1][4])) : 0);
    const before = Math.max(speed(after - 1), speed(after - 2));
    // a jump would show in the first tenth of a second; after that it builds up on purpose
    let worst = 0;
    for (let i = after; frames[i][4] - frames[after - 1][4] < 0.1; i++) worst = Math.max(worst, speed(i));
    check(!frames[after + 1][3], `${name} stops the flight within a frame`);
    check(worst < Math.max(before * 1.2, 8.5), `${name} takes over without a jump (camera speed ${before.toFixed(1)} before, ${worst.toFixed(1)} after, units a second)`);
    const rest = frames.at(-1)[2] - frames[after][2];
    check(rest < 400, `${name}: the page stops heading for the old target (moved ${Math.round(rest)} px)`);
  }

  await open(true);
  await clickPlace("InterviewIQ");
  await sleep(1500);
  const still = await page.evaluate("__log");
  check(!still.some((f) => f[3]), "reduced motion: no flight");
  const places = new Set(still.map((f) => f[1].map((v) => v.toFixed(2)).join()));
  check(places.size <= 2, `reduced motion: the camera cuts (${places.size} positions seen)`);
  await page.evaluate("__log.length = 0; document.querySelector('#pipeline').scrollIntoView({ behavior: 'instant' }); scrollBy({ top: innerHeight, behavior: 'instant' })");
  await sleep(1000);
  const low = Math.min(...(await page.evaluate("__log")).slice(-10).map((f) => f[1][1]));
  check(low > 10, `reduced motion: "How I build" keeps the map view (camera height ${low.toFixed(1)})`);
});
process.exit(failed);
