import type { CameraKeyName } from "../world/cameraKeys";

/** What the cursor is over in the 3D city. CityPicker writes it; the custom cursor reads it. */
export type CityTarget = {
  id: string;
  /** Shown big in the label. */
  title: string;
  /** Shown small under it. */
  hint: string;
  /** The page section to fly to on click, by its `data-cam` name. */
  flyTo?: CameraKeyName;
};

type Rect = { left: number; top: number; width: number; height: number };

export const hoverState: {
  target: CityTarget | null;
  /** The target's outline on screen, in page pixels. */
  rect: Rect;
  /** Set by the cursor, which sleeps while nothing moves. */
  wake?: () => void;
} = { target: null, rect: { left: 0, top: 0, width: 0, height: 0 } };
