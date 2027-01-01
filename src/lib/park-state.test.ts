import { expect, it } from "vitest";
import { generateBuildings } from "../world/city/layout";
import { grown } from "./park-state";

it("builds the model from nothing to everything, and never leaves a roof piece in the air", () => {
  const pieces = generateBuildings();
  expect(pieces.every((b) => grown(0, b.delay) === 0)).toBe(true);
  expect(pieces.every((b) => grown(1, b.delay) === 1)).toBe(true);
  for (let t = 0; t <= 1; t += 0.01) {
    if (grown(t, 2) === 0) continue;
    expect(Math.min(...pieces.filter((b) => b.delay < 2).map((b) => grown(t, b.delay))), `at ${t.toFixed(2)}`).toBe(1);
  }
});
