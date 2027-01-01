// Proves the page survives losing its 3D: every case must keep the text and end on the still backdrop.
//   node scripts/check-fallback.mjs [baseUrl]     (serve a build first: npm run preview)
import { mkdirSync, writeFileSync } from "node:fs";
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
const OUT = process.env.SHOTS_DIR || ".shots/fallback";
mkdirSync(OUT, { recursive: true });

const READY = `!!document.querySelector('.stage-canvas[data-ready="true"]')`;
const cases = [
  { name: "no-webgl-forced-tier2", args: ["--disable-3d-apis"], tier: "0" },
  {
    // The check in tier.ts passes, then the real renderer fails: the error boundary has to catch it.
    name: "renderer-fails",
    before: `let n = 0; const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...a) {
        return /webgl/.test(type) && n++ > 0 ? null : real.call(this, type, ...a); };`,
    tier: "0",
  },
  {
    name: "context-lost",
    ready: true,
    // The custom cursor hides the system one, so it has to go with the city.
    act: `document.documentElement.toggleAttribute("data-target-cursor", true); document.querySelector('.stage-canvas canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`,
    tier: "0",
  },
  {
    // Lost while the renderer is still starting.
    name: "context-lost-early",
    before: `let n = 0; const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...a) {
        const ctx = real.call(this, type, ...a);
        if (type === "webgl2" && n++ === 1) queueMicrotask(() => ctx.getExtension("WEBGL_lose_context").loseContext());
        return ctx; };`,
    tier: "0",
  },
  {
    name: "turned-off",
    ready: true,
    act: `document.querySelector("footer .city-off a").click()`,
    tier: "0",
    // The choice has to last on the next page, and the footer has to offer the way back.
    async then(page) {
      const tier = "document.documentElement.dataset.tier";
      await page.send("Page.navigate", { url: `${BASE}/work/interviewiq/` });
      const lasts = await page.waitFor(`location.pathname.startsWith("/work/") && ${tier} === "0"`, 10_000);
      await page.send("Page.navigate", { url: `${BASE}/` });
      const offered = await page.waitFor(`location.pathname === "/" && ${tier} === "0" && !!document.querySelector("footer .city-on")?.offsetHeight`, 10_000);
      await page.evaluate(`document.querySelector("footer .city-on a").click()`);
      return { lasts, offered, "back on": await page.waitFor(READY, 25_000) };
    },
  },
  // Control: nothing goes wrong, so the city must stay.
  { name: "healthy", ready: true, tier: "2" },
];

async function check(page, c) {
  const { identifier } = c.before ? await page.send("Page.addScriptToEvaluateOnNewDocument", { source: c.before }) : {};
  await page.send("Page.navigate", { url: `${BASE}/?tier=2` });
  if (c.ready && !(await page.waitFor(READY, 25_000))) return { ok: false, why: "city never became ready" };
  if (c.act) await page.evaluate(c.act);
  await page.waitFor(`document.documentElement.dataset.tier === "${c.tier}"`, 10_000);
  await sleep(1500);
  if (identifier) await page.send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
  const s = await page.evaluate(`({
    tier: document.documentElement.dataset.tier ?? null,
    sections: ["about", "experience", "work", "contact"].filter((id) => document.getElementById(id)?.innerText.trim()).length,
    canvas: !!document.querySelector(".stage-canvas canvas"),
    still: getComputedStyle(document.querySelector(".stage-backdrop") ?? document.body).backgroundImage.includes("/stills/"),
    status: document.querySelector("#main dl dd, dl dd")?.innerText ?? null,
    cursor: !!document.querySelector(".target-cursor") || document.documentElement.hasAttribute("data-target-cursor"),
    page: document.body.innerText.slice(0, 90).replace(/\\s+/g, " "),
  })`);
  const { data } = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${OUT}/${c.name}.png`, Buffer.from(data, "base64"));
  const fallback = c.tier === "0";
  const then = (await c.then?.(page)) ?? {};
  return { ok: Object.values(then).every(Boolean) && s.tier === c.tier && s.sections === 4 && s.canvas === !fallback && s.still === fallback && (s.status === "static view") === fallback && s.cursor === !fallback, ...s, ...then };
}

// The 3D cases share one browser and take turns: several at once starve a laptop and
// time out. Only the case with no WebGL is light enough to run beside them.
const only = (process.env.CASES ?? "").split(",").filter(Boolean);
const picked = cases.filter((c) => !only.length || only.includes(c.name));
const runs = await Promise.allSettled([picked.filter((c) => c.args), picked.filter((c) => !c.args)].filter((g) => g.length).map((group) =>
  withChrome({ args: group[0].args }, async (page) => {
    for (const c of group) {
      const { ok, ...rest } = await check(page, c).catch((e) => ({ ok: false, why: e.message }));
      console.log(ok ? "PASS" : "FAIL", c.name, JSON.stringify(rest));
      if (!ok) process.exitCode = 1;
    }
  }),
));
// Settled, not all: if one browser fails to start, the other must still be closed.
for (const r of runs) if (r.status === "rejected") { console.log("FAIL", r.reason.message); process.exitCode = 1; }
