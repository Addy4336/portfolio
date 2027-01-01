import { beforeEach, expect, it } from "vitest";
import { Vector3 } from "three";
import { CAMERA_KEYS } from "./cameraKeys";
import { districtToWorld, gateLocal, generateBuildings } from "./city/layout";
import { dive, door, DOOR_REACH, openDoor, shutDoor, veilAt, type View } from "./door";

const buildings = generateBuildings(["hq", "studio", "estate", "lab", "exchange"]);
const shot = (id: string, view: "desktop" | "mobile"): View => {
  const { position, target, fov, frame } = CAMERA_KEYS[`district-${id}` as "district-studio"][view];
  return { pos: new Vector3(...position), target: new Vector3(...target), fov, fx: frame[0], fy: frame[1] };
};

beforeEach(() => void Object.assign(door, { phase: "shut", t: 0 }));

it.each(["desktop", "mobile"] as const)("goes through every gate behind a full veil, and comes back to the same shot (%s)", (view) => {
  for (const id of ["studio", "estate", "lab", "exchange"] as const) {
    const [x, , z] = gateLocal(id, view === "mobile");
    const gate = districtToWorld(id, [x, 0.31, z]);
    const front = districtToWorld(id, [x, 0.31, z - 1]).sub(gate);
    expect(shot(id, view).pos.distanceTo(gate), id).toBeLessThan(DOOR_REACH);
    openDoor(id, gate, front);
    let last = shot(id, view).pos;
    for (let i = 0; i < 200 && door.phase === "in"; i++) {
      const v = shot(id, view);
      dive(v, 1 / 60);
      expect(v.pos.distanceTo(last), `${id} step ${i}`).toBeLessThan(0.45);
      expect(v.pos.y, `${id} height ${i}`).toBeGreaterThan(0.25);
      for (const q of buildings) {
        const inside = Math.abs(v.pos.x - q.x) < q.w / 2 + 0.15 && Math.abs(v.pos.z - q.z) < q.d / 2 + 0.15 && v.pos.y < (q.y ?? 0) + q.h + 0.15;
        expect(inside, `${id} hits a building at ${i}`).toBe(false);
      }
      // the camera's near plane is 0.1: from there on the gate's pane would be cut open
      if (v.pos.clone().sub(gate).dot(front) < 0.15) expect(veilAt(door.t), `${id} veil at ${i}`).toBe(1);
      last = v.pos;
    }
    expect(door.phase).toBe("open");
    shutDoor();
    for (let i = 0; i < 200 && door.phase === "out"; i++) dive(shot(id, view), 1 / 60);
    const v = shot(id, view);
    dive(v, 1 / 60);
    expect(door.phase).toBe("shut");
    expect(v).toEqual(shot(id, view));
  }
});

it("turns round when it is interrupted, and only opens the card with reduced motion", () => {
  openDoor("studio", new Vector3(), new Vector3(0, 0, 1));
  dive(shot("studio", "desktop"), 0.3);
  const reached = door.t;
  shutDoor();
  dive(shot("studio", "desktop"), 0.1);
  expect([door.phase, door.t < reached]).toEqual(["out", true]);

  Object.assign(door, { phase: "shut", t: 0 });
  openDoor("studio", new Vector3(), new Vector3(0, 0, 1), true);
  const v = shot("studio", "desktop");
  dive(v, 1);
  expect([door.phase, v]).toEqual(["open", shot("studio", "desktop")]);
  shutDoor();
  expect(door.phase).toBe("shut");
});
