// Minimal Chrome DevTools driver shared by the check and measure scripts (no dependencies).
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Launches Chrome with its own profile and port, runs `fn`, and always cleans up. */
export async function withChrome({ headless = true, width = 1440, height = 900, args = [] }, fn) {
  const profile = mkdtempSync(join(tmpdir(), "cdp-"));
  const chrome = spawn(
    CHROME,
    [
      ...(headless ? ["--headless=new"] : []),
      "--remote-debugging-port=0", `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
      "--no-first-run", "--no-default-browser-check", "--mute-audio", ...args, "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  const exited = new Promise((r) => chrome.once("exit", r).once("error", r));
  try {
    const port = await new Promise((resolve, reject) => {
      chrome.once("error", reject);
      let log = "";
      const timer = setTimeout(() => reject(new Error(`Chrome did not start in 40 s: ${log.slice(-600)}`)), 40_000);
      chrome.stderr.on("data", (d) => {
        log += d;
        const m = log.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/);
        if (m) { clearTimeout(timer); resolve(m[1]); }
      });
    });
    const targets = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json());
    const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener("open", r, { once: true }));
    let id = 0;
    const pending = new Map();
    const listeners = [];
    ws.addEventListener("message", (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id) { pending.get(msg.id)?.(msg); pending.delete(msg.id); }
      else listeners.forEach((l) => l(msg));
    });
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const n = ++id;
        pending.set(n, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
        ws.send(JSON.stringify({ id: n, method, params }));
      });
    /** Evaluates an expression (promises are awaited) and returns its value. */
    const evaluate = async (expression) => {
      const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    /** Polls until the expression is truthy; returns false on timeout. */
    const waitFor = async (expression, ms = 20_000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) {
        if (await evaluate(expression).catch(() => false)) return true;
      }
      return false;
    };
    await send("Page.enable");
    await send("Runtime.enable");
    const result = await fn({ send, evaluate, waitFor, on: (l) => listeners.push(l) });
    ws.close();
    return result;
  } finally {
    chrome.kill();
    await exited;
    // Windows can hold profile files briefly after exit; a leftover temp folder is harmless.
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
  }
}
