import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@content/site";
import { CopyEmail } from "@/components/CopyEmail";
import { getProjects } from "@/lib/projects";

const work = `${site.role} working on ${site.focus.join(" and ")}`;

export const metadata: Metadata = {
  title: "The 30-second version",
  description: `${site.name}, ${work}. ${site.availability}. ${site.location}. Projects, experience, résumé and contact on one page.`,
};

const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.name,
  jobTitle: site.role,
  description: site.headline,
  url: site.url,
  email: `mailto:${site.email}`,
  knowsAbout: site.focus,
  alumniOf: site.education.map((s) => ({ "@type": "CollegeOrUniversity", name: s.org })),
  sameAs: Object.values(site.links),
};

const link = "underline decoration-paper/30 underline-offset-4 transition-colors hover:decoration-paper";
const h2 = "font-display text-lg font-semibold tracking-tight";

/** The address behind a link, shown only on paper. */
function PaperUrl({ href }: { href: string }) {
  const url = href.startsWith("/") ? site.url + href : href;
  return <span className="hidden print:inline"> ({url.replace(/^https:\/\/(www\.)?|\/$/g, "")})</span>;
}

/** Everything a recruiter needs, on one screen and one printed page. No 3D here (see Stage). */
export default function QuickPage() {
  const projects = getProjects().filter((p) => p.category === "flagship");
  const [job] = site.experience;
  const [school] = site.education;

  return (
    <main className="quick-page px-4 pb-8 pt-24 sm:px-8 print:p-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }}
      />
      <div className="mx-auto grid max-w-7xl gap-x-20 gap-y-12 lg:grid-cols-[23rem_1fr] print:block">
        <header>
          <h1 className="font-display text-4xl font-semibold leading-none tracking-[-0.03em] sm:text-5xl print:text-3xl">
            {site.name}
          </h1>
          <p className="mt-4 text-paper-dim print:mt-2">{work}</p>
          <p className="mt-6 text-2xl leading-snug print:mt-2 print:text-lg">{site.headline}</p>
          <p className="mt-6 leading-relaxed print:mt-2">
            {site.availability}
            <br />
            {site.location}
            <br />
            {site.joining}
          </p>

          <div className="mt-7 flex flex-wrap gap-2 print:hidden">
            {site.resume && (
              <a
                href={site.resume}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center rounded-full bg-signal px-5 font-medium text-void transition-transform hover:-translate-y-0.5"
              >
                Résumé<span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
            {site.email && <CopyEmail email={site.email} />}
          </div>
          <ul className="mt-4 print:mt-2">
            {site.email && (
              <li>
                <a href={`mailto:${site.email}`} className={`${link} inline-block py-2 print:py-0`}>
                  {site.email}
                </a>
              </li>
            )}
            <li className="flex flex-wrap gap-x-6 print:block">
              <a href={site.links.linkedin} target="_blank" rel="noreferrer" className={`${link} py-2 print:block print:py-0`}>
                LinkedIn<span className="sr-only print:hidden"> (opens in a new tab)</span>
                <PaperUrl href={site.links.linkedin} />
              </a>
              <a href={site.links.github} target="_blank" rel="noreferrer" className={`${link} py-2 print:block print:py-0`}>
                GitHub<span className="sr-only print:hidden"> (opens in a new tab)</span>
                <PaperUrl href={site.links.github} />
              </a>
              {site.resume && (
                <span className="hidden print:block">
                  Résumé
                  <PaperUrl href={site.resume} />
                </span>
              )}
            </li>
          </ul>
          <Link href="/" className={`${link} mt-6 inline-block py-2 text-paper-dim print:hidden`}>
            Explore the full 3D city
          </Link>
        </header>

        <div className="print:mt-6">
          <section aria-labelledby="quick-projects">
            <h2 id="quick-projects" className={h2}>
              Projects
            </h2>
            <ul className="mt-5 space-y-8 print:mt-3 print:space-y-4">
              {projects.map((p) => (
                <li key={p.slug} className="break-inside-avoid">
                  <h3 className="text-2xl font-medium leading-tight print:text-lg">{p.title}</h3>
                  <p className="mt-1 text-paper-dim">{p.tagline}</p>
                  {p.proof && <p className="mt-2 max-w-[70ch] text-lg leading-snug text-pretty print:mt-1 print:text-base">{p.proof}</p>}
                  <p className="mt-2 text-sm text-paper-dim print:mt-1">{p.role}</p>
                  <p className="mt-1 flex flex-wrap gap-x-6 text-sm print:block">
                    {p.links.live && (
                      <a href={p.links.live} target="_blank" rel="noreferrer" className={`${link} py-2 print:block print:py-0`}>
                        Try it live<span className="sr-only print:hidden">: {p.title} (opens in a new tab)</span>
                        <PaperUrl href={p.links.live} />
                      </a>
                    )}
                    <Link href={`/work/${p.slug}/`} className={`${link} py-2 print:block print:py-0`}>
                      Read the case study<span className="sr-only print:hidden">: {p.title}</span>
                      <PaperUrl href={`/work/${p.slug}/`} />
                    </Link>
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <div className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-2 print:mt-6 print:grid-cols-2">
            <section aria-labelledby="quick-experience">
              <h2 id="quick-experience" className={h2}>
                Latest experience
              </h2>
              <p className="mt-3">
                {job.role}, {job.org}
              </p>
              <p className="text-paper-dim">{job.dates}</p>
            </section>
            <section aria-labelledby="quick-education">
              <h2 id="quick-education" className={h2}>
                Education
              </h2>
              <p className="mt-3">{school.degree}</p>
              <p className="text-paper-dim">
                {school.org}, {school.dates}
              </p>
              <p className="text-paper-dim">{school.note}</p>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
