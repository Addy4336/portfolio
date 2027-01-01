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
  for (const [w, h, mobile] of [[390, 844, 1], [360, 740, 1], [844, 390, 1], [1258, 581, 0], [1440, 900, 0]]) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile });
    await page.send("Emulation.setTouchEmulationEnabled", { enabled: !!mobile });
    await page.send("Page.navigate", { url: `${BASE}/?tier=0` });
    await sleep(800);
    await page.waitFor(`!!document.querySelector('[aria-label="Ask the city"] input')`);
    await sleep(500);
    // phones: the whole page in quarter screens. Desktop: only the stretch from About into Experience (fault B).
    const [from, to] = await page.evaluate(mobile ? "[0, document.documentElement.scrollHeight - innerHeight]" : `(() => { const t = document.querySelector("#experience").getBoundingClientRect().top + scrollY; return [t - innerHeight, t]; })()`);
    const step = h / (mobile ? 4 : 16), down = [];
    for (let y = from; y < to; y += step) down.push(y);
    down.push(to);
    const hits = []; let lost = 0, texts = 0, bar;
    for (const [way, ys] of [["down", down], ["up", [...down].reverse()]]) for (const y of ys) {
      await page.evaluate(`scrollTo({ top: ${y}, behavior: "instant" })`);
      await sleep(130);
      const r = await page.evaluate(probe);
      bar = r.bar; texts += r.texts; if (!r.reach) lost++;
      if (r.hit) { hits.push(`${way} ${Math.round(y)}: ${r.hit}`);
        if (shots && hits.length === 3) writeFileSync(`${shots}-${w}.jpg`, Buffer.from((await page.send("Page.captureScreenshot", { format: "jpeg", quality: 80 })).data, "base64")); }
    }
    const bad = hits.length || lost || !texts;
    if (bad) process.exitCode = 1;
    console.log(bad ? "FAIL" : "PASS", `${w}x${h}`, `${down.length * 2} stops, covered at ${hits.length}, out of reach at ${lost}, bar ${bar}`, hits.slice(0, 2).join(" | "));
  }
});
