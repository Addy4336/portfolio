"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Item = { href: string; label: string; external?: boolean };

/** The phone menu: a button that opens a panel of section links below the header. */
export function MobileMenu({ items }: { items: Item[] }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    // a tap anywhere outside the menu closes it
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  // the list is hidden as it closes, so hand focus back to the button rather than lose it
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  return (
    <div
      ref={root}
      className="lg:hidden"
      onBlur={(e) => {
        // tabbing past the last item closes the menu
        if (open && !root.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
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
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              // a plain link: the browser jumps to the section natively (with the header's
              // scroll-padding), where a client-side Link to "/#x" on the same page did not
              <a href={item.href} onClick={close} className="block rounded-xl px-4 py-3 text-base text-paper hover:bg-paper/10">
                {item.label}
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
