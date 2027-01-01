"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useRef } from "react";
import { type Mesh, type MeshBasicMaterial, type PlaneGeometry, Vector3 } from "three";
import type { CityProject } from "@/lib/districts";
import { fx } from "@/lib/fx";
import { facing, mixQuad, quadToMatrix3d, type Quad } from "./grow";

type Board = Mesh<PlaneGeometry, MeshBasicMaterial>;

type Growth = {
  board: Board;
  /** Where the overlay is on screen. */
  quad: Quad;
  box: HTMLDivElement;
  /** The page being left and the one being opened. */
  from: string;
  to: string;
  /** The hero picture of the page being left, if that is a case study too. */
  old: Element | null;
  timer: number;
  hero?: { img: HTMLElement; copy: HTMLImageElement; /** "Watch the demo", drawn over the picture. */ button: HTMLElement | null; at: number; scroll: number; fade: number };
};

const GROW_MS = 520;
const FADE_S = 0.35;
/** The longest wait for the new page's picture to exist, and then for its file to load. */
const PATIENCE_MS = 1200;
const MIN_WIDTH = 120;
/** Any of these hands the page straight over. Not "scroll": opening a page scrolls it to the top. */
const INTERRUPTS = ["wheel", "touchstart", "pointerdown", "keydown", "popstate", "resize"] as const;

const findHero = () => document.querySelector<HTMLElement>("[data-hero-shot]");

/**
 * Opening a case study from its card: the picture on the project's billboard (VideoScreen.tsx) lifts off it and grows
 * into the picture at the top of the new page. It only ever watches the click, so the navigation is never held up.
 */
export function GrowScreen({ projects }: { projects: CityProject[] }) {
  const get = useThree((s) => s.get);
  const growth = useRef<Growth | null>(null);

  const end = useCallback(() => {
    const g = growth.current;
    if (!g) return;
    growth.current = null;
    window.clearTimeout(g.timer);
    for (const name of INTERRUPTS) window.removeEventListener(name, end, { capture: true });
    if (g.hero) {
      const { img, button } = g.hero;
      img.style.removeProperty("opacity");
      button?.style.removeProperty("opacity");
      button?.animate({ opacity: [0, 1] }, 150);
    }
    g.box.remove();
  }, []);

  /** The billboard's corners on screen, or null while any of them is behind the camera. */
  const project = useCallback(
    (board: Board): Quad | null => {
      const { camera, size } = get();
      const { width, height } = board.geometry.parameters;
      camera.updateMatrixWorld();
      board.updateWorldMatrix(true, false);
      const points = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) =>
        board.localToWorld(new Vector3((x * width) / 2, (y * height) / 2, 0)).project(camera),
      );
      if (points.some((p) => p.z > 1)) return null;
      return points.map((p) => [((p.x + 1) / 2) * size.width, ((1 - p.y) / 2) * size.height]);
    },
    [get],
  );

  useEffect(() => {
    if (!fx.grow) return;
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target || link.origin !== location.origin) return;
      end(); // a second navigation
      const to = link.pathname;
      const screen = projects.find((p) => to === `/work/${p.slug}/`)?.screen;
      if (!screen || to === location.pathname || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const { scene, size } = get();
      const board = scene.getObjectByName(screen.board) as Board | undefined;
      const quad = board && project(board);
      if (!quad || facing(quad) <= 0) return;
      const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = quad;
      const [cx, cy] = [(x0 + x1 + x2 + x3) / 4, (y0 + y1 + y2 + y3) / 4];
      if (cx < 0 || cx > size.width || cy < 0 || cy > size.height) return;
      if (Math.hypot(x1 - x0, y1 - y0) < MIN_WIDTH) return;

      const picture = board.material.map?.image as HTMLImageElement | HTMLVideoElement | undefined;
      const [w, h] = picture instanceof HTMLVideoElement ? [picture.videoWidth, picture.videoHeight] : [picture?.naturalWidth, picture?.naturalHeight];
      if (!picture || !w || !h) return;
      const frame = document.createElement("canvas");
      Object.assign(frame, { width: w, height: h });
      frame.getContext("2d")?.drawImage(picture, 0, 0);
      frame.style.cssText = "position:absolute;inset:0;width:100%;height:100%";

      const box = document.createElement("div");
      box.dataset.grow = "";
      box.ariaHidden = "true";
      box.style.cssText = `position:fixed;left:0;top:0;z-index:40;width:${w}px;height:${h}px;transform-origin:0 0;pointer-events:none`;
      box.style.transform = quadToMatrix3d(w, h, quad);
      box.append(frame);
      // Beside the page rather than on <body>: the header (z-50) lives in this layer, and has to stay on top.
      document.getElementById("main")?.parentElement?.append(box);

      growth.current = { board, quad, box, from: location.pathname, to, old: findHero(), timer: window.setTimeout(end, PATIENCE_MS) };
      for (const name of INTERRUPTS) window.addEventListener(name, end, { capture: true, passive: true });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      end();
    };
  }, [projects, get, project, end]);

  useFrame((_, delta) => {
    const g = growth.current;
    if (!g) return;
    const path = location.pathname;
    const now = performance.now(); // read once: setting up takes a few ms, which would already move the first frame
    if (!g.hero) {
      if (path !== g.from && path !== g.to) return end();
      const img = path === g.to ? findHero() : null;
      const rect = img?.getBoundingClientRect();
      if (!img || img === g.old || !rect?.width) {
        const quad = project(g.board);
        if (!quad) return end();
        g.quad = quad;
        g.box.style.transform = quadToMatrix3d(g.box.offsetWidth, g.box.offsetHeight, quad);
        return;
      }
      // The page is here: put its own picture over the billboard's, and start from where that is on screen. Not from
      // where the billboard is now: the frame that swaps the page is a long one, and the camera has leapt away in it.
      window.clearTimeout(g.timer);
      const copy = img.cloneNode() as HTMLImageElement;
      copy.removeAttribute("data-hero-shot");
      copy.alt = "";
      copy.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0";
      g.box.append(copy);
      const button = img.nextElementSibling as HTMLElement | null;
      img.style.opacity = "0";
      if (button) button.style.opacity = "0";
      g.hero = { img, copy, button, at: now, scroll: window.scrollY, fade: 0 };
    }

    const { img, copy, at, scroll } = g.hero;
    if (path !== g.to || !img.isConnected || Math.abs(window.scrollY - scroll) > 1) return end();
    const past = now - at;
    if (img.style.opacity !== "0") return end(); // the last frame has been on screen
    const { left, top, right, bottom, width, height } = img.getBoundingClientRect();
    const e = 1 - (1 - Math.min(1, past / GROW_MS)) ** 3;
    if (copy.complete) g.hero.fade = Math.min(1, g.hero.fade + delta / FADE_S);
    g.box.style.width = `${width}px`;
    g.box.style.height = `${height}px`;
    g.box.style.transform = quadToMatrix3d(width, height, mixQuad(g.quad, [[left, top], [right, top], [right, bottom], [left, bottom]], e));
    copy.style.opacity = String(g.hero.fade);
    // A slow picture holds the billboard's in place until it can take over.
    if (e === 1 && (g.hero.fade === 1 || past > PATIENCE_MS)) img.style.opacity = "1";
  });

  return null;
}
