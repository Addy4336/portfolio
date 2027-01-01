import type { Project } from "./project-schema";

/** A project's own place: one of the four corner blocks, or the park island, where this city's own model stands. */
export type DistrictId = "studio" | "estate" | "lab" | "exchange" | "park";

export const DISTRICT_NAMES: Record<DistrictId, string> = {
  studio: "Interview Studio",
  estate: "Estate Quarter",
  lab: "Research Lab",
  exchange: "Call Exchange",
  park: "Miniature Park",
};

/** What the 3D city needs to know about a project (serialisable, no MDX). */
export type CityProject = Pick<
  Project,
  "slug" | "title" | "tagline" | "status" | "progress" | "progressNote" | "accent"
> & {
  district: DistrictId;
  /** Where the building's "try it" portal leads, if the project is live. */
  live?: string;
  /** The picture waiting behind that portal. */
  still?: { src: string; aspect: number };
  /** Poster and silent loop for the building's video screen. */
  screen?: { poster: string; board: string };
};

/** What `auto` picks from: the park is only given by name. */
const BLOCKS = (Object.keys(DISTRICT_NAMES) as DistrictId[]).filter((d) => d !== "park");

/**
 * Gives every project its own district: the one it asks for, or with `auto`
 * the next free block. There are four, so one project too many stops the build.
 */
export function assignDistricts(projects: Project[]): CityProject[] {
  // Named districts first, so an `auto` project never takes one.
  const taken = new Set<DistrictId>();
  for (const { slug, district } of projects) {
    if (district === "auto") continue;
    if (taken.has(district)) throw new Error(`content/projects/${slug}.mdx: the ${DISTRICT_NAMES[district]} already has a project`);
    taken.add(district);
  }
  return projects.map((p) => {
    const district = p.district === "auto" ? BLOCKS.find((d) => !taken.has(d)) : p.district;
    if (!district) throw new Error(`content/projects/${p.slug}.mdx: all ${BLOCKS.length} blocks are taken`);
    taken.add(district);
    return {
      slug: p.slug,
      title: p.title,
      tagline: p.tagline,
      status: p.status,
      progress: p.progress,
      progressNote: p.progressNote,
      accent: p.accent,
      district,
      live: p.links.live,
      still: p.video
        ? { src: p.video.poster, aspect: p.video.aspect ?? 1904 / 880 }
        : p.cover
          ? { src: p.cover, aspect: p.coverAspect ?? 16 / 9 }
          : undefined,
      screen: p.video?.board ? { poster: p.video.boardPoster ?? p.video.poster, board: p.video.board } : undefined,
    };
  });
}
