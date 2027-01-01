import { Vector3 } from "three";

/** Through a gate and back. */
const IN_SECONDS = 0.95;
const OUT_SECONDS = 0.8;
/** In front of the gate, at its height: the camera drops to here, then goes straight through. */
const APPROACH = 1.5;
/** A gate further from the camera than this belongs to a district you have not flown to yet. */
export const DOOR_REACH = 10;

export type View = { pos: Vector3; target: Vector3; fov: number; fx: number; fy: number };

/** Plain and mutable: CameraRig flies it, DoorCard.tsx draws the veil and the card. */
export const door = {
  phase: "shut" as "shut" | "in" | "open" | "out",
  /** 0 = the section's own shot, 1 = through the gate. */
  t: 0,
  slug: "",
  gate: new Vector3(),
  /** The way the gate faces. */
  front: new Vector3(),
  /** Set by DoorCard.tsx: how much of the screen's violet to show, and that the phase changed. */
  paint: (() => {}) as (veil: number) => void,
  tell: () => {},
};

const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** The violet is complete before the camera reaches the gate's own pane. */
export const veilAt = (t: number) => ease(0.58, 0.88, t);

/** `still`: reduced motion. The card opens where you are, and nothing moves. */
export function openDoor(slug: string, gate: Vector3, front: Vector3, still = false) {
  if (door.phase !== "shut") return;
  Object.assign(door, { slug, phase: still ? "open" : "in", t: 0 });
  door.gate.copy(gate);
  door.front.copy(front);
  door.tell();
}

/** Back out, from wherever the camera has got to. */
export function shutDoor() {
  if (door.phase === "shut" || door.phase === "out") return;
  door.phase = door.t ? "out" : "shut";
  door.tell();
}

const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];

/** Moves `view` along the way through the gate. It leaves at once, then the gate pulls. */
export function dive(view: View, delta: number) {
  if (door.phase === "shut") return;
  if (door.phase === "in") door.t = Math.min(1, door.t + delta / IN_SECONDS);
  if (door.phase === "out") door.t = Math.max(0, door.t - delta / OUT_SECONDS);
  const { t, gate, front } = door;
  const arrived = door.phase === "in" && t === 1;
  const left = door.phase === "out" && t === 0;
  if (arrived || left) {
    door.phase = arrived ? "open" : "shut";
    door.tell();
  }
  door.paint(veilAt(t));

  const e = 0.3 * t + 0.7 * t ** 3;
  const turn = ease(0, 0.6, t);
  // a curve from the shot, down to the approach, and out the other side
  a.copy(view.pos).multiplyScalar((1 - e) ** 2);
  b.copy(gate).addScaledVector(front, APPROACH).multiplyScalar(2 * e * (1 - e));
  c.copy(gate).addScaledVector(front, -0.2).multiplyScalar(e * e);
  view.pos.copy(a).add(b).add(c);
  view.target.lerp(c.copy(gate).addScaledVector(front, -2), turn);
  view.fov += (52 - view.fov) * e;
  view.fx *= 1 - turn;
  view.fy *= 1 - turn;
}
