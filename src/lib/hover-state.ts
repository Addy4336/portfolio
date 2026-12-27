import type { CameraKeyName } from "../world/cameraKeys";

/** What the cursor is over in the 3D city, shared with the hover label. */
export type CityTarget = {
  id: string;
  /** Shown big in the label. */
  title: string;
  /** Shown small under it. */
  hint: string;
  /** The page section to fly to on click, by its `data-cam` name. */
  flyTo?: CameraKeyName;
};

export const hoverState: { target: CityTarget | null } = { target: null };

export const HOVER_CLICK_EVENT = "city:click";
