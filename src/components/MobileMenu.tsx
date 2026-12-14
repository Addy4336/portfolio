"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Item = { href: string; label: string; external?: boolean };

/** The phone menu: a button that opens a panel of section links below the header. */
export function MobileMenu({ items }: { items: Item[] }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="lg:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((o) => !o)}
        className="grid size-10 place-items-center rounded-full border border-line bg-void/70 text-paper"
      >
        {open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
      </button>
      <ul
        id="mobile-menu"
        hidden={!open}
        className="absolute inset-x-4 top-full mt-2 rounded-2xl border border-line bg-void/95 p-2 shadow-xl backdrop-blur-md"
      >
        {items.map((item) => (
          <li key={item.href}>
            {item.external ? (
              <a
                href={item.href}
                target="_blank"
                rel="noreferrer"
                onClick={close}
                className="block rounded-xl px-4 py-3 text-base text-paper hover:bg-paper/10"
              >
                {item.label}
              </a>
            ) : (
              <Link href={item.href} onClick={close} className="block rounded-xl px-4 py-3 text-base text-paper hover:bg-paper/10">
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
