import type { CameraKeyName } from "../world/cameraKeys";

/** How far a command has got: 0 listen, 1 think, 2 act, 3 speak; -1 when none is running. Read every frame by the stations. */
export const commandState = { stage: -1 };

/** Fired on window to ask the 3D city to go somewhere. It calls preventDefault() if it is there to answer, and says if it took off. */
export const GO_EVENT = "city:go";
/** A click in the city that asks a question, as if it were typed. `detail` is the words. */
export const ASK_EVENT = "city:ask";
export type GoDetail = { key: CameraKeyName; flying: boolean };

/** Fired on window when a flight ends; `detail` is true if it landed, false if the visitor took over. */
export const FLIGHT_END_EVENT = "city:flight-end";
