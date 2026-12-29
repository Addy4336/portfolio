// Proves the text laid over the city passes WCAG AA against the brightest thing that passes behind it.
//   node scripts/check-contrast.mjs [baseUrl]     (serve a build first: npm run preview)
// Each word is measured on its own, so a thin bright line crossing one word can't be averaged away.
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
// width, height, tier. WIDTH=390 checks one size only.
const SIZES = [[390, 844, 1], [1258, 581, 2], [1440, 900, 2]].filter(([w]) => !process.env.WIDTH || w === +process.env.WIDTH);
const VIEWS = [
  // 0.4 as well: on a short laptop the links and status start below the fold.
  ...[0, 0.4].map((f) => ({ name: "hero", at: ["body", f], texts: { h1: "#hero-title", role: "#hero-title + p", headline: "#hero-title + p + p", intro: "#hero-title + p + p + p", links: "[data-cam=hero] a", status: "[data-cam=hero] dl" } })),
  ...[0.1, 0.5, 0.9].map((f) => ({ name: "about", at: ["#about", f], texts: { heading: "#about-title" } })),
  // Its text sits on a fade, not a card.
  ...[-0.4, 0, 0.5].map((f) => ({ name: "experience", at: ["#experience", f], texts: { heading: "#experience h2, #experience h3", text: "#experience p, #experience li" } })),
  { name: "transit", at: ["#pipeline", 0.15], texts: { heading: "#pipeline-title", intro: "#pipeline-title + p", steps: "#pipeline .sticky p" } },
  // Along the ride: over the Ear, at the corner, at the Brain, at the Hands.
  ...[0.62, 0.8, 1.1, 1.42].map((f) => ({ name: "ride", at: ["#pipeline", f], texts: { heading: "#pipeline-title", steps: "#pipeline .sticky p, #pipeline .sticky li, #pipeline .sticky button, #pipeline .sticky pre" } })),
  // The Work intro scrolls past while the camera is still flying in, so catch it low, middle and high.
  ...[-0.6, -0.3, 0.02].map((f) => ({ name: "work", at: ["#work", f], texts: { heading: "#work h2", intro: "#work h2 + p" } })),
  ...[0, 0.2].map((f) => ({ name: "contact", at: ["#contact", f], texts: { heading: "#contact-title", text: "#contact-title ~ p", links: "#contact-title ~ div" } })),
];
// The ends of CameraRig's idle drift (sin(t * 0.07): 22 s and 67 s of a 90 s cycle) with the cursor pushing the same way, and the middle.
const CYCLE = (2 * Math.PI) / 0.07;
const MOMENTS = [[22.4, 1], [44.9, 0.5], [67.3, 0]];

/** Runs in the page: boxes and colours of every visible word, read before the text is hidden. */
const readWords = (texts) => {
  const ctx = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  const header = document.querySelector("header").getBoundingClientRect().bottom;
  const words = [];
  for (const [label, selector] of Object.entries(texts)) {
    for (const el of document.querySelectorAll(selector)) {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode()); ) {
        if (n.parentElement.closest(".sr-only")) continue;
        const css = getComputedStyle(n.parentElement);
        const px = parseFloat(css.fontSize);
        ctx.fillStyle = css.color;
        ctx.fillRect(0, 0, 1, 1);
        const color = [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
        for (const m of n.data.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(n, m.index);
          range.setEnd(n, m.index + m[0].length);
          for (const r of range.getClientRects()) {
            if (r.width < 2 || r.top < header || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) continue;
            words.push({ label, word: m[0], color, need: px >= 24 || (px >= 18.66 && css.fontWeight >= 700) ? 3 : 4.5, box: [r.left, r.top, r.width, r.height].map(Math.round) });
          }
        }
      }
    }
  }
  return words;
};

/** Runs in the page: worst contrast of each word's colour against the pixels in its box. */
const measure = async (png, words) => {
  const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
  const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return words.map(({ color, box, ...word }) => {
    const { data } = ctx.getImageData(...box);
    const lums = [];
    for (let i = 0; i < data.length; i += 4) lums.push(lum(data[i], data[i + 1], data[i + 2]));
    lums.sort((a, b) => a - b);
    const text = lum(...color);
    // Both ends: light text fears bright pixels, the dark text on lime buttons fears dark ones.
    const contrast = Math.min(...[0.005, 0.995].map((p) => ratio(text, lums[Math.floor(p * (lums.length - 1))])));
    return { ...word, contrast };
  });
};

