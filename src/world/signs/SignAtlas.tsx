"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import {
  CanvasTexture,
  DataTexture,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from "three";
import { framing } from "../cameraKeys";
import { TOWER } from "../city/layout";
import { createShelves, plateWidth, readable, wideShot, type Spot } from "./layout";

const SIZE = 2048;
const MAX = 48;
/** The page's fixed header and a little air, in pixels. */
const HEADER = 76;
/** Name plates are drawn at this share of their distance. */
const PLATE_NEARER = 0.5;
/** Drawing text is slow, so a busy frame paints only this many signs and leaves the rest for the next one. */
const PAINTS_PER_FRAME = 2;
/** The scene's fog (Scene.tsx), applied to signs as a fade. */
const FOG = 0.022;

export type Board = {
  anchor: Group;
  spot: Spot;
  width: number;
  /** "name": a district's own sign. "plate": the big name that stands in for it in whole-city shots. */
  kind: "sign" | "name" | "plate";
  billboard: boolean;
  /** Height in canvas pixels of the lettering that has to be readable. */
  letters: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
  /** Set to have it drawn again. */
  dirty: boolean;
  painted: boolean;
  /** Was it on screen and readable in the last frame? */
  shown: boolean;
};

type Atlas = { boards: Set<Board>; shelves: ReturnType<typeof createShelves> };
const AtlasContext = createContext<Atlas | null>(null);

/** Cards that have faded out, by picker id: a click shouldn't land on something nobody can see. */
export const hiddenCards = new Set<string>();

type BoardProps = Partial<Pick<Board, "kind" | "billboard">> &
  Pick<Board, "width" | "letters" | "draw"> & {
    /** Canvas size in pixels. */
    size: readonly [number, number];
    position?: [number, number, number];
    rotationY?: number;
    pickId?: string;
    /** Filled with the live board, for cards that redraw themselves. */
    handle?: RefObject<Board | null>;
  };

/** One lit panel (a sign, card or label). It draws nothing itself: SignAtlas draws all of them in one call. */
export function SignBoard({ size, width, letters, draw, kind = "sign", billboard = true, position, rotationY = 0, pickId, handle }: BoardProps) {
  const atlas = useContext(AtlasContext)!;
  const anchor = useRef<Group>(null);
  const board = useRef<Board | null>(null);
  const [w, h] = size;

  useEffect(() => {
    const spot = atlas.shelves.take(w, h);
    if (!spot) return console.warn("The sign atlas is full; a sign is missing.");
    const b: Board = { anchor: anchor.current!, spot, width, kind, billboard, letters, draw, dirty: true, painted: false, shown: false };
    board.current = b;
    if (handle) handle.current = b;
    atlas.boards.add(b);
    return () => {
      atlas.boards.delete(b);
      atlas.shelves.give(spot);
      board.current = null;
      if (handle) handle.current = null;
    };
  }, [atlas, w, h, width, kind, billboard, letters, draw, handle]);

  useFrame(() => {
    if (!pickId || !board.current) return;
    if (board.current.shown) hiddenCards.delete(pickId);
    else hiddenCards.add(pickId);
  });

  return <group ref={anchor} position={position} rotation-y={rotationY} />;
}

function useAtlasMesh() {
  return useMemo(() => {
    // Filled piece by piece with copyTextureToTexture, so there is no 16 MB canvas behind it.
    const texture = new DataTexture(null, SIZE, SIZE);
    texture.source.dataReady = false;
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;

    const geometry = new PlaneGeometry(1, 1);
    const rect = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage);
    const fade = new InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(DynamicDrawUsage);
    geometry.setAttribute("aRect", rect);
    geometry.setAttribute("aFade", fade);

    const material = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false, fog: false });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 aRect;\nattribute float aFade;\nvarying float vFade;")
        // the texture's rows run top to bottom, like the canvas they came from
        .replace("#include <uv_vertex>", "vMapUv = aRect.xy + vec2(uv.x, 1.0 - uv.y) * aRect.zw;\nvFade = aFade;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vFade;")
        .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.a *= vFade;");
    };
    material.customProgramCacheKey = () => "city-signs";

    const mesh = new InstancedMesh(geometry, material, MAX);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2; // over glows and glass
    mesh.count = 0;

    const canvas = document.createElement("canvas");
    return { texture, mesh, rect, fade, scratch: new CanvasTexture(canvas), ctx: canvas.getContext("2d")! };
  }, []);
}

