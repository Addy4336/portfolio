// Prints resume/resume.html to public/resume.pdf with headless Chrome (real
// text, real links: what ATS parsers and recruiters read).
//   npm run resume
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const SRC = join(process.cwd(), "resume", "resume.html");
const OUT = join(process.cwd(), "public", "resume.pdf");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), "resume-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9335", `--user-data-dir=${profile}`, "about:blank"], {
  stdio: "ignore",
});
try {
  let targets;
  for (let i = 0; i < 50 && !targets; i++) {
    await sleep(200);
    targets = await fetch("http://127.0.0.1:9335/json").then((r) => r.json()).catch(() => null);
  }
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    }
  });
  const send = (method, params = {}) =>
    new Promise((res) => {
      const i = ++id;
      pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params }));
    }).then((m) => {
      if (m.error) throw new Error(`${method}: ${m.error.message}`);
      return m.result;
    });

  await send("Page.enable");
  await send("Page.navigate", { url: pathToFileURL(SRC).href });
  await sleep(1500);
  const { data } = await send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true });
  writeFileSync(OUT, Buffer.from(data, "base64"));
  console.log("wrote", OUT);
  ws.close();
} finally {
  chrome.kill();
}
