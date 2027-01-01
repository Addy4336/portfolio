// Proves phones see the city: short project cards, and a "More" control that works by keyboard.
//   node scripts/check-phones.mjs [baseUrl]     (serve a build first: npm run preview)
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
const KEYS = { Tab: { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 }, Enter: { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" } };

const report = (name, checks, info) => {
  const failed = Object.keys(checks).filter((k) => !checks[k]);
  console.log(failed.length ? "FAIL" : "PASS", name, JSON.stringify(info), failed.join(", "));
  if (failed.length) process.exitCode = 1;
};

await withChrome({ args: ["--hide-scrollbars"] }, async ({ send, evaluate }) => {
  const press = async (k) => {
    for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, ...KEYS[k] });
    await sleep(250);
  };
  const open = async (width, height, mobile) => {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
    await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
    await send("Page.navigate", { url: `${BASE}/?tier=0` });
    await sleep(2500);
  };
  const focused = () => evaluate("document.activeElement.innerText.trim().split(/\\s+/)[0]");

  for (const [w, h] of [[390, 844], [360, 740]]) {
    for (const id of ["studio", "estate", "lab", "exchange", "park"]) {
      await open(w, h, true);
      // state of the section, its card and the text behind "More"
      const state = () => evaluate(`(() => {
        const s = document.getElementById("district-${id}"), a = s.querySelector("article"), r = a.getBoundingClientRect();
        const header = document.querySelector("header").getBoundingClientRect().bottom, box = s.getBoundingClientRect();
        return { header, top: r.top, height: Math.round(r.height), free: Math.round(100 * (r.top - header) / (innerHeight - header)),
          details: !!a.querySelector('[aria-label="Stack"]').getClientRects().length,
          cam: (innerHeight / 2 - box.top) / box.height, hold: Number(s.dataset.camHold),
          nested: [...a.querySelectorAll("*")].some((e) => /auto|scroll/.test(getComputedStyle(e).overflowY)) };
      })()`);
      const scrollTo = (y) => evaluate(`window.scrollTo(0, document.getElementById("district-${id}").getBoundingClientRect().top + scrollY + ${y})`);
      const expanded = async () => {
        const { result } = await send("Runtime.evaluate", { expression: `document.querySelector("#district-${id} summary")` });
        if (!result.objectId) return {};
        const { nodes } = await send("Accessibility.getPartialAXTree", { objectId: result.objectId, fetchRelatives: false });
        return { name: nodes[0].name?.value, value: nodes[0].properties.find((p) => p.name === "expanded")?.value.value };
      };
      await scrollTo(0);
      await sleep(300);
      const closed = await state();
      const before = await expanded();

      await evaluate(`document.querySelector("#district-${id} article a").focus({ preventScroll: true })`);
      const stops = [];
      while (stops.length < 4 && stops.at(-1) !== "More") { await press("Tab"); stops.push(await focused()); }
      await press("Enter");
      const opened = await state();
      const after = await expanded();
      const hasCode = await evaluate(`!!document.querySelector('#district-${id} a[href*="github"]')`);
      if (hasCode) { await press("Tab"); stops.push(await focused()); }
      const bottom = await evaluate(`(() => { const a = document.querySelector("#district-${id} article"); a.scrollIntoView({ block: "end" }); return a.getBoundingClientRect().bottom <= innerHeight + 1; })()`);

      // opened late, with the card already scrolled most of the way up
      await evaluate(`document.querySelector("#district-${id} details")?.removeAttribute("open")`);
      await scrollTo(h * 0.7);
      await sleep(300);
      await evaluate(`document.querySelector("#district-${id} summary")?.click()`);
      await sleep(300);
      const late = await state();

      report(`${id} ${w}x${h}`, {
        "45% free": closed.free >= 45,
        "closed at first": !closed.details && before.value === false,
        "opens by keyboard": opened.details && after.value === true && opened.top >= opened.header,
        "code link reachable": !hasCode || stops.at(-1) === "Code",
        "end reachable, no nested scroll": bottom && !opened.nested,
        "camera shot holds": opened.cam < opened.hold && late.cam < late.hold,
        "late open keeps the card top in view": late.top >= late.header,
      }, { closed: closed.height, free: closed.free, opened: opened.height, names: [before.name, after.name], tabs: stops, cam: [closed.cam, opened.cam, late.cam].map((n) => +n.toFixed(2)) });
    }
  }

  await open(1440, 900, false);
  const d = await evaluate(`({ more: [...document.querySelectorAll("article summary")].some((e) => e.getClientRects().length),
    details: [...document.querySelectorAll('article [aria-label="Stack"]')].filter((e) => e.getClientRects().length).length })`);
  report("desktop shows everything", { "no More control": !d.more, "all details": d.details === 5 }, d);

  // A small laptop: each case file, tab included, sits clear of the header and the bottom edge.
  await open(1258, 581, false);
  const gaps = await evaluate(`["studio", "estate", "lab", "exchange", "park"].map((id) => { const s = document.getElementById("district-" + id);
    window.scrollTo({ top: s.offsetTop + s.offsetParent.getBoundingClientRect().top + scrollY + 40, behavior: "instant" });
    const r = s.querySelector("article").getBoundingClientRect(); return [r.top - document.querySelector("header").getBoundingClientRect().bottom, innerHeight - r.bottom].map(Math.round); })`);
  report("case files fit 1258x581", { fits: gaps.flat().every((g) => g >= 0) }, gaps);

  // With the city running on a phone: one canvas, and no custom cursor.
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await send("Page.navigate", { url: `${BASE}/?tier=1` });
  await sleep(7000);
  const city = await evaluate(`({ ready: document.querySelector(".stage-canvas")?.dataset.ready, canvases: document.querySelectorAll("canvas").length, cursor: !!document.querySelector(".target-cursor") })`);
  report("phone city", { "one canvas": city.ready === "true" && city.canvases === 1, "no custom cursor": !city.cursor }, city);
});
