// Does the city obey: typed, tapped and spoken, by keyboard alone, with the mic refused, and with no 3D?
// Speech is a stand-in, so this proves the page's side of it; a real mic still needs a person.
//   npm run build && npm run preview, then: node scripts/check-commands.mjs [baseUrl]
import { sleep, withChrome } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:4173";
let failed = 0;
const check = (ok, what) => {
  console.log(ok ? "PASS" : "FAIL", what);
  if (!ok) failed = 1;
};

// window.__speech: what the stand-in will hear, or the error it will give.
const FAKE_SPEECH = `
  window.__clips = 0; const get = window.fetch; window.fetch = (...a) => { if (String(a[0]).includes("/tower/")) __clips++; return get(...a); };
  window.__channels = 0; window.AudioContext = class extends AudioContext { constructor(...a) { super(...a); __channels++; } };
  window.__started = 0; window.__waves = 0;
  addEventListener("adi:wave", () => __waves++);
  window.SpeechRecognition = class {
    start() { __started++; this.onstart?.(); setTimeout(() => { const s = window.__speech; s.error ? this.onerror({ error: s.error }) : this.onresult({ results: [s.map((transcript) => ({ transcript }))] }); this.onend?.(); }, 300); }
    stop() { this.onend?.(); } abort() { this.onend?.(); }
  };
  SpeechRecognition.available = async () => "unavailable";`;

