type Job = { org: string; role: string; place: string; dates: string; bullets: readonly string[] };
type School = { org: string; degree: string; place: string; dates: string; note: string };

/** A stop on the line down the left. */
const Stop = () => (
  <span aria-hidden className="absolute -left-8 top-1.5 size-4 rounded-full border-2 border-paper bg-void sm:-left-12">
    <span data-stop="" className="absolute inset-0.5 rounded-full bg-paper opacity-0" />
  </span>
);

/** Experience and education as stops on one line, from content/site.ts (the résumé's own wording). The route scene draws the bright line (see Scenes). */
export function Experience({ jobs, schools }: { jobs: readonly Job[]; schools: readonly School[] }) {
  return (
    <section id="experience" aria-labelledby="experience-title" className="relative px-4 pb-24 pt-[40svh] sm:px-8 beside:pt-24">
      <div className="mx-auto max-w-7xl">
        <div className="relative max-w-3xl pl-8 sm:pl-12">
          <span className="absolute bottom-2 left-[7px] top-3 w-0.5 bg-paper/20" aria-hidden />
          <span data-route="" className="absolute bottom-2 left-[7px] top-3 w-0.5 origin-top bg-paper" style={{ transform: "scaleY(0)" }} aria-hidden />
          <h2 id="experience-title" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Where I&apos;ve shipped agents.
          </h2>

          {jobs.map((job) => (
            <article key={job.org} className="relative mt-8">
              <Stop />
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="font-display text-xl font-semibold">
                  {job.org} <span className="font-sans text-base font-normal text-paper-dim">· {job.role}</span>
                </h3>
                <p className="text-sm text-paper-dim">
                  {job.place} · {job.dates}
                </p>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-paper-dim marker:text-paper-dim">
                {job.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </article>
          ))}

          <h3 className="mt-12 font-display text-2xl font-semibold tracking-tight">Education</h3>
          {schools.map((s) => (
            <div key={s.org} className="relative mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <Stop />
              <p>
                <span className="font-display text-lg font-semibold">{s.org}</span>
                <span className="mt-0.5 block text-paper-dim">
                  {s.degree} · {s.note}
                </span>
              </p>
              <p className="text-sm text-paper-dim">
                {s.place} · {s.dates}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