/** False until every sign has been drawn once. Precompile waits for it, so the drawing isn't seen as a stutter. */
export const signs = { painted: false };

const up = new Vector3(0, 1, 0);

/**
 * Every sign and card in the city, from one texture in one draw call. Signs
 * too small to read fade out, and in whole-city shots each district's sign
 * gives way to a bigger name plate that keeps its size on screen.
 */
export function SignAtlas({ children }: { children: ReactNode }) {
  const atlas = useMemo<Atlas>(() => ({ boards: new Set(), shelves: createShelves(SIZE, SIZE) }), []);
  const { texture, mesh, rect, fade, scratch, ctx } = useAtlasMesh();
  const viewport = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const fonts = useRef(false);
  /** The frame loop has started. */
  const running = useRef(false);
  const tmp = useMemo(
    () => ({ pos: new Vector3(), view: new Vector3(), scale: new Vector3(), size: new Vector3(), turn: new Quaternion(), matrix: new Matrix4(), at: new Vector2() }),
    [],
  );
  const shown = useMemo<{ board: Board; depth: number; opacity: number; matrix: Matrix4 }[]>(
    () => Array.from({ length: MAX }, () => ({ board: null!, depth: 0, opacity: 0, matrix: new Matrix4() })),
    [],
  );

  useEffect(() => {
    // Draw once, in the right fonts; a font that never arrives doesn't hold the signs back for long.
    let live = true;
    const go = () => {
      if (!live) return;
      // late fonts after the timeout: draw again
      if (fonts.current) atlas.boards.forEach((b) => (b.dirty = true));
      fonts.current = true;
    };
    const wanted = ["600 54px Unbounded", "700 60px Unbounded", '500 26px "Geist Mono"', '600 26px "Geist Mono"', "500 24px Geist"];
    const timer = window.setTimeout(go, 1200);
    Promise.all(wanted.map((f) => document.fonts.load(f)))
      .then(() => {
        window.clearTimeout(timer);
        go();
      })
      .catch(() => {});
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [atlas]);

  useEffect(
    () => () => {
      texture.dispose();
      scratch.dispose();
      mesh.geometry.dispose();
      (mesh.material as MeshBasicMaterial).dispose();
      mesh.dispose();
      hiddenCards.clear();
    },
    [texture, scratch, mesh],
  );

  const paint = useCallback((gl: WebGLRenderer) => {
    let left = PAINTS_PER_FRAME;
    const due: Board[] = [];
    for (const b of atlas.boards) if (b.dirty && left-- > 0) due.push(b);
    if (due.length) gl.initTexture(texture); // with room for its mipmaps, before they are switched off below
    due.forEach((b, i) => {
      const { x, y, w, h } = b.spot;
      ctx.canvas.width = w; // also clears it and resets the pen
      ctx.canvas.height = h;
      ctx.textBaseline = "middle";
      b.draw(ctx);
      // one round of mipmaps for the lot
      texture.generateMipmaps = i === due.length - 1;
      gl.copyTextureToTexture(scratch, texture, null, tmp.at.set(x, y));
      b.dirty = false;
      b.painted = true;
    });
    texture.generateMipmaps = true;
  }, [atlas, ctx, scratch, texture, tmp]);

  // Before the frame loop starts, signs are drawn as they mount.
  useEffect(() => {
    signs.painted = false;
    let raf = 0;
    const step = () => {
      if (fonts.current) paint(gl);
      signs.painted = fonts.current && ![...atlas.boards].some((b) => b.dirty);
      if (!running.current) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [atlas, gl, paint]);

  useFrame(({ gl, camera: cam }) => {
    running.current = true;
    if (fonts.current) paint(gl);
    const camera = cam as PerspectiveCamera;
    const { width: vw, height: vh } = viewport;
    /** Screen pixels per world unit, one unit away. */
    const ppu = vh / 2 / Math.tan((camera.fov * Math.PI) / 360);
    const wide = wideShot(camera.position.length(), framing.phone);
    const plate = plateWidth(vw);
    const p = camera.projectionMatrix.elements;
    let n = 0;
    for (const b of atlas.boards) {
      b.shown = false;
      if (!b.painted || n >= MAX) continue;
      b.anchor.updateWorldMatrix(true, false);
      b.anchor.matrixWorld.decompose(tmp.pos, tmp.turn, tmp.scale);
      const view = tmp.view.copy(tmp.pos).applyMatrix4(camera.matrixWorldInverse);
      const depth = -view.z;
      if (depth < 0.2) continue;
      const aspect = b.spot.h / b.spot.w;
      let x = (p[0] * view.x + p[8] * view.z) / depth;
      const y = (p[5] * view.y + p[9] * view.z) / depth;
      let w = b.width * tmp.scale.x;
      let opacity: number;
      if (b.kind === "plate") {
        // from behind the radio tower (Contact) the four names would pile up on each other
        opacity = wide * Math.min(1, Math.max(0, (camera.position.z - TOWER.z) / 3));
        w = (plate / ppu) * depth;
        // a district half off the edge keeps its whole name on screen
        const edge = 1 - (plate / 2 + 12) / (vw / 2);
        // and one that would sit under the header drops below it
        const top = 1 - (HEADER + (plate * aspect) / 2) / (vh / 2);
        if (framing.phone) {
          // no names behind the page's text, which starts at its heading; a phone held sideways, or a very narrow one, has no room for any
          const text = 1 - (2 * (framing.heading - window.scrollY)) / vh;
          const bottom = Math.min(y, top) - (plate * aspect) / vh;
          opacity *= vw > vh || vw < 350 ? 0 : Math.min(1, Math.max(0, (bottom - text) / 0.02));
        }
        if ((Math.abs(x) > edge && Math.abs(x) < edge + 0.6) || y > top) {
          const inside = Math.min(edge, Math.max(-edge, x));
          view.x += ((inside - x) * depth) / p[0];
          view.y += (Math.min(0, top - y) * depth) / p[5];
          x = inside;
        }
        // same place and size on screen, but in front of every building
        w *= PLATE_NEARER;
        tmp.pos.copy(view.multiplyScalar(PLATE_NEARER)).applyMatrix4(camera.matrixWorld);
        tmp.turn.copy(camera.quaternion);
      } else {
        opacity = readable((b.letters * w * ppu) / depth / b.spot.w);
        opacity *= 1 - wide; // whole-city shots show the four names and nothing else
        if (b.kind !== "name") opacity *= Math.exp(-((depth * FOG) ** 2));
        if (b.billboard) tmp.turn.setFromAxisAngle(up, Math.atan2(camera.position.x - tmp.pos.x, camera.position.z - tmp.pos.z));
      }
      if (opacity < 0.01 || Math.abs(x) > 1.4 || Math.abs(y) > 1.4) continue;
      b.shown = true;
      const slot = shown[n++];
      slot.board = b;
      slot.depth = depth;
      slot.opacity = opacity;
      slot.matrix.compose(tmp.pos, tmp.turn, tmp.size.set(w, w * aspect * (tmp.scale.y / tmp.scale.x), 1));
    }
    // far to near, so a nearer card covers the ones behind it
    for (let i = n; i < MAX; i++) shown[i].depth = -1;
    shown.sort((a, b) => b.depth - a.depth);
    for (let i = 0; i < n; i++) {
      const { board, opacity, matrix } = shown[i];
      const { x, y, w, h } = board.spot;
      mesh.setMatrixAt(i, matrix);
      rect.setXYZW(i, x / SIZE, y / SIZE, w / SIZE, h / SIZE);
      fade.setX(i, opacity);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    rect.needsUpdate = true;
    fade.needsUpdate = true;
  });

  return (
    <AtlasContext value={atlas}>
      {children}
      <group name="signs">
        <primitive object={mesh} />
      </group>
    </AtlasContext>
  );
}
