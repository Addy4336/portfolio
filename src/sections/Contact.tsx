import { CodeXml, FileText, Link2 } from "lucide-react";
import { BackToTop, SendSignal } from "@/components/SendSignal";

type Props = {
  name: string;
  availability: string;
  location: string;
  joining: string;
  email: string;
  resume: string;
  links: { github?: string; linkedin?: string };
};

/** Contact: the camera looks at the radio tower; reaching out fires a flare from it. */
export function Contact({ name, availability, location, joining, email, resume, links }: Props) {
  const linkClass =
    "inline-flex items-center gap-2 rounded-full border border-line bg-void/70 px-4 py-2 pointer-coarse:min-h-11 text-sm text-paper hover:border-paper/40";

  return (
    <>
      <section id="contact" data-cam="contact" aria-labelledby="contact-title" className="relative flex min-h-[110svh] items-end px-4 pb-16 pt-24 sm:px-8 md:pb-24 beside:items-center beside:pb-16">
        <span data-quiet="" aria-hidden />
        <div className="mx-auto w-full max-w-7xl">
          <div className="max-w-xl">
            <h2 id="contact-title" className="font-display text-5xl font-semibold tracking-tight sm:text-7xl low:text-5xl">
              Send a signal.
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-paper-dim">
              Building something with voice or agents, hiring for it, or curious how something in
              this city works? Say hello.
            </p>
            <p className="mt-5 text-paper">{availability}</p>
            <p className="mt-1 text-paper-dim">{location}</p>
            <p className="mt-1 text-paper-dim">{joining}</p>

            <div className="mt-8 flex flex-wrap gap-2">
              <SendSignal email={email} linkClass={linkClass} />
              {links.github && (
                <a href={links.github} target="_blank" rel="noreferrer" className={linkClass}>
                  <CodeXml size={15} aria-hidden /> GitHub
                </a>
              )}
              {links.linkedin && (
                <a href={links.linkedin} target="_blank" rel="noreferrer" className={linkClass}>
                  <Link2 size={15} aria-hidden /> LinkedIn
                </a>
              )}
              {resume && (
                <a href={resume} target="_blank" rel="noreferrer" className={linkClass}>
                  <FileText size={15} aria-hidden /> Résumé
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="relative border-t border-line bg-void/85 px-4 pb-24 pt-8 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 text-sm text-paper-dim desk:beside:flex-col desk:beside:items-start">
          {/* half the window at most: the command bar floats on the right */}
          <p className="desk:beside:max-w-[50vw]">
            © {name}. The whole city is drawn in code with three.js and React
            Three Fiber: not a single 3D model was downloaded. The cursor, station board and button
            light are adapted from{" "}
            <a href="https://reactbits.dev" target="_blank" rel="noreferrer" className="text-paper underline underline-offset-4">
              React Bits
            </a>
            , and the scroll scenes run on{" "}
            <a href="https://gsap.com" target="_blank" rel="noreferrer" className="text-paper underline underline-offset-4">
              GSAP
            </a>
            .
            <span className="city-off mt-2 block">
              Too much motion?{" "}
              <a href="?tier=0" className="-my-3.5 inline-block py-3.5 text-paper underline underline-offset-4">
                Turn the moving city off
              </a>
            </span>
            <span className="city-on mt-2 hidden">
              The city is standing still.{" "}
              <a href="?tier=auto" className="-my-3.5 inline-block py-3.5 text-paper underline underline-offset-4">
                Turn it back on
              </a>
            </span>
          </p>
          <BackToTop />
        </div>
      </footer>
    </>
  );
}
