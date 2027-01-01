"use client";

import { ChevronDown } from "lucide-react";

/**
 * Phones only: opens the rest of a project card. The details sit right after this element
 * and show through `peer-open:`, so it works without JavaScript. The script only keeps the
 * top of the card in view, because an opened card grows upwards from the bottom of the screen.
 */
export function MoreToggle({ about }: { about: string }) {
  return (
    <details
      className="group peer desk:hidden"
      onToggle={(e) => {
        const card = e.currentTarget.closest("article");
        if (e.currentTarget.open && card && card.getBoundingClientRect().top < 80) card.scrollIntoView();
      }}
    >
      <summary className="mt-2 -mb-2 flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 pr-3 text-sm text-paper [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">More</span>
        <span className="hidden group-open:inline">Less</span>
        <span className="sr-only">about {about}</span>
        <ChevronDown size={15} className="group-open:rotate-180" aria-hidden />
      </summary>
    </details>
  );
}
