/**
 * The Call Exchange's demo call, shared between the 3D phone, the card beside
 * it and the city's click handling. A plain mutable object: it changes with
 * the frame loop and must never trigger a React render.
 *
 * It is a small model of VaaniDesk's booking rule: the model can only propose
 * a slot. Code reads it back, and saves it only after the caller's yes.
 */

/** Fired on window to ring VaaniDesk's phone in the Call Exchange. */
export const EXCHANGE_CALL_EVENT = "exchange:call";

export type CallStep = "idle" | "ringing" | "answered" | "proposed" | "readback" | "waiting" | "saved";

/** What follows each step, and after how many seconds. An idle phone waits to be rung. */
const NEXT: Record<Exclude<CallStep, "idle">, [next: CallStep, seconds: number]> = {
  ringing: ["answered", 2.4],
  answered: ["proposed", 2.2],
  proposed: ["readback", 3.2],
  readback: ["waiting", 3.2],
  waiting: ["saved", 2.8],
  saved: ["idle", 6],
};

export const call = {
  step: "idle" as CallStep,
  /** performance.now() seconds when the step last changed. */
  since: 0,
  /** Bumped on every change, so the card knows to redraw. */
  version: 0,
};

function enter(step: CallStep, now: number) {
  call.step = step;
  call.since = now;
  call.version++;
}

/** Rings the phone. During a call it starts over; a phone that is already ringing just keeps ringing. */
export function ringPhone(now = performance.now() / 1000) {
  if (call.step !== "ringing") enter("ringing", now);
}

/** Called every frame. Moves one step at a time, however long the tab was asleep, so no step is ever skipped. */
export function tickCall(now = performance.now() / 1000) {
  if (call.step === "idle") return;
  const [next, seconds] = NEXT[call.step];
  if (now - call.since >= seconds) enter(next, now);
}

/** Hangs up and clears the card. */
export function resetCall() {
  enter("idle", 0);
}
