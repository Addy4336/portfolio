import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { phoneView } from "./cameraKeys";

test("the page and the camera agree on when the text sits beside the city", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const rule = css.match(/@custom-variant beside \{\s*@media \(min-width: (\d+)px\) and \(min-aspect-ratio: (\d+)\/(\d+)\)/);
  const [width, across, down] = rule!.slice(1).map(Number);
  const height = (width * down) / across; // the narrowest window, at its tallest
  expect(phoneView({ width, height: Math.floor(height) })).toBe(false);
  expect(phoneView({ width, height: Math.ceil(height) + 1 })).toBe(true);
  expect(phoneView({ width: width - 1, height: 400 })).toBe(true);
});
