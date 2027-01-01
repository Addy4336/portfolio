import { describe, expect, it } from "vitest";
import { assignDistricts } from "./districts";
import type { Project } from "./project-schema";

const base: Omit<Project, "slug" | "district" | "order"> = {
  title: "T",
  tagline: "t",
  summary: "s",
  status: "live",
  proof: "p",
  progress: 1,
  year: 2026,
  role: "r",
  stack: ["x"],
  links: {},
};
const p = (slug: string, district: Project["district"], order: number): Project => ({
  ...base,
  slug,
  district,
  order,
});

describe("assignDistricts", () => {
  it("honours explicit districts and fills auto ones with what's free", () => {
    const out = assignDistricts([
      p("a", "auto", 1),
      p("b", "studio", 2),
      p("c", "auto", 3),
    ]);
    expect(out.map((c) => [c.slug, c.district])).toEqual([
      ["a", "estate"],
      ["b", "studio"],
      ["c", "lab"],
    ]);
  });

  it("stops the build when two projects want one district, or there are more than four", () => {
    expect(() => assignDistricts([p("a", "lab", 1), p("b", "lab", 2)])).toThrow(/b\.mdx.*Research Lab/);
    expect(() => assignDistricts([1, 2, 3, 4, 5].map((n) => p(`p${n}`, "auto", n)))).toThrow(/p5\.mdx.*taken/);
  });

  it("only exposes serialisable city fields", () => {
    const [c] = assignDistricts([p("a", "auto", 1)]);
    expect(Object.keys(c).sort()).toEqual(
      ["accent", "district", "live", "progress", "progressNote", "screen", "slug", "status", "still", "tagline", "title"].sort(),
    );
  });

  it("hands a project's live link and video screen to the city", () => {
    const withMedia: Project = {
      ...p("iq", "studio", 1),
      links: { live: "https://example.com/" },
      video: { src: "/v.mp4", poster: "/p.jpg", posterAlt: "A product", board: "/b.mp4" },
    };
    const [c] = assignDistricts([withMedia]);
    expect(c.live).toBe("https://example.com/");
    expect(c.screen).toEqual({ poster: "/p.jpg", board: "/b.mp4" });
    // a clip without a board loop gets no screen
    const [d] = assignDistricts([{ ...withMedia, video: { src: "/v.mp4", poster: "/p.jpg", posterAlt: "A product" } }]);
    expect(d.screen).toBeUndefined();
  });
});
