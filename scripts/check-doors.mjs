// Does every gate in the city lead to the right product, through a real link no popup blocker can stop, and back to the same view?
//   npm run build && npm run preview, then: node scripts/check-doors.mjs [baseUrl]
import { readdirSync, readFileSync } from "node:fs";
import { PerspectiveCamera } from "three";
import { CAMERA_KEYS } from "../src/world/cameraKeys.ts";
import { districtToWorld, gateLocal } from "../src/world/city/layout.ts";
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
let failed = 0;
const check = (ok, what) => {
  console.log(ok ? "PASS" : "FAIL", what);
  if (!ok) failed = 1;
};
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

const products = readdirSync("content/projects").map((f) => {
  const text = readFileSync(`content/projects/${f}`, "utf8").split("---")[1];
  const field = (name) => text.match(new RegExp(`^\\s*${name}:\\s*"?([^"\\r\\n]+)`, "m"))?.[1].trim();
  return { title: field("title"), district: field("district"), live: field("live") };
}).filter((p) => p.live);

// Outside addresses don't resolve, so nothing is ever loaded from the products.
await withChrome({ args: ["--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost"] }, async (page) => {
  let [w, h, phone] = [0, 0, false];
  const opened = [];
  page.on((m) => m.method === "Page.windowOpen" && opened.push(m.params.url));

  const visit = async (width, height, { query = "", reduced = false } = {}) => {
    [w, h, phone] = [width, height, width < 600];
    await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: phone });
    await page.send("Emulation.setTouchEmulationEnabled", { enabled: phone });
    await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }] });
    await page.send("Page.navigate", { url: `${BASE}/?tier=1&bench${query}` });
    if (!(await page.waitFor(`document.querySelector('.stage-canvas')?.dataset.ready === "true" && !!window.__cityCamera`, 30_000))) throw new Error("city never became ready");
  };
  const camera = () => page.evaluate("__cityCamera()");
  const settled = async () => {
    let now = await camera();
    for (let i = 0, last; i < 12 && !(last && dist(now.position, last.position) < 0.02); i++) {
      await sleep(250);
      [last, now] = [now, await camera()];
    }
    return now;
  };
  const mouse = (type, { x, y }, extra = {}) => page.send("Input.dispatchMouseEvent", { type, x, y, button: "none", ...extra });
  /** Where on the screen a district's gate is. */
  const find = (id, now) => {
    const portrait = w / h < 0.9;
    const view = new PerspectiveCamera(now.fov, w / h, 0.1, 120);
    view.position.set(...now.position);
    view.quaternion.set(...now.quaternion);
    const [fx, fy] = CAMERA_KEYS[`district-${id}`][portrait ? "mobile" : "desktop"].frame;
    view.setViewOffset(w, h, fx * w, fy * h, w, h);
    view.updateMatrixWorld();
    const [x, , z] = gateLocal(id, portrait);
    const p = districtToWorld(id, [x, 0.31, z]).project(view);
    return { x: Math.round(((p.x + 1) / 2) * w), y: Math.round(((1 - p.y) / 2) * h) };
  };
  /** Scrolls to a district and puts the mouse on its gate (the view leans with the mouse, so it is there before we note the view). */
  const goTo = async (id) => {
    await page.evaluate(`(() => { const e = document.querySelector('[data-cam="district-${id}"]'); scrollTo({ top: e.getBoundingClientRect().top + scrollY + 45, behavior: "instant" }); })()`);
    await sleep(900);
    let now = await settled();
    for (let i = 0; i < 2 && !phone; i++) {
      await mouse("mouseMoved", find(id, now));
      now = await settled();
    }
    return { camera: now, ...find(id, now) };
  };
  const press = async ({ x, y }) => {
    if (phone) {
      await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      return;
    }
    await mouse("mouseMoved", { x, y });
    await page.waitFor("!!document.documentElement.dataset.cityHover", 1000);
    await mouse("mousePressed", { x, y }, { button: "left", clickCount: 1 });
    await mouse("mouseReleased", { x, y }, { button: "left", clickCount: 1 });
  };
  const key = async (name, code, text) => {
    await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: name, code: name, windowsVirtualKeyCode: code, text });
    await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: name, code: name, windowsVirtualKeyCode: code });
  };
  const isOpen = `document.querySelector("dialog[aria-labelledby=door-title]")?.open`;
  const arrived = () => page.waitFor(isOpen, 3000);
  /** Everything on the card, and whether it fits. */
  const card = () => page.evaluate(`(() => {
    const d = document.querySelector("dialog[aria-labelledby=door-title]"), a = d.querySelector("a"), b = d.querySelector("button"), i = d.querySelector("img");
    return { title: d.querySelector("h2").textContent, href: a.href, blank: a.target === "_blank" && a.rel.includes("noopener"), focused: document.activeElement === a,
      tall: Math.min(a.offsetHeight, b.offsetHeight), fits: d.scrollHeight <= d.clientHeight && d.scrollWidth <= d.clientWidth, picture: i.naturalWidth };
  })()`);
  const closeOtherTabs = async () => {
    const { targetInfos } = await page.send("Target.getTargets");
    const me = (await page.send("Target.getTargetInfo")).targetInfo.targetId;
    for (const t of targetInfos) if (t.type === "page" && t.targetId !== me) await page.send("Target.closeTarget", { targetId: t.targetId });
    await page.send("Page.bringToFront");
  };

  for (const size of [[1258, 581], [360, 740]]) {
    await visit(...size);
    for (const { title, district, live } of products) {
      const at = `${title} at ${size.join("x")}`;
      const gate = await goTo(district);
      await press(gate);
      if (!(await arrived())) { check(false, `${at}: the gate opens (pressed ${gate.x}, ${gate.y})`); continue; }
      await sleep(300);
      const c = await card();
      check(c.title === title && c.href === live && c.blank && c.focused, `${at}: the gate leads to a link to ${live} in its own tab, with the keyboard on it`);
      check(c.fits && c.tall >= 44 && c.picture > 0, `${at}: picture, words and ${c.tall}px buttons fit the screen`);
      if (!phone) {
        opened.length = 0;
        await key("Enter", 13, "\r");
        await sleep(400);
        check(opened[0] === live, `${at}: Enter opens it`);
        await closeOtherTabs();
      }
      await key("Escape", 27);
      await sleep(1400);
      const back = await camera();
      const apart = dist(back.position, gate.camera.position);
      check(!(await page.evaluate(isOpen)) && apart < 0.3, `${at}: Escape leads back to the same view (${apart.toFixed(2)} units apart, idle drift included)`);
    }
  }

  await visit(1258, 581);
  const gate = await goTo("studio");
  await press(gate);
  await sleep(300);
  const deep = dist((await camera()).position, gate.camera.position);
  await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 600, y: 300, deltaX: 0, deltaY: 60 });
  await sleep(1500);
  check(deep > 0.3 && !(await page.evaluate(isOpen)) && dist((await camera()).position, gate.camera.position) < 0.8, `scrolling on the way in (${deep.toFixed(1)} units along) turns back instead of opening the card`);

  await visit(1258, 581, { reduced: true });
  const still = await goTo("studio");
  await press(still);
  const quick = await page.waitFor(isOpen, 400);
  check(quick && dist((await camera()).position, still.camera.position) < 0.01, "with reduced motion the card opens at once and the city stays still");

  await visit(1258, 581, { query: "&fx=door" });
  opened.length = 0;
  await press(await goTo("studio"));
  await sleep(500);
  check(opened[0] === products.find((p) => p.district === "studio").live && !(await page.evaluate(isOpen)), "?fx=door opens the product straight away");
  await closeOtherTabs();
});
process.exit(failed);
