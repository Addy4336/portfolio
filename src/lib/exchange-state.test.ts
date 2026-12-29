import { beforeEach, describe, expect, it } from "vitest";
import { call, resetCall, ringPhone, tickCall, type CallStep } from "./exchange-state";

/** Runs the clock in small steps and lists every step the call goes through. */
function play(from: number, seconds: number) {
  const seen: CallStep[] = [call.step];
  for (let t = from; t <= from + seconds; t += 0.1) {
    tickCall(t);
    if (call.step !== seen.at(-1)) seen.push(call.step);
  }
  return seen;
}

describe("the demo phone call", () => {
  beforeEach(resetCall);

  it("stays quiet until someone rings", () => {
    expect(play(0, 60)).toEqual(["idle"]);
  });

  it("proposes, reads back and waits before anything is saved, then resets", () => {
    ringPhone(10);
    expect(play(10, 30)).toEqual(["ringing", "answered", "proposed", "readback", "waiting", "saved", "idle"]);
  });

  it("never skips the read-back or the yes, even after a long sleep", () => {
    ringPhone(10);
    const seen = [1000, 2000, 3000, 4000, 5000].map((t) => (tickCall(t), call.step));
    expect(seen).toEqual(["answered", "proposed", "readback", "waiting", "saved"]);
  });

  it("starts over when rung during a call, but not while it is already ringing", () => {
    ringPhone(10);
    ringPhone(11);
    expect(call.since).toBe(10);
    tickCall(13);
    tickCall(16);
    expect(call.step).toBe("proposed");
    ringPhone(17);
    expect(call.step).toBe("ringing");
  });

  it("tells the card to redraw on every change", () => {
    const before = call.version;
    ringPhone(10);
    tickCall(13);
    expect(call.version).toBe(before + 2);
  });
});
