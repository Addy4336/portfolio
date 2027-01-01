import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, BookOpen, CodeXml, Globe } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DemoVideo } from "@/components/DemoVideo";
import { StackLine } from "@/components/StackLine";
import { assignDistricts, DISTRICT_NAMES } from "@/lib/districts";
import { getProject, getProjects } from "@/lib/projects";
import { statusLabel } from "@/lib/project-schema";

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return getProjects().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);
  return project ? { title: project.title, description: `${project.tagline}. ${project.summary}` } : {};
}

/**
 * A case study. The 3D city stays mounted behind it: the camera settles on
 * this project's district (data-cam="work-<district>"), so arriving from
 * the Work section is one continuous move.
 */
export default async function WorkPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();
  const { default: Body } = await import(`@content/projects/${slug}.mdx`);

  const all = getProjects();
  const district = assignDistricts(all).find((c) => c.slug === slug)!.district;
  const next = all[(all.findIndex((p) => p.slug === slug) + 1) % all.length];

  const facts: [string, string][] = [
    ["Status", statusLabel[project.status]],
    ["Year", String(project.year)],
    ["District", DISTRICT_NAMES[district]],
    ["Role", project.role],
  ];

  const shot = project.video ? (
    <DemoVideo src={project.video.src} poster={project.video.poster} posterAlt={project.video.posterAlt} seconds={project.video.seconds} title={project.title} aspect={project.video.aspect} />
  ) : project.cover ? (
    // eslint-disable-next-line @next/next/no-img-element -- static export, no image optimiser
    <img data-hero-shot="" src={project.cover} alt={project.coverAlt ?? ""} className="w-full object-cover object-top" style={{ aspectRatio: project.coverAspect ?? 16 / 9 }} />
  ) : null;

  return (
    <main className="work-page">
      <section
        data-cam={`work-${district}`}
        className="work-hero relative flex min-h-[88svh] flex-col justify-end px-4 pb-12 pt-20 sm:px-8 md:pt-28 [@media(max-height:700px)]:md:pb-6 [@media(max-height:700px)]:md:pt-20"
      >
        <div className="mx-auto grid w-full max-w-7xl gap-x-12 gap-y-6 md:grid-cols-2 md:items-end [@media(max-height:700px)]:md:items-start">
          <div>
            <Link
              href={`/#district-${district}`}
              className="inline-flex items-center gap-2 text-sm text-paper hover:underline pointer-coarse:-my-3 pointer-coarse:min-h-11"
            >
              <ArrowLeft size={14} aria-hidden /> Back to the city
            </Link>
            <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight lg:text-5xl xl:text-6xl [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:lg:text-4xl">{project.title}</h1>
            <p className="mt-3 max-w-xl text-xl leading-snug text-paper lg:text-2xl [@media(max-height:700px)]:mt-1.5 [@media(max-height:700px)]:text-lg [@media(max-height:700px)]:leading-snug">{project.tagline}</p>
            <dl className="mt-6 grid max-w-xl grid-cols-3 gap-x-4 gap-y-3 border-t border-line pt-5 text-[15px] [@media(max-height:700px)]:mt-3 [@media(max-height:700px)]:gap-y-1.5 [@media(max-height:700px)]:pt-3">
              {facts.map(([label, value]) => (
                <div key={label} className="last:col-span-full">
                  <dt className="text-[13px] text-paper-dim">{label}</dt>
                  <dd className="mt-0.5 text-paper">{value}</dd>
                </div>
              ))}
            </dl>
            <StackLine stack={project.stack} className="mt-4 max-w-xl text-[15px] leading-relaxed text-paper-dim [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:leading-normal" />
            {(project.links.live || project.links.github || project.links.demo || project.links.docs) && (
              <div className="mt-6 flex flex-wrap gap-2 [@media(max-height:700px)]:mt-3">
                {project.links.live && (
                  <a href={project.links.live} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-signal px-4 py-2 text-sm pointer-coarse:min-h-11 font-medium text-void">
                    <Globe size={15} aria-hidden /> Try it live
                  </a>
                )}
                {project.links.demo && (
                  <a href={project.links.demo} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm pointer-coarse:min-h-11 text-paper hover:border-paper/40">
                    Watch the demo
                  </a>
                )}
                {project.links.docs && (
                  <a href={project.links.docs} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm pointer-coarse:min-h-11 text-paper hover:border-paper/40">
                    <BookOpen size={15} aria-hidden /> API docs
                  </a>
                )}
                {project.links.github && (
                  <a href={project.links.github} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm pointer-coarse:min-h-11 ${project.links.live ? "border border-line text-paper hover:border-paper/40" : "bg-signal font-medium text-void"}`}>
                    <CodeXml size={15} aria-hidden /> Read the code
                  </a>
                )}
                {project.links.compare && (
                  <a href={project.links.compare} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm pointer-coarse:min-h-11 text-paper hover:border-paper/40">
                    Compare rule versions
                  </a>
                )}
              </div>
            )}
            {project.progressNote && <p className="mt-3 text-sm text-paper">{project.progressNote}</p>}
          </div>
          {shot && (
            <figure className="border border-line bg-void/95 max-md:order-first">
              {shot}
              {project.video?.caption && <figcaption className="px-4 py-3 text-sm leading-relaxed text-paper-dim [@media(max-height:700px)]:leading-normal">{project.video.caption}</figcaption>}
            </figure>
          )}
        </div>
      </section>

      <div className="relative px-4 pb-24 sm:px-8">
        <article className="prose-city mx-auto max-w-3xl rounded-3xl border border-line bg-void/97 px-5 py-10 sm:px-12 sm:py-14">
          <p className="text-lg leading-relaxed text-paper">{project.summary}</p>
          <Body />
        </article>

        {next.slug !== slug && (
          <Link
            href={`/work/${next.slug}/`}
            className="group mx-auto mt-6 flex max-w-3xl items-center justify-between gap-4 rounded-3xl border border-line bg-void/97 px-5 py-6 transition-colors hover:border-signal/60 sm:px-12"
          >
            <span>
              <span className="text-sm text-paper-dim">Next district</span>
              <span className="mt-1 block font-display text-2xl">{next.title}</span>
              <span className="mt-1 block text-sm text-paper-dim">{next.tagline}</span>
            </span>
            <ArrowRight size={22} aria-hidden className="shrink-0 text-signal transition-transform group-hover:translate-x-1" />
          </Link>
        )}
      </div>
    </main>
  );
}
