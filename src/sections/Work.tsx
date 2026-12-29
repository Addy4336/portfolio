import { ArrowUpRight, CodeXml, Globe } from "lucide-react";
import Link from "next/link";
import { MoreToggle } from "@/components/MoreToggle";
import { StackLine } from "@/components/StackLine";
import { DISTRICT_NAMES, WORKSHOP_PLOTS, type CityProject, type DistrictId } from "@/lib/districts";
import { statusLabel, type Project } from "@/lib/project-schema";

type Props = { projects: Project[]; city: CityProject[] };

// Text sits opposite the district in each camera shot (see cameraKeys.ts).
const TEXT_SIDE: Record<DistrictId, "left" | "right"> = {
  studio: "left",
  estate: "right",
  lab: "left",
  workshop: "right",
};

const DISTRICT_ORDER: DistrictId[] = ["studio", "estate", "lab"];

function Status({ project }: { project: Project }) {
  return (
    <span className="inline-flex items-center gap-2 text-paper">
      {project.status === "live" && <span className="size-1.5 rounded-full bg-signal" aria-hidden />}
      {statusLabel[project.status]}
    </span>
  );
}

/** Each project is a case file: a folder with its status on the tab. */
const FILE = "rounded-b-lg rounded-tr-lg border border-line bg-void/90 p-5 sm:p-7 [@media(max-height:700px)]:md:p-5";

function FileTab({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative -mb-px flex w-fit flex-wrap items-center gap-x-4 rounded-t-lg border border-b-0 border-line bg-void/90 px-5 py-2 text-sm text-paper-dim">
      {children}
    </div>
  );
}

function ProjectPanel({ project, district }: { project: Project; district: DistrictId }) {
  const code = project.links.github && (
    <a
      href={project.links.github}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm pointer-coarse:min-h-11 text-paper hover:border-paper/40"
    >
      <CodeXml size={15} aria-hidden /> Code
    </a>
  );
  // Phones: a short card, with the rest behind "More". Desktop shows it all, reordered by `order`.
  return (
    <article>
      <FileTab>
        <Status project={project} />
        <span>{project.year}</span>
        <span>{DISTRICT_NAMES[district]}</span>
      </FileTab>
      <div className={`${FILE} md:flex md:flex-col`}>
        {(project.cover ?? project.video?.poster) && (
          // width/height reserve the space, so the card never shifts as the image loads
          // eslint-disable-next-line @next/next/no-img-element -- static export, no image optimiser
          <img
            src={project.cover ?? project.video?.poster}
            alt=""
            width={1280}
            height={720}
            loading="lazy"
            decoding="async"
            className="mb-5 w-full rounded-xl border border-line object-cover object-top max-md:hidden md:order-first md:h-32 [@media(max-height:820px)]:md:hidden"
          />
        )}
        <h3 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl [@media(max-height:700px)]:md:text-3xl">{project.title}</h3>
        <p className="mt-2 text-lg leading-snug text-paper">{project.tagline}</p>
        <div className="mt-6 flex flex-wrap gap-2 md:order-last [@media(max-height:700px)]:md:mt-4">
          <Link
            href={`/work/${project.slug}/`}
            className="group inline-flex items-center gap-2 rounded-full bg-signal px-4 py-2 text-sm pointer-coarse:min-h-11 font-medium text-void transition-transform hover:-translate-y-0.5"
          >
            {project.status === "research" || project.status === "idea" ? "Read the notes" : "Read the case study"}
            <ArrowUpRight size={15} aria-hidden />
          </Link>
          {project.links.live && (
            <a
              href={project.links.live}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm pointer-coarse:min-h-11 text-paper hover:border-paper/40"
            >
              <Globe size={15} aria-hidden /> Live
            </a>
          )}
          {code && <span className="contents max-md:hidden">{code}</span>}
        </div>
        <MoreToggle about={project.title} />
        <div className="hidden peer-open:block md:block">
          <p className="mt-3 text-[15px] leading-relaxed text-paper-dim sm:text-base [@media(max-height:700px)]:md:text-[15px] [@media(max-height:700px)]:md:leading-normal">{project.summary}</p>
          <p className="mt-3 text-sm text-paper-dim">
            <span className="text-paper">Role</span> · {project.role}
          </p>
          <StackLine stack={project.stack} className="mt-3 text-sm leading-relaxed text-paper-dim" />
          {project.progressNote ? (
            <p className="mt-3 text-sm text-paper">{project.progressNote}</p>
          ) : project.progress < 1 && (
            <div className="mt-5">
              <div className="flex justify-between text-[13px] text-paper-dim">
                <span>Construction</span>
                <span>{Math.round(project.progress * 100)}%</span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-paper/10">
                <div className="h-full rounded-full bg-signal" style={{ width: `${Math.max(3, project.progress * 100)}%` }} />
              </div>
            </div>
          )}
          {code && <div className="mt-5 md:hidden">{code}</div>}
        </div>
      </div>
    </article>
  );
}

