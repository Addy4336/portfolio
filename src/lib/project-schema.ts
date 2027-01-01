import { z } from "zod";

/**
 * The frontmatter every file in content/projects/*.mdx must have.
 * Adding a project = adding one file that satisfies this schema.
 */
export const projectSchema = z.object({
  title: z.string().min(1),
  /** One line, shown on the building's sign and in cards. */
  tagline: z.string().min(1),
  /** Two or three sentences, shown in the district panel on the home page. */
  summary: z.string().min(1),
  status: z.enum(["live", "building", "research", "idea"]),
  /** 0 to 1. Drives how "under construction" the project's building looks. */
  progress: z.number().min(0).max(1),
  /** Optional one-line status shown instead of the construction bar, e.g. "Assistant live, results pending". */
  progressNote: z.string().min(1).optional(),
  /** One checkable fact, shown on the 30-second page. */
  proof: z.string().min(1),
  /** The project's own corner of the city. `auto` takes the next free one of the four blocks. */
  district: z.enum(["studio", "estate", "lab", "exchange", "park", "auto"]).default("auto"),
  year: z.number().int().min(2000).max(2100),
  role: z.string().min(1),
  stack: z.array(z.string().min(1)).min(1),
  links: z
    .object({
      live: z.url().optional(),
      github: z.url().optional(),
      demo: z.url().optional(),
      /** Public API docs, e.g. a Swagger page. */
      docs: z.url().optional(),
      /** A side-by-side page that works without a model, e.g. two versions of a rule. */
      compare: z.url().optional(),
    })
    .default({}),
  /**
   * A demo recording. `src` is the full clip embedded on the case-study page,
   * `poster` its still frame (also used where video can't play). `board` is an
   * optional shorter, smaller silent loop for the screen on the project's
   * building in the 3D city. All paths are under /public.
   */
  video: z
    .object({
      src: z.string().startsWith("/"),
      poster: z.string().startsWith("/"),
      /** What the poster shows, for someone who can't see it. */
      posterAlt: z.string().min(1),
      board: z.string().startsWith("/").optional(),
      /** Still for the board loop, when it is cropped differently from `poster`. */
      boardPoster: z.string().startsWith("/").optional(),
      /** Width ÷ height of `src`; defaults to the InterviewIQ recording's 1904 ÷ 880. */
      aspect: z.number().positive().optional(),
      caption: z.string().optional(),
      /** Length of `src`, shown on its play button. */
      seconds: z.number().int().positive().optional(),
    })
    .optional(),
  /** Path under /public, e.g. /projects/interviewiq/cover.webp */
  cover: z.string().startsWith("/").optional(),
  /** What the cover shows, for the case study of a project without a video. */
  coverAlt: z.string().min(1).optional(),
  /** Width ÷ height of `cover`; the case study crops it to 16:9 without this. */
  coverAspect: z.number().positive().optional(),
  /** Optional per-project colour for its sign and highlights. */
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "accent must be a hex colour like #C8F53A")
    .optional(),
  /** Lower comes first. */
  order: z.number().int().default(100),
});

export type ProjectMeta = z.infer<typeof projectSchema>;
export type Project = ProjectMeta & { slug: string };

export const statusLabel: Record<ProjectMeta["status"], string> = {
  live: "Live",
  building: "In progress",
  research: "Research",
  idea: "Coming soon",
};

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/** Returns the raw YAML header of an MDX source, or null if it has none. */
export function extractFrontmatter(source: string): string | null {
  const match = FRONTMATTER.exec(source);
  return match ? match[1] : null;
}
