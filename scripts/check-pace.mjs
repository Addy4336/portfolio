// Proves the city slows itself down when it should: a phone at rest draws 30 frames a second, a hidden tab draws
// none, a slow device gives up sharpness and remembers it, and a browser capped at 30 fps loses nothing. A rest
// must not stop the city's clock or make it forget what it learned.
//   node scripts/check-pace.mjs [baseUrl]     (serve a build first: npm run preview)
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
const URL = `${BASE}/?tier=1`;

const check = (name, ok, info) => {
  console.log(ok ? "PASS" : "FAIL", name, info);
  if (!ok) process.exitCode = 1;
};

// The last step of a frame draws one triangle over the screen, so counting those counts frames.
// __slow(canvas) is how many ms a pretend device needs for a frame.
const SPY = `
  window.__frames = 0;
  const draw = WebGL2RenderingContext.prototype.drawArrays;
  WebGL2RenderingContext.prototype.drawArrays = function (mode, first, count) {
    if (count === 3) {
      window.__frames++;
      for (const end = performance.now() + (window.__slow?.(this.canvas) ?? 0); performance.now() < end; );
    }
    return draw.call(this, mode, first, count);
  };
`;

await withChrome({ width: 390, height: 844, args: ["--hide-scrollbars"] }, async ({ send, evaluate, waitFor }) => {
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  let slow = await send("Page.addScriptToEvaluateOnNewDocument", { source: SPY });
  const open = async (device = "() => 0", query = "") => {
    await send("Page.removeScriptToEvaluateOnNewDocument", slow);
    slow = await send("Page.addScriptToEvaluateOnNewDocument", { source: `${SPY} window.__slow = ${device};` });
    await send("Page.navigate", { url: URL + query });
    if (!(await waitFor(`!!document.querySelector('.stage-canvas[data-ready="true"]')`, 30_000))) throw new Error("The city never started.");
  };
  const fps = (seconds = 2) =>
    evaluate(`new Promise((done) => { const f = __frames, t = performance.now(); setTimeout(() => done(Math.round((__frames - f) * 1000 / (performance.now() - t))), ${seconds * 1000}); })`);
  const sharpness = () => evaluate(`document.querySelector(".stage-canvas canvas, canvas").width / innerWidth`);
  const remembered = () => evaluate(`localStorage.getItem("city-level-1-6")`);
  const tap = async () => {
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 700 }] });
    await send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] }); // cancelled, so it presses nothing
  };

  await open("() => 0", "&bench"); // for the clock
  await sleep(2500);
  await tap();
  const clock = () => evaluate("__cityCamera().time");
  const from = { city: await clock(), wall: Date.now() };
  const busy = await fps();
  await sleep(9000);
  const resting = await fps();
  await tap();
  await sleep(300);
  const again = await fps();
  check("a phone rests at 30 fps after 10 quiet seconds and wakes on a touch", busy > 50 && resting > 25 && resting < 33 && again > 50, { busy, resting, again });
  const ran = { city: (await clock()) - from.city, wall: (Date.now() - from.wall) / 1000 };
  check("the city's clock runs on through a rest, so nothing in it freezes", Math.abs(ran.city - ran.wall) < 1, ran);
  check("a good phone is drawn at 1.5 pixels to one", (await sharpness()) === 1.5, { sharpness: await sharpness() });

  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  await sleep(500);
  const hidden = await evaluate("document.hidden");
  const inBackground = hidden ? await fps(1.5) : null;
  await send("Target.closeTarget", { targetId });
  check("a hidden tab draws nothing", hidden && inBackground === 0, { hidden, inBackground });

  // 42 ms a frame at full sharpness, less with fewer pixels: 24 fps, 34, then 53
  await open(`(c) => 42 * (c.width * c.height) / (585 * 1266)`);
  for (let i = 0; i < 6; i++) { await tap(); await sleep(2000); }
  const settled = [await sharpness(), await remembered()];
  await open(`(c) => 42 * (c.width * c.height) / (585 * 1266)`);
  check("a slow phone gives up sharpness until it keeps up", settled[0] === 1 && settled[1] === "2", { sharpness: settled[0], level: settled[1] });
  check("and starts there next time", (await sharpness()) === 1, { sharpness: await sharpness() });

  await evaluate("localStorage.clear()");
  await open(`() => 31`);
  const seen = [];
  for (let i = 0; i < 6; i++) { await tap(); await sleep(1900); seen.push(await sharpness()); }
  check("a browser held at 30 fps gets its sharpness back", seen.at(-1) === 1.5, { seen });
  await sleep(11_000); // a rest
  const rested = [];
  for (let i = 0; i < 4; i++) { await tap(); await sleep(1900); rested.push(await sharpness()); }
  check("and isn't tested all over again after a rest", rested.every((s) => s === 1.5), { rested });
});
