// Proves that opening a case study from its card grows the project's billboard into the picture at the top of the page,
// and that nothing grows where it is switched off.
//   node scripts/check-grow.mjs [baseUrl]     (serve a build first)
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
const SIZES = [[1440, 900], [1258, 581]];
// Where each billboard and name sign stands (Districts.tsx, EstateLive.tsx, ExchangeLive.tsx), written out here so the check doesn't lean on the code it checks.
const BOARDS = [
  { slug: "interviewiq", key: "studio", block: [4, -4], at: [-0.15, 1.58, -0.32], width: 1.3, aspect: 1904 / 880, sign: [0, 2.25, 0] },
  { slug: "nexstate", key: "estate", block: [-4, -4], at: [1, 1.5, 0.82], width: 0.95, aspect: 560 / 418, sign: [-0.1, 2.25, 0.2] },
  { slug: "vaanidesk", key: "exchange", block: [-4, 4], at: [0.05, 1.53, 0.1], width: 1.15, aspect: 16 / 9, sign: [0, 2.2, 0.1] },
];

const report = (name, checks, info) => {
  const failed = Object.keys(checks).filter((k) => !checks[k]);
  console.log(failed.length ? "FAIL" : "PASS", name, JSON.stringify(info), failed.join(", "));
  if (failed.length) process.exitCode = 1;
};

/** A point of a district, in the world: districts are turned so that local −z faces away from HQ. */
const world = ({ block: [cx, cz] }, [x, y, z]) => {
  const a = Math.atan2(-cx, -cz);
  return [cx + x * Math.cos(a) + z * Math.sin(a), y, cz - x * Math.sin(a) + z * Math.cos(a)];
};
/** The billboard faces local −z, so its left edge is at +x. `rim` widens it. */
const corners = (b, rim = 0) => {
  const [w, h] = [b.width / 2 + rim, b.width / b.aspect / 2 + rim];
  return [[w, h], [-w, h], [-w, -h], [w, -h]].map(([x, y]) => world(b, [b.at[0] + x, b.at[1] + y, b.at[2] - 0.01]));
};
const toScreen = (m, [w, h]) => ([x, y, z]) => {
  const d = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / d + 1) * w / 2, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / d) * h / 2];
};
/** The top and bottom of a name sign on screen. It always faces the camera (Sign.tsx: 1.4 wide, 512 x 160). */
const signSpan = (m, [w, h], p) => {
  const y = toScreen(m, [w, h])(p)[1];
  const half = (1.4 * 160 / 512 / 2) * h / (2 * Math.tan(Math.PI / 9) * (m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]));
  return [y - half, y + half];
};
const apart = (a, b) => Math.max(...a.map(([x, y], i) => Math.hypot(x - b[i][0], y - b[i][1])));
const box = (points) => [Math.min, Math.max].flatMap((f) => [0, 1].map((i) => f(...points.map((p) => p[i]))));

/** In the page: notes every frame from now on: the overlay's corners, the camera and the hero picture. */
const record = () => {
  const log = (window.__grow = { frames: [], shift: 0, clicked: 0 });
  document.addEventListener("click", () => (log.clicked = performance.now()), { capture: true, once: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (log.clicked && !e.hadRecentInput) log.shift += e.value; })).observe({ type: "layout-shift" });
  const step = () => {
    if (window.__grow !== log) return;
    const el = document.querySelector("[data-grow]");
    const hero = document.querySelector("[data-hero-shot]");
    const r = hero?.getBoundingClientRect();
    log.frames.push({
      t: performance.now() - log.clicked,
      grow: el && [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => [x * parseFloat(el.style.width), y * parseFloat(el.style.height)]).map(([x, y]) => {
        const p = new DOMMatrix(el.style.transform).transformPoint({ x, y });
        return [p.x / p.w, p.y / p.w];
      }),
      view: window.__cityCamera?.().view,
      hero: r && [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]],
      shown: !!hero && hero.naturalWidth > 0 && getComputedStyle(hero).opacity === "1",
    });
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

