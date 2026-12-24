/** A rectangle in the sign atlas, in pixels. */
export type Spot = { x: number; y: number; w: number; h: number };

/** Row heights: signs, plates and the timeline, cards. Few heights, so any mounting order packs well. */
const ROWS = [160, 196, 340];

/**
 * Packs signs into one texture in rows ("shelves"). They sit edge to edge: every
 * panel is drawn a few pixels in, which keeps neighbours apart in the mipmaps.
 * A spot that is given back is reused by the next sign of that size.
 */
export function createShelves(width: number, height: number) {
  const shelves: { y: number; h: number; x: number }[] = [];
  const free: Spot[] = [];
  let top = 0;
  return {
    take(w: number, h: number): Spot | null {
      const again = free.findIndex((s) => s.w === w && s.h === h);
      if (again >= 0) return free.splice(again, 1)[0];
      let shelf = shelves.filter((s) => s.h >= h && s.x + w <= width).sort((a, b) => a.h - b.h)[0];
      if (!shelf) {
        const row = ROWS.find((r) => r >= h) ?? h;
        if (w > width || top + row > height) return null;
        shelf = { y: top, h: row, x: 0 };
        shelves.push(shelf);
        top += row;
      }
      const spot = { x: shelf.x, y: shelf.y, w, h };
      shelf.x += w;
      return spot;
    },
    give(spot: Spot) {
      free.push(spot);
    },
  };
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0…1 for lettering `px` screen pixels tall: gone when it can't be read, solid when it can. */
export const readable = (px: number) => smoothstep(6, 8.5, px);

/** 0…1: is the camera pulled back to a whole-city shot (hero, contact)? Phones stand further back in every shot. */
export const wideShot = (distance: number, portrait: boolean) =>
  portrait ? smoothstep(35, 37, distance) : smoothstep(20, 25, distance);

/** On-screen width in pixels of a district's name plate in a whole-city shot. */
export const plateWidth = (viewport: number) => Math.min(124, Math.max(84, viewport * 0.092));
