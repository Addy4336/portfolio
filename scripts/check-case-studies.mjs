// Proves each case study opens with its product: no demo download before the button, "Try it live" on a small
// laptop's first screen, no sideways scrolling, no layout shift, and text that reads over the city.
//   node scripts/check-case-studies.mjs [baseUrl] [tier]     (serve a build first; SHOTS=folder also saves pictures,
// SLUGS=nexstate,vaanidesk checks only those)
import { writeFileSync } from "node:fs";
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
const TIER = process.argv[3] ?? "0";
const SLUGS = process.env.SLUGS?.split(",") ?? ["interviewiq", "nexstate", "policydrift", "vaanidesk"];
const SIZES = [[1258, 581], [390, 844], [1440, 900], [360, 740], [844, 390]];
const READ = new Set(["390x844", "1258x581", "1440x900"]); // sizes whose contrast is measured

const report = (name, checks, info) => {
  const failed = Object.keys(checks).filter((k) => !checks[k]);
  console.log(failed.length ? "FAIL" : "PASS", name, JSON.stringify(info), failed.join(", "));
  if (failed.length) process.exitCode = 1;
};

/** In the page: every line of text in the hero that is on screen, with its colour. Includes the caption. */
const readLines = () => {
  const ctx = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  const header = document.querySelector("header").getBoundingClientRect().bottom;
  const walk = document.createTreeWalker(document.querySelector(".work-hero"), NodeFilter.SHOW_TEXT);
  const lines = [];
  for (let n; (n = walk.nextNode()); ) {
    if (!n.data.trim() || n.parentElement.closest("noscript")) continue;
    ctx.fillStyle = getComputedStyle(n.parentElement).color;
    ctx.fillRect(0, 0, 1, 1);
    const color = [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width > 2 && r.top >= header && r.bottom <= innerHeight) lines.push({ text: n.data.trim().slice(0, 24), color, box: [r.left, r.top, r.width, r.height].map(Math.round) });
  }
  return lines;
};

/** In the page: the line with the least contrast against the pixels in its box. */
const worst = async (png, lines) => {
  const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
  const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return lines.map(({ text, color, box }) => {
    const { data } = ctx.getImageData(...box);
    const lums = [];
    for (let i = 0; i < data.length; i += 4) lums.push(lum(data[i], data[i + 1], data[i + 2]));
    lums.sort((a, b) => a - b);
    const own = lum(...color);
    return { text, ratio: +Math.min(...[0.005, 0.995].map((p) => lums[Math.floor(p * (lums.length - 1))]).map((l) => (Math.max(own, l) + 0.05) / (Math.min(own, l) + 0.05))).toFixed(2) };
  }).sort((a, b) => a.ratio - b.ratio)[0];
};

await withChrome({ args: ["--hide-scrollbars"] }, async ({ send, evaluate, waitFor, on }) => {
  let clips = [];
  on((m) => m.method === "Network.requestWillBeSent" && /demo\.mp4/.test(m.params.request.url) && clips.push(m.params.request.url));
  await send("Network.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: "window.__shift = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__shift += e.value; })).observe({ type: 'layout-shift', buffered: true });",
  });
  for (const slug of SLUGS) {
    for (const [width, height] of SIZES) {
      const size = `${width}x${height}`, mobile = Math.min(width, height) < 500;
      clips = [];
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
      await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
      await send("Page.navigate", { url: `${BASE}/work/${slug}/?tier=${TIER}` });
      const up = await waitFor(`document.documentElement.dataset.tier === "${TIER}" && (${TIER} === 0 || !!document.querySelector('.stage-canvas[data-ready="true"]'))`, 40_000);
      await sleep(TIER === "0" ? 600 : 3000);
      const s = await evaluate(`({ live: Math.round([...document.querySelectorAll(".work-hero a")].find((a) => /Try it live/.test(a.textContent)).getBoundingClientRect().bottom),
        wide: document.documentElement.scrollWidth - innerWidth, shift: +window.__shift.toFixed(4), picture: document.querySelector("[data-hero-shot]").naturalWidth > 0 })`);
      if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${slug}-${size}-t${TIER}.png`, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
      let low = { ratio: 21 };
      if (READ.has(size)) {
        // the top of the page, then far enough down to read the rest of the hero
        for (const y of [0, Math.round(height * 0.4)]) {
          await evaluate(`window.scrollTo({ top: ${y}, behavior: "instant" })`);
          await sleep(250);
          const lines = await evaluate(`(${readLines})()`);
          await evaluate(`{ const e = document.createElement("style"); e.id = "hide-text"; e.textContent = "body * { color: transparent !important; transition: none !important } .target-cursor { display: none }"; document.head.append(e); }`);
          const { data } = await send("Page.captureScreenshot", { format: "png" });
          await evaluate(`document.getElementById("hide-text").remove()`);
          const line = await evaluate(`(${worst})("${data}", ${JSON.stringify(lines)})`);
          if (line && line.ratio < low.ratio) low = line;
        }
      }
      report(`${slug} ${size} tier ${TIER}`, { city: up, "picture shows": s.picture, "no sideways scroll": s.wide <= 0, "layout shift": s.shift < 0.02, "no clip yet": !clips.length,
        "Try it live on the first screen": size !== "1258x581" || s.live <= height, "4.5:1": low.ratio >= 4.5 }, { ...s, low });
    }
    // The button: by keyboard, so the focus can be seen to move to the video.
    if (await evaluate(`!!document.querySelector(".work-hero button")`)) {
      const name = await evaluate(`(() => { const b = document.querySelector(".work-hero button"); b.focus(); return b.textContent; })()`);
      for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
      const plays = await waitFor(`document.querySelector(".work-hero video")?.currentTime > 0.2`, 15_000);
      const v = await evaluate(`(() => { const v = document.querySelector(".work-hero video"); return { muted: v.muted, controls: v.controls, loop: v.loop, focus: document.activeElement === v, seconds: +v.duration.toFixed(1) }; })()`);
      report(`${slug} plays tier ${TIER}`, { plays, "sound on": !v.muted, controls: v.controls && !v.loop, "focus moves": v.focus, "one clip": clips.length > 0, "length is right": Math.abs(name.match(/(\d+):(\d+)$/).slice(1).reduce((m, x) => m * 60 + +x, 0) - v.seconds) < 1 }, { name, ...v });
    }
  }
});
