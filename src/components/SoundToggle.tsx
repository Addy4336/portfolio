"use client";

import { Volume2, VolumeX } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Sound = typeof import("@/lib/ambience");

export function SoundToggle() {
  const [on, setOn] = useState(false);

  // Ready before any press (iPhones only allow sound inside one), but not part of the first download.
  const [sound, setSound] = useState<Sound>();

  useEffect(() => {
    let loaded: Sound | undefined;
    import("@/lib/ambience").then((m) => setSound((loaded = m))).catch(() => {}); // the site is fine silent
    return () => loaded?.stopAmbience();
  }, []);

  // Inside a case study the city is heard through a wall.
  const inside = usePathname().startsWith("/work/");
  useEffect(() => sound?.setMuffle(inside ? 1 : 0), [sound, inside]);

  const toggle = async () => {
    const ready = sound ?? (await import("@/lib/ambience").catch(() => undefined)); // pressed very early, or the first try failed
    if (!ready) return;
    setSound(ready);
    if (on) ready.stopAmbience();
    else ready.startAmbience();
    setOn(!on);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Turn city sound off" : "Turn city sound on"}
      className="grid size-10 place-items-center rounded-full border border-line bg-void/70 text-paper transition-colors hover:border-signal hover:text-signal"
    >
      {on ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />}
    </button>
  );
}
