"use client";

import { useEffect, useState, type ComponentType } from "react";
import type { CityProject } from "@/lib/districts";

/** `recorded`: the tower recordings that exist, with their length in seconds. */
type Props = { projects: CityProject[]; recorded: Record<string, number> };

/** Loads "Ask the city" after the page is up, so it is never part of the first download. */
export function CommandBarSlot(props: Props) {
  const [Bar, setBar] = useState<ComponentType<Props>>();
  useEffect(() => {
    import("./CommandBar").then((m) => setBar(() => m.CommandBar)).catch(() => {}); // the page works without it
  }, []);
  return Bar && <Bar {...props} />;
}