function DistrictSection({ id, children }: { id: DistrictId; children: React.ReactNode }) {
  const right = TEXT_SIDE[id] === "right";
  return (
    <section id={`district-${id}`} data-cam={`district-${id}`} data-cam-hold="0.6" data-text-right={right || undefined} className="relative min-h-[125svh]">
      <div className="sticky top-0 flex min-h-svh items-end px-4 pb-4 pt-24 max-md:has-[details[open]]:static sm:px-8 md:items-center md:pb-0 [@media(max-height:700px)]:md:pt-18">
        <div className="mx-auto w-full max-w-7xl">
          <div className={`md:w-[min(32rem,44vw)] [@media(max-height:700px)]:md:w-[min(35rem,44vw)] ${right ? "md:ml-auto" : ""}`}>{children}</div>
        </div>
      </div>
    </section>
  );
}

/** Work: one pinned chapter per district, the camera flying to each in turn. */
export function Work({ projects, city }: Props) {
  const bySlug = new Map(projects.map((p) => [p.slug, p]));
  const inDistrict = (d: DistrictId) =>
    city.filter((c) => c.district === d).map((c) => bySlug.get(c.slug)!);
  const flagships = DISTRICT_ORDER.flatMap((d) => inDistrict(d).map((p) => ({ p, d })));
  const side = inDistrict("workshop");
  const free = Math.max(0, WORKSHOP_PLOTS - side.length);

  return (
    <div id="work">
      <div className="px-4 pb-8 pt-24 sm:px-8">
        <div className="mx-auto max-w-7xl rounded-2xl bg-void/88 p-5 md:bg-transparent md:p-0">
          <h2 className="max-w-2xl font-display text-3xl font-semibold tracking-tight sm:text-5xl">
            Every project gets its own corner of the city.
          </h2>
          <p className="mt-4 max-w-xl leading-relaxed text-paper-dim">
            The city grows with the work: finished projects stand complete, and the ones in progress
            are still under scaffolding.
          </p>
        </div>
      </div>

      {flagships.map(({ p, d }) => (
        <DistrictSection key={p.slug} id={d}>
          <ProjectPanel project={p} district={d} />
        </DistrictSection>
      ))}

      {side.length > 0 && (
      <DistrictSection id="workshop">
        <FileTab>{DISTRICT_NAMES.workshop}</FileTab>
        <div className={FILE}>
          <h3 className="font-display text-3xl font-semibold tracking-tight">Side projects</h3>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {side.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/work/${p.slug}/`}
                  className="flex items-baseline justify-between gap-4 py-3 hover:text-signal"
                >
                  <span>
                    <span className="font-display">{p.title}</span>
                    <span className="mt-0.5 block text-sm text-paper-dim">{p.tagline}</span>
                  </span>
                  <span className="shrink-0 text-[13px] text-paper-dim">{statusLabel[p.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-paper-dim">
            {free} plot{free === 1 ? "" : "s"} free
          </p>
        </div>
      </DistrictSection>
      )}
    </div>
  );
}
