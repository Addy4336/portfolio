// Checks the four GSAP scroll scenes: they play, they change no section's height, they leave nothing behind
// when the page changes, and neither tier 0 nor reduced motion ever downloads them.
//   node scripts/check-scenes.mjs [baseUrl]     (serve a build first: npm run preview)
// SHOTS=folder also saves before/during/after pictures of each scene.
import { mkdirSync, writeFileSync } from "node:fs";
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(ok ? "PASS" : "FAIL", name, detail);
};
const HEIGHTS = `[...document.querySelectorAll("section, footer")].map((s) => s.offsetHeight).join()`;
// what each scene moves: windows lit, route drawn, first card's tab offset, quiet veil
const STATE = `(() => {
  const o = (s) => [...document.querySelectorAll(s)].reduce((n, e) => n + +getComputedStyle(e).opacity, 0);
  const m = (s) => new DOMMatrix(getComputedStyle(document.querySelector(s)).transform);
  return { about: o("[data-window]"), windows: document.querySelectorAll("[data-window]").length, route: m("[data-route]").d, stops: o("[data-stop]"), card: m("[data-part=tab]").f, quiet: o("[data-quiet]") };
})()`;

await withChrome({ args: ["--hide-scrollbars"] }, async ({ send, evaluate, waitFor, on }) => {
  const errors = [];
  let scripts = [];
  on((m) => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value).join(" "));
    if (m.method === "Network.responseReceived" && m.params.type === "Script") scripts.push(m.params.requestId);
  });
  await send("Network.enable");
  const open = async (query, width, height) => {
    const mobile = width < 768;
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
    await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
    scripts = [];
    await send("Page.navigate", { url: `${BASE}/?bench&${query}` });
    await sleep(500);
  };
  const ready = () => waitFor(`document.querySelector(".stage-canvas")?.dataset.ready === "true" && !!window.__triggers`, 40_000);
  const go = (selector, f) => evaluate(`scrollTo({ top: document.querySelector("${selector}").getBoundingClientRect().top + scrollY + ${f} * innerHeight, behavior: "instant" })`);
  const snap = async (name) => {
    if (!SHOTS) return;
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(`${SHOTS}/${name}.png`, Buffer.from(data, "base64"));
  };
  const usesGsap = async () => {
    for (const requestId of scripts) {
      const body = await send("Network.getResponseBody", { requestId }).catch(() => null);
      if (body?.body.includes("ScrollTrigger")) return true;
    }
    return false;
  };

  for (const [width, height] of [[1258, 581], [390, 844]]) {
    const size = `${width}x${height}`;
    const phone = width < 768;
    await open("tier=1&fx=about,card,route,quiet", width, height);
    check(`${size} city ready, scenes off`, await ready());
    await sleep(1500);
    const without = await evaluate(HEIGHTS);
    await open("tier=1", width, height);
    check(`${size} city ready, scenes on`, await ready());
    await sleep(1500);
    const withScenes = await evaluate(HEIGHTS);
    check(`${size} section heights`, without === withScenes, `\n  off ${without}\n  on  ${withScenes}`);

    const at = async (name, selector, f, wait = 900) => {
      await go(selector, f);
      await sleep(wait);
      const state = await evaluate(STATE);
      await snap(`${width}-${name}`);
      return state;
    };
    const first = await at("about-1before", "#about", phone ? -0.3 : 0.9);
    const mid = await at("about-2during", phone ? "[data-window]" : "#about", phone ? -0.7 : 1.24, phone ? 400 : 900);
    const lit = await at("about-3after", phone ? "[data-window]" : "#about", phone ? -0.6 : 1.39, 1800);
    check(`${size} about lights its windows`, first.about === 0 && mid.about > 0 && mid.about < mid.windows && lit.about === lit.windows, `${first.about} > ${mid.about.toFixed(1)} > ${lit.about} of ${lit.windows}`);

    const r1 = await at("route-1before", "#experience", -0.8);
    const r2 = await at("route-2during", phone ? "[data-route]" : "#experience", phone ? -0.6 : 0, phone ? 500 : 900);
    const r3 = await at("route-3after", "#pipeline", phone ? -0.8 : -0.3, 1500);
    check(`${size} the route draws itself`, r1.route === 0 && r2.route > 0 && r2.route < 1 && r3.route === 1 && r3.stops > r2.stops, `${r1.route} > ${r2.route.toFixed(2)} > ${r3.route}, stops ${r3.stops}`);

    await go("#district-studio", -0.4);
    await sleep(60);
    const c1 = await evaluate(STATE);
    await snap(`${width}-card-1before`);
    await go("#district-studio", 0.02);
    let c2 = c1;
    for (const end = Date.now() + 1500; Date.now() < end && c2.card === c1.card; ) c2 = await evaluate(STATE);
    await snap(`${width}-card-2during`);
    const from = Date.now();
    let c3 = c2;
    while (Date.now() - from < 2000 && (c3 = await evaluate(STATE)).card !== 0);
    await snap(`${width}-card-3after`);
    check(`${size} the card assembles once`, c1.card < -10 && c3.card === 0, `tab ${c1.card} > ${c2.card.toFixed(1)} > ${c3.card}`);
    await go("#district-studio", -0.9);
    await sleep(500);
    check(`${size} and stays assembled`, (await evaluate(STATE)).card === 0);

    const q1 = await at("quiet-1before", "#contact", -0.7);
    const q2 = await at("quiet-2during", "#contact", -0.2, phone ? 500 : 900);
    const q3 = await at("quiet-3after", "#contact", 0.1, 1600);
    check(`${size} contact goes quiet`, q1.quiet === 0 && q2.quiet > 0 && q2.quiet < 1 && q3.quiet > 0.95, `${q1.quiet} > ${q2.quiet.toFixed(2)} > ${q3.quiet.toFixed(2)}`);
  }

  // Leaving the page and coming back.
  await open("tier=1", 1258, 581);
  await ready();
  await sleep(500);
  const before = await evaluate("__triggers()");
  for (let i = 0; i < 2; i++) {
    await evaluate(`document.querySelector('a[href="/quick/"]').click()`);
    await waitFor(`location.pathname === "/quick/" && !!document.querySelector(".quick-page")`);
    await sleep(500);
    check("no scroll triggers left on /quick/", (await evaluate("__triggers()")) === 0);
    await evaluate("history.back()");
    await waitFor(`location.pathname === "/" && !!document.querySelector("#about")`);
    await sleep(800);
    const again = await evaluate("__triggers()");
    check("the same triggers after coming back", again === before && before > 0, `${before} > ${again}`);
  }
  // The wheel still glides: Lenis is running on GSAP's clock.
  await evaluate("scrollTo({ top: 0, behavior: 'instant' })");
  await sleep(300);
  await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 600, y: 300, deltaX: 0, deltaY: 400 });
  await sleep(120);
  const early = await evaluate("scrollY");
  await sleep(1500);
  const late = await evaluate("scrollY");
  check("the wheel glides", early > 0 && early < late && late === 400, `${early} > ${late}`);

  check("GSAP arrives at tier 1", await usesGsap());
  for (const [name, query, reduced] of [["tier 0", "tier=0", false], ["reduced motion", "tier=1", true]]) {
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }] });
    for (const [width, height] of [[1258, 581], [390, 844]]) {
      await open(query, width, height);
      await sleep(4000);
      // the live transcript shows its words as you scroll, with or without GSAP: read it at its end
      await go("#about", width < 768 ? 0 : 1.39);
      await sleep(700);
      const hidden = await evaluate(`[...document.querySelectorAll("#about [data-w], #experience h3, #experience li, [data-card] h3, [data-card] a, #contact p")].filter((e) => { for (let n = e; n; n = n.parentElement) if (getComputedStyle(n).opacity !== "1") return true; }).length`);
      check(`${name} ${width}: no GSAP, no hidden text`, !(await usesGsap()) && hidden === 0, `${hidden} hidden`);
      for (const [shot, selector, f] of [["about", "#about", phoneF(width)], ["route", "#experience", 0], ["card", "#district-studio", 0], ["quiet", "#contact", 0.1]]) {
        if (!SHOTS) break;
        await go(selector, f);
        await sleep(500);
        await snap(`${width}-${reduced ? "reduced" : "tier0"}-${shot}`);
      }
    }
  }
  check("no errors in the console", errors.length === 0, errors.join("\n").slice(0, 600));
});
function phoneF(width) {
  return width < 768 ? 0.4 : 0.9;
}
process.exitCode = failed ? 1 : 0;