const worst = new Map();
await withChrome({ args: ["--hide-scrollbars"] }, async ({ send, evaluate, waitFor }) => {
  // Lets the script jump the city's clock to a chosen moment of the drift instead of waiting a minute for it.
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: "{ const now = performance.now.bind(performance); window.__skip = 0; performance.now = () => now() + window.__skip; }",
  });
  for (const [width, height, tier] of SIZES) {
    const mobile = width < 768;
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
    await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
    await send("Page.navigate", { url: `${BASE}/?tier=${tier}` });
    if (!(await waitFor(`!!document.querySelector('.stage-canvas[data-ready="true"]')`, 40_000))) throw new Error(`The city never appeared at ${width}x${height}`);
    await evaluate("window.__start = performance.now()");
    await sleep(3000); // buildings grow in
    for (const { name, at: [selector, f], texts } of VIEWS) {
      await evaluate(`window.scrollTo(0, ${f} * innerHeight + (${JSON.stringify(selector)} === "body" ? 0 : document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().top + scrollY))`);
      for (const [seconds, x] of MOMENTS) {
        if (!mobile) await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: Math.round(x * (width - 1)), y: x ? height - 1 : 0 });
        // Only ever forwards: a backwards clock would blow up the camera's easing. The jump also finishes that easing.
        await evaluate(`window.__skip += 1000 * ((${seconds} - (performance.now() - window.__start) / 1000) % ${CYCLE} + ${CYCLE})`);
        await sleep(350);
        const words = await evaluate(`(${readWords})(${JSON.stringify(texts)})`);
        if (!words.length) continue;
        // Only the part of the screen with the words in it: much quicker than the whole page.
        const [x0, y0] = [0, 1].map((i) => Math.min(...words.map((w) => w.box[i])));
        const [x1, y1] = [0, 1].map((i) => Math.max(...words.map((w) => w.box[i] + w.box[i + 2])));
        words.forEach((w) => { w.box[0] -= x0; w.box[1] -= y0; });
        const scrollY = await evaluate("scrollY");
        // The custom cursor goes too: the pointer is on top of the text, not behind it.
        await evaluate(`{ const s = document.createElement("style"); s.id = "hide-text"; s.textContent = "body * { color: transparent !important; text-decoration-color: transparent !important; transition: none !important } .target-cursor { display: none }"; document.head.append(s); }`);
        const { data } = await send("Page.captureScreenshot", { format: "png", clip: { x: x0, y: y0 + scrollY, width: x1 - x0, height: y1 - y0, scale: 1 } });
        await evaluate(`document.getElementById("hide-text").remove()`);
        for (const m of await evaluate(`(${measure})("${data}", ${JSON.stringify(words)})`)) {
          const key = `${width}x${height} ${name} ${m.label}`;
          const margin = m.contrast / m.need;
          if (!worst.has(key) || margin < worst.get(key).margin) worst.set(key, { ...m, margin });
        }
      }
    }
  }
});

// A selector that stops matching must not look like a pass. Transit's and Hero's intros are hidden on phones and short screens.
// The hero's small counts give way to the command bar on windows under 860 px high.
const HIDDEN = new Set(["390x844 hero intro", "390x844 transit intro", "1258x581 transit intro", "1258x581 hero intro", "1258x581 hero status"]);
for (const [w, h] of SIZES) for (const { name, texts } of VIEWS) for (const label of Object.keys(texts)) {
  const key = `${w}x${h} ${name} ${label}`;
  if (!worst.has(key) && !HIDDEN.has(key)) worst.set(key, { margin: 0, contrast: 0, need: 0, word: "(not on screen)" });
}
for (const [key, { contrast, need, margin, word }] of worst) {
  console.log(margin >= 1 ? "PASS" : "FAIL", key.padEnd(28), `${contrast.toFixed(2)}:1, needs ${need}, at "${word}"`);
  if (margin < 1) process.exitCode = 1;
}
