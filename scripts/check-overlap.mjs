// Fails if "Ask the city" covers any text line, link or button while the home page is walked down and up.
//   node scripts/check-overlap.mjs [baseUrl] [shotPrefix]     (serve a build first)
// Page text that has slid under the fixed header is cut at the header's edge: the header hides it with or without the bar.
import { writeFileSync } from "node:fs";
import { sleep, withChrome } from "./cdp.mjs";
const [BASE = "http://localhost:4173", shots] = process.argv.slice(2);
const probe = `(() => {
  const bar = document.querySelector('[role="region"][aria-label="Ask the city"]'), head = document.querySelector("header");
  const edge = head.getBoundingClientRect().bottom, seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const mine = [...bar.querySelectorAll("button, form")].filter(seen).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 2);
  const b = mine[0], all = [];
  const add = (r, what, inHead) => { const top = inHead ? r.top : Math.max(r.top, edge); if (r.width > 2 && r.height > 2 && r.bottom > top && top < innerHeight) all.push([r.left, top, r.right, r.bottom, what]); };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode()); ) { const p = n.parentElement; if (!n.data.trim() || bar.contains(p) || !seen(p)) continue;
    if (p.closest(".sr-only")) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) add(r, n.data.trim().slice(0, 32), head.contains(p)); }
  for (const e of document.querySelectorAll("a, button, summary")) if (!bar.contains(e) && !e.matches(".sr-only") && seen(e)) add(e.getBoundingClientRect(), "<" + e.tagName + "> " + e.textContent.trim().slice(0, 24), head.contains(e));
  const hit = all.find((a) => mine.some((m) => a[0] < m.right && a[2] > m.left && a[1] < m.bottom && a[3] > m.top));
  const reach = !!b && b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth && b.height >= 44 && bar.contains(document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2));
  return { hit: hit?.[4], reach, texts: all.length, bar: b && [b.left, b.top, b.width, b.height].map(Math.round) };
})()`;
await withChrome({ args: ["--hide-scrollbars"] }, async (page) => {
  for (const [w, h, mobile] of [[320, 640, 1], [360, 740, 1], [390, 844, 1], [844, 390, 1], [820, 1180, 1], [1024, 1366, 1], [1258, 581, 0], [1440, 900, 0]]) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile });
    await page.send("Emulation.setTouchEmulationEnabled", { enabled: !!mobile });
    await page.send("Page.navigate", { url: `${BASE}/?tier=0` });
    await sleep(800);
    await page.waitFor(`!!document.querySelector('[aria-label="Ask the city"] input')`);
    await sleep(500);
    // the whole page: in quarter screens, or in steps of the bar's own height where it floats over the page
    const to = await page.evaluate("document.documentElement.scrollHeight - innerHeight");
    const step = mobile ? h / 4 : 60, down = [];
    for (let y = 0; y < to; y += step) down.push(y);
    down.push(to);
    const hits = []; let lost = 0, texts = 0, bar;
    for (const [way, ys] of mobile ? [["down", down]] : [["down", down], ["up", [...down].reverse()]]) {
      // walked inside the page, four frames a stop: time for the observers to report and the bar to change sides
      const stops = await page.evaluate(`(async () => { const out = [];
        for (const y of ${JSON.stringify(ys)}) { scrollTo({ top: y, behavior: "instant" });
          for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
          out.push({ y, ...${probe} }); }
        return out; })()`);
      for (const r of stops) { bar = r.bar; texts += r.texts; if (!r.reach) lost++; if (r.hit) hits.push(`${way} ${Math.round(r.y)}: ${r.hit}`); }
    }
    if (shots && hits.length) {
      await page.evaluate(`scrollTo({ top: ${hits[0].match(/\d+/)[0]}, behavior: "instant" })`);
      await sleep(300);
      writeFileSync(`${shots}-${w}.jpg`, Buffer.from((await page.send("Page.captureScreenshot", { format: "jpeg", quality: 80 })).data, "base64"));
    }
    const bad = hits.length || lost || !texts;
    if (bad) process.exitCode = 1;
    console.log(bad ? "FAIL" : "PASS", `${w}x${h}`, `${down.length * (mobile ? 1 : 2)} stops, covered at ${hits.length}, out of reach at ${lost}, bar ${bar}`, hits.slice(0, 2).join(" | "));
  }
});
