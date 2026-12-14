type Job = { org: string; role: string; place: string; dates: string; bullets: readonly string[] };
type School = { org: string; degree: string; place: string; dates: string; note: string };

/** Experience and education, from content/site.ts (the résumé's own wording). */
export function Experience({ jobs, schools }: { jobs: readonly Job[]; schools: readonly School[] }) {
  return (
    <section id="experience" aria-labelledby="experience-title" className="relative px-4 py-24 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-3xl rounded-2xl border border-line bg-void/92 p-5 sm:p-8">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-signal">Field log · experience</p>
          <h2 id="experience-title" className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Where I&apos;ve shipped agents.
          </h2>

          {jobs.map((job) => (
            <article key={job.org} className="mt-7">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="font-display text-xl font-semibold">
                  {job.org} <span className="font-sans text-base font-normal text-paper-dim">· {job.role}</span>
                </h3>
                <p className="font-mono text-xs text-paper-dim">
                  {job.place} · {job.dates}
                </p>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-paper-dim marker:text-signal">
                {job.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </article>
          ))}

          <h3 className="mt-9 font-mono text-xs uppercase tracking-[0.18em] text-paper-dim">Education</h3>
          {schools.map((s) => (
            <div key={s.org} className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p>
                <span className="font-display text-lg font-semibold">{s.org}</span>
                <span className="mt-0.5 block text-paper-dim">
                  {s.degree} · {s.note}
                </span>
              </p>
              <p className="font-mono text-xs text-paper-dim">
                {s.place} · {s.dates}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
