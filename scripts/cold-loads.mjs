// Three first visits, each in a fresh browser profile, for docs/baseline.md.
//   npm run build && npm run preview, then: node scripts/cold-loads.mjs [url]
import { withChrome } from "./cdp.mjs";

const url = process.argv[2] ?? "http://localhost:4173/";
for (let i = 1; i <= 3; i++) {
  await withChrome({ width: 1440, height: 900 }, async (page) => {
    let bytes = 0;
    page.on((m) => { if (m.method === "Network.loadingFinished") bytes += m.params.encodedDataLength; });
    await page.send("Network.enable");
    await page.send("Page.addScriptToEvaluateOnNewDocument", { source: `
      new PerformanceObserver((l) => (window.__lcp = l.getEntries().at(-1).startTime)).observe({ type: "largest-contentful-paint", buffered: true });
      new MutationObserver(() => { if (!window.__ready && document.querySelector('.stage-canvas[data-ready="true"]')) window.__ready = performance.now(); })
        .observe(document, { subtree: true, childList: true, attributes: true });` });
    await page.send("Page.navigate", { url });
    await page.waitFor("!!window.__ready", 30_000);
    const t = await page.evaluate(`({ fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? -1),
      lcp: Math.round(window.__lcp ?? -1), cityReady: Math.round(window.__ready ?? -1), tier: document.documentElement.dataset.tier })`);
    console.log(`load ${i}`, JSON.stringify({ ...t, transferredKB: Math.round(bytes / 1024) }));
  });
}
