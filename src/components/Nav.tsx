import Link from "next/link";
import { site } from "@content/site";
import { MobileMenu } from "./MobileMenu";
import { SoundToggle } from "./SoundToggle";

const resume = site.resume ? [{ href: site.resume, label: "Résumé", external: true }] : [];

const links = [
  { href: "/#about", label: "About" },
  { href: "/#experience", label: "Experience" },
  { href: "/#pipeline", label: "How I build" },
  { href: "/#work", label: "Work" },
  { href: "/#contact", label: "Contact" },
  ...resume,
];

const mobileLinks = [
  { href: "/#work", label: "Work" },
  { href: "/#about", label: "About" },
  { href: "/#experience", label: "Experience" },
  { href: "/#contact", label: "Contact" },
  ...resume,
];

export function Nav() {
  return (
    // A solid, blurred bar, so nothing on the page ever reads through it.
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-void/80 backdrop-blur-md print:hidden">
      <nav
        aria-label="Main"
        className="relative mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-8"
      >
        <Link href="/" className="group flex items-center gap-2.5 whitespace-nowrap" aria-label={`${site.name}, home`}>
          <span className="relative grid size-2.5 place-items-center">
            <span className="absolute size-2.5 animate-ping rounded-full bg-signal/60" />
            <span className="size-2 rounded-full bg-signal" />
          </span>
          <span className="font-display text-base font-semibold lowercase tracking-tight sm:text-lg">
            {site.name}
          </span>
        </Link>

        <ul className="hidden items-center gap-1 rounded-full border border-line bg-void/70 p-1 lg:flex">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                {...("external" in link ? { target: "_blank", rel: "noreferrer", prefetch: false } : {})}
                className="block rounded-full px-4 py-1.5 text-sm whitespace-nowrap text-paper-dim transition-colors hover:bg-paper/10 hover:text-paper"
              >
                {link.label}
                {"external" in link && <span className="sr-only"> (opens in a new tab)</span>}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <SoundToggle />
          <Link
            href="/#contact"
            className="hidden rounded-full bg-signal px-4 py-2 text-sm font-medium whitespace-nowrap text-void transition-transform hover:-translate-y-0.5 md:block"
          >
            Get in touch
          </Link>
          <MobileMenu items={mobileLinks} />
        </div>
      </nav>
    </header>
  );
}
