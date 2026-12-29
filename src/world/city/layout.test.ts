import { expect, it } from "vitest";
import { CAMERA_KEYS } from "../cameraKeys";
import { generateBuildings } from "./layout";

it("keeps buildings clear of the About camera, where one would black out part of the frame", () => {
  const [x, , z] = CAMERA_KEYS.about.desktop.position;
  const gaps = generateBuildings(["hq", "studio", "estate", "lab", "exchange"]).map((b) =>
    Math.hypot(Math.max(0, Math.abs(b.x - x) - b.w / 2), Math.max(0, Math.abs(b.z - z) - b.d / 2)),
  );
  expect(gaps.length).toBeGreaterThan(0);
  expect(Math.min(...gaps)).toBeGreaterThan(1.2);
});
