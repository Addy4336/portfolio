"use client";

import { useCallback } from "react";
import { palette } from "../palette";
import { SignBoard } from "../signs/SignAtlas";

type SignProps = {
  lines: [string, string?];
  width?: number;
  position?: [number, number, number];
  /** Face the camera (billboard) instead of a fixed direction. */
  billboard?: boolean;
  rotationY?: number;
  accent?: string;
};

const SIZE = [512, 160] as const;
const PLATE = [512, 192] as const;

function panel(ctx: CanvasRenderingContext2D, [w, h]: readonly [number, number], accent: string, line: number) {
  ctx.fillStyle = "rgba(7, 8, 12, 0.88)";
  ctx.strokeStyle = accent;
  ctx.lineWidth = line;
  ctx.beginPath();
  ctx.roundRect(line, line, w - line * 2, h - line * 2, 26);
  ctx.fill();
  ctx.stroke();
}

/** Sets the largest `weight` Unbounded that fits `text` in `width`, and returns its size. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number, max: number) {
  let size = max;
  do ctx.font = `600 ${size}px Unbounded, system-ui, sans-serif`;
  while (ctx.measureText(text).width > width && (size -= 2) > 26);
  return size;
}

/**
 * A small lit sign with the site's own fonts: a mono label line and a
 * display-font title. No font files or text geometry to download.
 */
export function Sign({ lines, width = 1.4, position, billboard = true, rotationY = 0, accent = palette.signal, kind }: SignProps & { kind?: "name" }) {
  const [label, title] = lines;
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      const [W, H] = SIZE;
      panel(ctx, SIZE, accent, 4);
      ctx.fillStyle = accent;
      if (!title) {
        // A one-line sign (e.g. ON AIR): big, centred.
        ctx.textAlign = "center";
        ctx.font = '600 64px "Geist Mono", ui-monospace, monospace';
        ctx.fillText(label.toUpperCase(), W / 2, H / 2 + 2);
        return;
      }
      ctx.font = '500 26px "Geist Mono", ui-monospace, monospace';
      ctx.fillText(label.toUpperCase(), 34, 48);
      ctx.fillStyle = palette.paper;
      fit(ctx, title, W - 68, 54);
      ctx.fillText(title, 34, 106);
    },
    [label, title, accent],
  );
  return (
    <SignBoard size={SIZE} width={width} letters={title ? 54 : 64} kind={kind} position={position} billboard={billboard} rotationY={rotationY} draw={draw} />
  );
}

/**
 * A district's own sign, plus the plate that replaces it in whole-city shots:
 * just the district's name, on two lines, big enough to read from there.
 */
export function NameSign({ district, plateAt, ...sign }: SignProps & { district: string; plateAt: [number, number, number] }) {
  const { accent = palette.signal } = sign;
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      const [first, second] = district.split(" ");
      panel(ctx, PLATE, accent, 7);
      ctx.fillStyle = palette.paper;
      // both words at the size the longer one needs
      const size = Math.min(fit(ctx, first, PLATE[0] - 80, 70), fit(ctx, second, PLATE[0] - 80, 70));
      ctx.font = `600 ${size}px Unbounded, system-ui, sans-serif`;
      ctx.fillText(first, 40, 62);
      ctx.fillText(second, 40, 134);
    },
    [district, accent],
  );
  return (
    <>
      <Sign {...sign} kind="name" />
      <SignBoard size={PLATE} width={1} letters={70} kind="plate" position={plateAt} draw={draw} />
    </>
  );
}
