import { site } from "@content/site";
import { CommandBarSlot } from "@/components/CommandBarSlot";
import { assignDistricts } from "@/lib/districts";
import { getProjects } from "@/lib/projects";
import type { Project } from "@/lib/project-schema";
import { Contact } from "@/sections/Contact";
import { OffClock } from "@/sections/OffClock";
import { Work } from "@/sections/Work";
import { About } from "@/sections/About";
import { Readouts, type Readout } from "@/sections/Readouts";
import { Hero } from "@/sections/Hero";
import { Experience } from "@/sections/Experience";
import { Pipeline } from "@/sections/Pipeline";
import { Toolbox } from "@/sections/Toolbox";

/** HQ readouts for the About section, derived from the project files. */
function readoutsFor(projects: Project[]): Readout[] {
  const titles = (status: Project["status"]) =>
    projects.filter((p) => p.status === status).map((p) => p.title).join(", ");
  const rows: Readout[] = [
    { label: "Focus", value: site.focus.join(" · ") },
    { label: "Live", value: titles("live") },
    { label: "Building", value: titles("building") },
    { label: "Researching", value: titles("research") },
  ];
  return rows.filter((r) => r.value);
}

export default function Home() {
  const projects = getProjects();
  const city = assignDistricts(projects);
  return (
    <main>
      <Hero projects={projects} />
      <About story={site.story}>
        <Readouts readouts={readoutsFor(projects)} />
      </About>
      <Experience jobs={site.experience} schools={site.education} />
      <Pipeline stages={site.pipeline} />
      <Toolbox tools={site.toolbox} />
      <Work projects={projects} city={city} />
      <OffClock items={site.offClock} />
      <Contact
        name={site.name}
        availability={site.availability}
        location={site.location}
        joining={site.joining}
        email={site.email}
        resume={site.resume}
        links={site.links}
      />
      <CommandBarSlot projects={city} />
    </main>
  );
}
