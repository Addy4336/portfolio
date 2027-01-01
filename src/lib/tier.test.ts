import { afterEach, describe, expect, it, vi } from "vitest";
import { detectTier } from "./tier";

function visit(search: string, webgl2: boolean) {
  vi.stubGlobal("window", { location: { search }, matchMedia: () => ({ matches: false }) });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => (webgl2 ? {} : null) }) });
  return detectTier();
}

afterEach(() => vi.unstubAllGlobals());

it("a city that was turned off stays off on the next page, until it is turned on again", async () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("sessionStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
  const asked = async (search: string) => (await visit(search, true)).reason;
  expect(await asked("?tier=0")).toBe("forced by ?tier");
  expect(await asked("")).toBe("forced by ?tier");
  expect(await asked("?tier=auto")).not.toBe("forced by ?tier");
  expect(await asked("")).not.toBe("forced by ?tier");
});

describe("a forced ?tier", () => {
  it.each(["1", "2", "3"])("?tier=%s falls back to 0 without WebGL2", async (n) => {
    expect((await visit(`?tier=${n}`, false)).tier).toBe(0);
  });
  it("is honoured when WebGL2 works", async () => {
    expect((await visit("?tier=2", true)).tier).toBe(2);
  });
});