await withChrome({ width: 1258, height: 581 }, async (page) => {
  await page.send("Page.addScriptToEvaluateOnNewDocument", { source: FAKE_SPEECH });
  const size = (width, height, mobile = false) => page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  const open = async (tier) => {
    await page.send("Page.navigate", { url: `${BASE}/?tier=${tier}&bench` });
    await sleep(300);
    if (tier && !(await page.waitFor(`document.querySelector('.stage-canvas')?.dataset.ready === "true" && !!window.__cityCamera`, 30_000))) throw new Error("city never became ready");
    if (!(await page.waitFor(`!!document.querySelector('[aria-label="Ask the city"] input')`))) throw new Error("no command bar");
    await sleep(tier ? 1500 : 300);
  };
  const bar = `document.querySelector('[role="region"][aria-label="Ask the city"]')`;
  const status = () => page.evaluate(`${bar}.querySelector('[role="status"]').innerText`);
  const button = (name) => `[...${bar}.querySelectorAll("button")].find((b) => b.offsetParent && (b.getAttribute("aria-label") ?? b.textContent).includes(${JSON.stringify(name)}))`;
  const press = (name) => page.evaluate(`${button(name)}.click()`);
  const key = async (name, code, text) => {
    await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: name, code: name, windowsVirtualKeyCode: code, text });
    await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: name, code: name, windowsVirtualKeyCode: code });
  };
  const type = async (text) => {
    await page.evaluate(`${bar}.querySelector("input").focus()`);
    await page.send("Input.insertText", { text });
    await key("Enter", 13, "\r");
  };
  const at = () => page.evaluate(`[...document.querySelectorAll("[data-cam]")].find((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight / 2 && r.bottom > innerHeight / 2; })?.dataset.cam`);
  const says = (words, ms = 5000) => page.waitFor(`${bar}.querySelector('[role="status"]').innerText.includes(${JSON.stringify(words)})`, ms);
  const caption = `${bar}.querySelector("[data-caption]")`;
  const hidden = () => page.evaluate(`[...(${caption}?.querySelectorAll("[data-w]") ?? [])].filter((w) => getComputedStyle(w).opacity === "0").length`);
  const captioned = (ms = 20_000) => page.waitFor(`!!${caption} && !${caption}.dataset.armed && ${caption}.innerText.trim().length > 100`, ms);
  const flying = () => page.waitFor("__cityCamera().flying", 1000);

  await size(1258, 581);
  await open(1);
  check((await page.evaluate("__started")) === 0, "nothing listens before a press");

  await type("show me the interview project");
  check(await flying(), "typed: the camera takes off");
  check((await says("InterviewIQ.")) && (await at()) === "district-studio", "typed: it lands at the Studio and says so");
  await page.waitFor(`${bar}.querySelector(".font-mono")?.textContent.includes("answered")`, 1000); // it lands one paint after the words
  const log = await page.evaluate(`${bar}.querySelector(".font-mono").textContent`);
  check(/^matched [\d.]+ ms · flew (1\.[89]|2\.\d) s · answered [\d.]+ ms$/.test(log), `the log shows measured times (${log})`);

  await page.evaluate(`window.scrollTo({ top: 0, behavior: "instant" })`);
  await key("Escape", 27);
  await sleep(1200);
  check(!(await status()), "Escape closes the answer");
  await press("Show me the interview project");
  check((await flying()) && (await says("InterviewIQ.")) && (await at()) === "district-studio", "tapped: a chip flies to the Studio");

  await key("Escape", 27);
  await press("Ask by voice");
  await sleep(200);
  check((await page.evaluate("__started")) === 0 && (await page.evaluate(`${bar}.innerText.includes("This site only gets the text")`)), "the first mic press only says where the voice goes");
  await page.evaluate(`window.__speech = ["show me next date", "show me next state"]`);
  await press("Start listening");
  check((await says("NexState.")) && (await at()) === "district-estate", "spoken: a second guess still finds the Estate");
  check(/^heard/.test(await page.evaluate(`${bar}.querySelector(".font-mono").textContent`)), "spoken: the log starts with how long it listened");
  check(await page.evaluate(`${bar}.contains(document.activeElement)`), "spoken: the focus stays in the bar");
  await key("Escape", 27);
  await sleep(200);
  check((await page.evaluate("document.activeElement.tagName")) === "INPUT" && (await page.evaluate(`!${bar}.querySelector('[aria-label="Close"]').offsetParent`)), "Escape closes it and gives the focus back to the input");
  await page.evaluate(`window.__speech = { error: "not-allowed" }`);
  await press("Ask by voice");
  check(await says("The mic is blocked"), "a refused mic says so");

  // the bar must not sit on the buttons of the card it just brought up, at either side
  const covered = `[...document.querySelectorAll("#district-studio a, #district-estate a, #district-lab a")].filter((a) => { const r = a.getBoundingClientRect(); if (!r.width || r.top < 0 || r.bottom > innerHeight) return false; const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!hit?.closest('[aria-label="Ask the city"]'); }).map((a) => a.textContent).join()`;
  for (const [ask, answer] of [["show me the villa project", "NexState."], ["show me PolicyDrift", "PolicyDrift."]]) {
    await type(ask);
    await says(answer);
    const hit = await page.evaluate(covered);
    check(!hit, `the bar covers no button on the ${answer.slice(0, -1)} card${hit && `: ${hit}`}`);
  }

  await type("wave at Adi");
  check((await says("Adi waves back")) && (await at()) === "about" && (await page.evaluate("__waves")) === 1, "after that, typing still works: it flies to Adi, who waves once");

  await type("go to the lab");
  await flying();
  await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 300, y: 200, deltaX: 0, deltaY: 100 });
  check(await says("The flight was stopped"), "scrolling takes over, and it says so");

  await type("order a pizza");
  check((await says("I can't do that one yet")) && (await page.evaluate(`!!${button("Wave at Adi")}`)), "an unknown command is honest and offers examples");
  await type("is he open to work?");
  check(await says("Open to AI engineering roles"), "a question is answered from content/");

  // the tower's broadcasts
  await page.evaluate(`window.__said = []; new MutationObserver(() => __said.push(${bar}.querySelector('[role="status"]').textContent)).observe(${bar}.querySelector('[role="status"]'), { childList: true, characterData: true, subtree: true })`);
  await type("what is InterviewIQ?");
  check((await flying()) && (await says("InterviewIQ is a voice interviewer.", 300)), "broadcast: the camera takes off and the words don't wait for it");
  check((await hidden()) > 10, "broadcast: the caption arrives word by word");
  check((await captioned()) && (await hidden()) === 0 && (await at()) === "district-studio", "broadcast: the caption finishes, at the Studio");
  const told = await page.evaluate("__said");
  check(told.length === 1 && told[0].endsWith("you can try it."), `broadcast: screen readers get the whole answer, once (${told.length})`);
  const under = await page.evaluate(covered);
  check(!under && !(await page.evaluate(`!!${button("Hear it")}`)), `broadcast: it covers no button on the card, and offers no recording that isn't there${under}`);
  await type("why free tiers?");
  await sleep(1000);
  await type("wave at Adi");
  check((await says("Adi waves back")) && !(await page.evaluate(`${bar}.innerText.includes("rationed")`)), "broadcast: a second command stops it");
  await type("why free tiers?");
  await sleep(600);
  await key("Escape", 27);
  await sleep(200);
  check(!(await status()) && !(await page.evaluate(`!!${caption}`)), "broadcast: Escape stops it");
  await type("why free tiers?");
  await sleep(600);
  await page.evaluate("document.activeElement.blur()");
  await key("Escape", 27);
  await sleep(200);
  check(!(await status()) && (await page.evaluate("document.activeElement === document.body")), "broadcast: Escape stops it from anywhere, and leaves the focus alone");

  // keyboard alone: Tab from the input reaches the mic, the send button and then leaves the bar's row in order
  await key("Escape", 27);
  await page.evaluate(`${bar}.querySelector("input").focus()`);
  const order = [];
  for (let i = 0; i < 2; i++) {
    await key("Tab", 9);
    order.push(await page.evaluate("document.activeElement.getAttribute('aria-label')"));
  }
  check(order.join() === "Ask by voice,Go", `Tab goes input, mic, go (${order})`);

  // no 3D: the same commands move the page
  await open(0);
  await type("show me PolicyDrift");
  check((await says("PolicyDrift.")) && (await page.waitFor(`document.querySelector('#district-lab').getBoundingClientRect().top < innerHeight / 2`, 3000)), "tier 0: it scrolls to the Lab");
  await type("lift the roof");
  check(await says("needs the 3D city"), "tier 0: a 3D-only action says it needs the city");

  await type("who are you");
  check((await says("I'm Adi")) && (await captioned()) && (await at()) === "about", "tier 0: a broadcast captions fully, at HQ");

  // a recording that exists only as far as the page knows: its id is written into the page as the build would do it
  await page.send("Fetch.enable", { patterns: [{ urlPattern: `${BASE}/?tier=0*`, requestStage: "Response" }] });
  let faked = false;
  page.on(async ({ method, params }) => {
    if (method !== "Fetch.requestPaused") return;
    const { requestId } = params;
    const { body, base64Encoded } = await page.send("Fetch.getResponseBody", { requestId });
    const html = Buffer.from(body, base64Encoded ? "base64" : "utf8").toString();
    const withClip = html.replace(/\\"recorded\\":\{[^}]*\}/, '\\"recorded\\":{\\"free-tiers\\":12}');
    faked = withClip !== html;
    await page.send("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "content-type", value: "text/html; charset=utf-8" }], body: Buffer.from(withClip).toString("base64") });
  });
  await open(0);
  await page.send("Fetch.disable");
  // the real engine has to ask for the file, one way or another
  const asked = () => page.evaluate(`__clips`);
  await type("why free tiers?");
  await says("On purpose.");
  check(faked && (await page.evaluate(`!!${button("Hear it")}`)) && (await asked()) === 0 && (await page.evaluate("__channels")) === 0, "recording, sound off: it offers Hear it and plays nothing");
  await press("Hear it");
  await sleep(500);
  check((await asked()) > 0 && !(await page.evaluate(`!!${button("Hear it")}`)) && (await captioned()), "recording: the press tries to play it, and the caption carries on either way");
  await page.evaluate(`document.querySelector('[aria-label="Turn city sound on"]').click()`);
  await sleep(300);
  await type("why free tiers?");
  await says("On purpose.");
  check(!(await page.evaluate(`!!${button("Hear it")}`)) && (await captioned()), "recording, sound on: it doesn't wait for a press");

  // phones: a button opens the bar
  await size(390, 844, true);
  await open(0);
  check(await page.evaluate(`!${bar}.querySelector("input").offsetParent`), "phone: closed until asked");
  await press("Ask the city");
  await sleep(200);
  const small = await page.evaluate(`[...${bar}.querySelectorAll("button")].filter((b) => b.offsetParent && (b.offsetHeight < 44 || b.offsetWidth < 44)).length`);
  check(small === 0 && (await page.evaluate("document.documentElement.scrollWidth <= innerWidth")), "phone: every button is at least 44 px and nothing is too wide");
  await press("Is he open to work?");
  check(await says("Open to AI engineering roles"), "phone: a chip answers");
});
process.exit(failed);
