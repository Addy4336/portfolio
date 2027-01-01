/**
 * One camera "shot" per page section. A section opts in with
 * `data-cam="<key>"`; the rig holds that shot while the section is on screen
 * and glides to the next section's shot as you scroll into it.
 *
 * `frame` shifts the whole picture within the viewport (fractions of width and
 * height) so the subject sits beside the text instead of under it.
 */
export type CameraKey = {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  frame: [number, number];
};

export type CameraShot = { desktop: CameraKey; mobile: CameraKey };

/**
 * A shot from just outside a corner district, looking back in towards HQ.
 * `textSide` is where the page text sits, so the district is framed opposite.
 */
function districtShot(cx: number, cz: number, lift: number, textSide: "left" | "right", phoneY = 0.27, frameX = textSide === "left" ? -0.2 : 0.2): CameraShot {
  const len = Math.hypot(cx, cz);
  const ox = cx / len;
  const oz = cz / len;
  return {
    desktop: {
      position: [cx + ox * 5.2, 3.5 + lift, cz + oz * 5.2],
      target: [cx - ox * 0.3, 0.95 + lift * 0.5, cz - oz * 0.3],
      fov: 40,
      frame: [frameX, 0.03],
    },
    mobile: {
      position: [cx + ox * 7, 5.2 + lift, cz + oz * 7],
      target: [cx - ox * 0.3, 0.9 + lift * 0.5, cz - oz * 0.3],
      fov: 44,
      frame: [0, phoneY],
    },
  };
}

/**
 * A district on its case-study page: its billboard stays hidden behind the page's picture and its name sign shows above it.
 * The page lays that picture out higher in windows up to 700 px tall, so those can have a `short` frame. Where that leaves
 * no room for the sign under the header (Estate, Exchange), the sign stays behind the picture too rather than being cut in half.
 */
function workShot(shot: CameraShot, tall: CameraKey["frame"], short = tall): CameraShot {
  const { position, target, fov } = shot.desktop;
  const desktop: CameraKey = {
    position,
    target,
    fov,
    get frame() {
      return typeof window !== "undefined" && window.innerHeight <= 700 ? short : tall;
    },
  };
  return { ...shot, desktop };
}

/** From beyond the park island (Park.tsx), on the line through the model's tower and HQ: the model in front, the real city behind it. */
const PARK_SHOT: CameraShot = {
  desktop: { position: [-16.2, 2.6, -4.26], target: [-10.6, 1.72, -2.79], fov: 45, frame: [-0.2, 0.02] },
  mobile: { position: [-18.4, 3.7, -4.84], target: [-10.6, 1.5, -2.79], fov: 44, frame: [0, 0.2] },
};

export const CAMERA_KEYS = {
  hero: {
    desktop: { position: [17, 13, 18], target: [0, 1, 0], fov: 30, frame: [-0.34, 0.02] },
    mobile: { position: [22, 19, 24], target: [0, 1.2, 0], fov: 34, frame: [0, 0.27] },
  },
  // Low angle on Adi standing on the HQ plaza, the tower rising behind.
  about: {
    desktop: { position: [2.35, 0.95, 3.35], target: [0.3, 0.75, 1.0], fov: 40, frame: [0.21, 0] },
    mobile: { position: [2.35, 1, 3.35], target: [0.3, 0.5, 1.1], fov: 44, frame: [0, 0.24] },
  },
  // High over the island so the whole transit loop and its four stations show.
  pipeline: {
    desktop: { position: [6.4, 13, 9.6], target: [0.2, 0, 0.5], fov: 38, frame: [-0.21, 0.03] },
    mobile: { position: [12.5, 27, 17.5], target: [0, 0, 0.6], fov: 40, frame: [0, 0.29] },
  },
  "district-studio": districtShot(4, -4, 0.1, "left", 0.19, -0.16), // leaves room for what Alex says, at the right edge
  "district-estate": districtShot(-4, -4, 0.1, "right", 0.19),
  "district-lab": districtShot(4, 4, 0.5, "left", 0.19),
  "district-exchange": districtShot(-4, 4, 0, "right", 0.19),
  "district-park": PARK_SHOT,
  // From beyond the radio tower (RadioTower.tsx), looking back: the tower beside the text, the city behind it.
  contact: {
    desktop: { position: [-3.4, 4.2, -27], target: [2.5, 4.2, -13], fov: 38, frame: [-0.15, 0.02] },
    mobile: { position: [-6, 6, -35], target: [2.5, 3.6, -13], fov: 52, frame: [0.15, 0.275] },
  },
  // Case-study pages: the same districts, always framed right of the text.
  "work-studio": workShot(districtShot(4, -4, 0.1, "left"), [-0.2, -0.1], [-0.2, 0.052]),
  "work-estate": workShot(districtShot(-4, -4, 0.1, "left"), [-0.265, -0.0715]),
  "work-lab": districtShot(4, 4, 0.5, "left"),
  "work-exchange": workShot(districtShot(-4, 4, 0, "left"), [-0.2, -0.055]),
  "work-park": PARK_SHOT,
} satisfies Record<string, CameraShot>;

/** Which of the two shots the camera is using, set by CameraRig on every frame. Tablets and phones held sideways use the phone ones. */
export const framing = { phone: false };

export type CameraKeyName = keyof typeof CAMERA_KEYS;