await withChrome({ args: ["--hide-scrollbars"] }, async ({ send, evaluate, waitFor }) => {
  const open = async (query, tier) => {
    await send("Page.navigate", { url: `${BASE}/?${query}` });
    const up = await waitFor(`document.documentElement.dataset.tier === "${tier}" && (${tier} === 0 || !!document.querySelector('.stage-canvas[data-ready="true"]'))`, 40_000);
    if (!up) throw new Error(`The page did not start with ?${query}`);
  };
  /** Scrolls to a card, lets the camera arrive, clicks its link and returns what was seen. */
  const press = async (slug, key, { settle = 1500, during } = {}) => {
    await waitFor(`!!document.querySelector('[data-cam="district-${key}"]')`);
    await evaluate(`document.querySelector('[data-cam="district-${key}"]').scrollIntoView({ behavior: "instant" })`);
    await sleep(settle);
    const link = `document.querySelector('[data-cam="district-${key}"] a[href="/work/${slug}/"]')`;
    if (await evaluate(`${link}.getBoundingClientRect().bottom > innerHeight - 80`)) {
      await evaluate(`${link}.scrollIntoView({ block: "center", behavior: "instant" })`);
      await sleep(settle);
    }
    await evaluate(`(${record})()`);
    const at = await evaluate(`(() => { const a = ${link}; const r = a.getBoundingClientRect();
      const p = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; return a.contains(document.elementFromPoint(p.x, p.y)) ? p : null; })()`);
    if (!at) throw new Error(`The link to ${slug} can't be clicked`);
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
    for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, ...at, button: "left", clickCount: 1 });
    const stopped = during && (await evaluate(`new Promise((done) => { const wait = () => {
      if (!document.querySelector("[data-grow]") || !document.querySelector("[data-hero-shot]")) return requestAnimationFrame(wait);
      ${during}; setTimeout(() => { const h = document.querySelector("[data-hero-shot]"); done({ gone: !document.querySelector("[data-grow]"), clean: !h || h.style.opacity === "" }); }, 120);
    }; wait(); setTimeout(() => done({}), 3000); })`));
    await sleep(700);
    await waitFor(`getComputedStyle(document.querySelector("[data-hero-shot]")).opacity === "1" && !document.querySelector("[data-grow]")`, during ? 1 : 1500);
    await sleep(600); // the camera comes to rest
    const seen = await evaluate("window.__grow");
    return { ...seen, stopped, frames: seen.frames.filter((f) => f.t >= 0 && seen.clicked), arrived: await evaluate(`location.pathname === "/work/${slug}/"`) };
  };
  const off = async (name) => {
    const { frames, arrived } = await press("interviewiq", "studio", { settle: 800 });
    report(`${name}: off`, { "the page opens": arrived, "nothing grows": frames.length > 0 && !frames.some((f) => f.grow), "picture shows": !!frames.at(-1)?.shown }, { frames: frames.length });
  };

  await send("Emulation.setDeviceMetricsOverride", { width: SIZES[0][0], height: SIZES[0][1], deviceScaleFactor: 1, mobile: false });
  await open("tier=1&bench", 1);
  for (const size of SIZES) {
    await send("Emulation.setDeviceMetricsOverride", { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false });
    await sleep(1000);
    for (const b of BOARDS) {
      const { frames, shift, arrived } = await press(b.slug, b.key);
      const grown = frames.filter((f) => f.grow);
      const last = frames.at(-1);
      const first = grown.length ? apart(grown[0].grow, corners(b).map(toScreen(grown[0].view, size))) : Infinity;
      const swap = grown.findIndex((f) => f.hero); // the page has changed
      const jump = swap > 0 ? apart(grown[swap].grow, grown[swap - 1].grow) : Infinity;
      const landing = grown.at(-1)?.hero ? apart(grown.at(-1).grow, grown.at(-1).hero) : Infinity;
      const done = frames.find((f) => f.shown && !f.grow && f.t > (grown.at(-1)?.t ?? Infinity))?.t ?? Infinity;
      const view = await evaluate("window.__cityCamera().view");
      const screen = box(corners(b, 0.04).map(toScreen(view, size)));
      const pic = last.hero && box(last.hero);
      const sign = signSpan(view, size, world(b, b.sign));
      const header = await evaluate(`document.querySelector("header").getBoundingClientRect().bottom`);
      report(`${b.slug} ${size.join("x")}`, {
        "the page opens": arrived,
        "starts on the billboard": first < 3,
        "no jump when the page changes": jump < 3,
        "ends on the picture": landing < 1,
        "done within 2 s": done < 2000 && last.shown && !last.grow,
        "layout shift": shift < 0.02,
        "billboard behind the picture": !!pic && screen[0] >= pic[0] && screen[1] >= pic[1] && screen[2] <= pic[2] && screen[3] <= pic[3],
        // above it (its border may tuck under, its words may not), or wholly behind it where the page leaves no room above
        "name sign above the picture": !!pic && (pic[1] - header < 60 ? sign[0] >= pic[1] && sign[1] <= pic[3] : sign[0] >= header - 6 && sign[1] <= pic[1] + 10),
      }, { first: +first.toFixed(2), jump: +jump.toFixed(2), landing: +landing.toFixed(2), done: Math.round(done), frames: grown.length, shift: +shift.toFixed(4), billboard: screen.map(Math.round), picture: pic?.map(Math.round), sign: [...sign, header].map(Math.round) });
      await evaluate("history.back()");
    }
    if (size === SIZES[0]) {
      const { frames, arrived } = await press("policydrift", "lab", { settle: 800 });
      await evaluate("history.back()");
      report("policydrift has no billboard", { "the page opens": arrived, "nothing grows": frames.length > 0 && !frames.some((f) => f.grow) }, { frames: frames.length });
      for (const [name, during] of [["a key", `dispatchEvent(new KeyboardEvent("keydown", { key: "a" }))`], ["Back", "history.back()"]]) {
        const { stopped } = await press("interviewiq", "studio", { settle: 800, during });
        report(`${name} during the growth`, { "overlay gone": stopped.gone, "picture untouched": stopped.clean }, {});
        if (name !== "Back") await evaluate("history.back()");
      }
      await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
      await off("reduced motion");
      await send("Emulation.setEmulatedMedia", { features: [] });
      await evaluate("history.back()");
    }
  }
  for (const [name, query, tier] of [["?fx=grow", "tier=1&fx=grow", 1], ["tier 0", "tier=0", 0]]) {
    await open(query, tier);
    await off(name);
  }
});
