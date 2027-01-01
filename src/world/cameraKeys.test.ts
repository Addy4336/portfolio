import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { BESIDE } from "./cameraKeys";

test("the page and the camera ask the same question about where the text sits", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const asked = [...css.matchAll(/(?:@custom-variant beside \{\s*@media|@media not all and) (.+?) \{/g)].map((m) => m[1]);
  expect(asked.length).toBeGreaterThan(2);
  expect(new Set(asked)).toEqual(new Set([BESIDE]));
});
