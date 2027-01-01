import { describe, expect, it } from "vitest";
import { CAMERA_KEYS } from "../cameraKeys";
import { createShelves, readable, wideShot, type Spot } from "./layout";

const overlap = (a: Spot, b: Spot) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("the sign atlas", () => {
  it("fits a full city without overlaps: every sign, plate, card and kiosk", () => {
    const shelves = createShelves(2048, 2048);
    const sizes: [number, number][] = [
      ...Array<[number, number]>(19).fill([512, 160]), // names, gates, nine kiosks, the park's name
      ...Array<[number, number]>(4).fill([512, 192]), // name plates
      [512, 300], [512, 300], [512, 320], [512, 330], [512, 330], [1024, 196], [512, 340], // cards
      ...Array<[number, number]>(3).fill([256, 96]), // language tags
    ];
    const spots = sizes.map(([w, h]) => shelves.take(w, h));
    spots.forEach((a, i) => {
      expect(a).not.toBeNull();
      expect(a!.x + a!.w).toBeLessThanOrEqual(2048);
      expect(a!.y + a!.h).toBeLessThanOrEqual(2048);
      spots.slice(i + 1).forEach((b) => expect(overlap(a!, b!)).toBe(false));
    });
  });

  it("says so when it is full, and reuses what is given back", () => {
    const shelves = createShelves(512, 160);
    const spot = shelves.take(512, 160)!;
    expect(shelves.take(512, 160)).toBeNull();
    shelves.give(spot);
    expect(shelves.take(512, 160)).toEqual(spot);
  });
});

describe("what is shown at which distance", () => {
  it("hides lettering nobody can read", () => {
    expect(readable(4)).toBe(0);
    expect(readable(11)).toBe(1);
  });

  it("puts up the name plates in the hero and contact shots only", () => {
    const wide = Object.entries(CAMERA_KEYS).flatMap(([name, shot]) => [
      ...(wideShot(Math.hypot(...shot.desktop.position), false) > 0 ? [`${name} desktop`] : []),
      ...(wideShot(Math.hypot(...shot.mobile.position), true) > 0 ? [`${name} mobile`] : []),
    ]);
    expect(wide).toEqual(["hero desktop", "hero mobile", "contact desktop", "contact mobile"]);
  });
});
