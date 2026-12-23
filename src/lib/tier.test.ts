import { afterEach, describe, expect, it, vi } from "vitest";
import { detectTier } from "./tier";

function visit(search: string, webgl2: boolean) {
  vi.stubGlobal("window", { location: { search }, matchMedia: () => ({ matches: false }) });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => (webgl2 ? {} : null) }) });
  return detectTier();
}

afterEach(() => vi.unstubAllGlobals());

describe("a forced ?tier", () => {
  it.each(["1", "2", "3"])("?tier=%s falls back to 0 without WebGL2", async (n) => {
    expect((await visit(`?tier=${n}`, false)).tier).toBe(0);
  });
  it("is honoured when WebGL2 works", async () => {
    expect((await visit("?tier=2", true)).tier).toBe(2);
  });
});
