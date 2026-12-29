import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { site } from "@content/site";
import { CityStatus } from "@/components/CityStatus";
import type { Project } from "@/lib/project-schema";

export function Hero({ projects }: { projects: Project[] }) {
  const districts = projects.filter((p) => p.category === "flagship").length;
  const live = projects.filter((p) => p.status === "live").length;

  return (
    <section
      data-cam="hero"
      aria-labelledby="hero-title"
      className="hero-vignette relative flex min-h-svh flex-col justify-end px-4 pb-18 pt-28 sm:px-8 md:justify-center md:pb-16"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="max-w-2xl">
          <h1
            id="hero-title"
            className="font-display text-[clamp(min(3.5rem,15.5vw),min(13vw,17svh),8.5rem)] font-semibold leading-[0.85] tracking-[-0.04em]"
          >
            {site.name}.
          </h1>
          <p className="mt-5 text-base text-balance text-paper-dim sm:mt-7 sm:text-lg">
            {site.role} working on {site.focus.join(" and ")}
            <span className="block text-paper">
              {site.availability}. {site.location}.
            </span>
          </p>
          <p className="mt-2 max-w-xl text-xl leading-snug text-balance text-paper sm:mt-3 sm:text-3xl">{site.headline}</p>
          <p className="mt-4 hidden max-w-md text-base leading-relaxed text-pretty text-paper-dim sm:block [@media(max-height:700px)]:hidden">
            {site.intro}
          </p>
          <div className="mt-7 flex flex-wrap gap-2 sm:mt-8 sm:gap-3">
            <span className="star-border group relative inline-flex transition-transform hover:-translate-y-0.5">
              <i aria-hidden />
              <a
                href="#district-studio"
                className="relative inline-flex min-h-11 items-center gap-2 rounded-full bg-signal px-4 py-2.5 font-medium text-void ring-[3.5px] ring-void sm:px-5 sm:py-3"
              >
                See InterviewIQ
                <ArrowDown size={16} aria-hidden className="transition-transform group-hover:translate-y-0.5" />
              </a>
            </span>
            {site.resume && (
              <a
                href={site.resume}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-void/60 px-4 py-2.5 font-medium text-paper transition-colors hover:border-paper/40 sm:px-5 sm:py-3"
              >
                Résumé
                <ArrowUpRight size={16} aria-hidden className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
          </div>
          <Link
            href="/quick/"
            className="mt-2 inline-flex min-h-11 items-center text-sm text-paper-dim underline decoration-paper/30 underline-offset-4 transition-colors hover:text-paper"
          >
            In a hurry? The 30-second version
          </Link>
          <div className="mt-4 max-w-md sm:mt-6">
            <CityStatus districts={districts} live={live} />
          </div>
        </div>
      </div>
      <p className="fly-cue pointer-events-none absolute bottom-20 left-1/2 hidden -translate-x-1/2 items-center gap-3 text-sm text-paper-dim md:flex [@media(max-height:700px)]:md:hidden">
        <span className="scroll-cue" aria-hidden />
        Scroll to fly in
      </p>
    </section>
  );
}
