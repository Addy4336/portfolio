"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Box3, Mesh, MeshBasicMaterial, Raycaster, RingGeometry, Vector2, Vector3 } from "three";
import { type CityProject } from "@/lib/districts";
import { fx } from "@/lib/fx";
import { hoverState, type CityTarget } from "@/lib/hover-state";
import { isCityTarget, listenToPointer, pointerState } from "@/lib/pointer-state";
import { BOOKING_EVENT, VILLA_TOGGLE_EVENT } from "@/lib/estate-state";
import { EXCHANGE_CALL_EVENT } from "@/lib/exchange-state";
import { LAB_ASOF_EVENT } from "@/lib/lab-state";
import { PARK_REBUILD_EVENT } from "@/lib/park-state";
import { STUDIO_ASK_EVENT } from "@/lib/studio-state";
import { WAVE_EVENT } from "@/lib/voice-state";
import { ASK_EVENT, GO_EVENT, type GoDetail } from "@/lib/city-command";
import { site } from "@content/site";
import { ADI_POSITION } from "./city/Character";
import { bookingLocal, VILLA_LOCAL } from "./city/EstateLive";
import { callCardLocal, PHONE_LOCAL } from "./city/ExchangeLive";
import { LAB_RAIL_LOCAL, labCardLocal } from "./city/LabLive";
import { blockCentre, districtToWorld, gateLocal, PARK, TOWER } from "./city/layout";
import { MODEL_LOCAL } from "./city/Park";
import { ALEX_LOCAL, studioToWorld } from "./city/StudioExtras";
import { boot } from "./boot";
import { door, DOOR_REACH, openDoor } from "./door";
import { flightState, flyTo } from "./flight";
import { lamp } from "./lamp";
import { phoneView } from "./cameraKeys";
import { palette } from "./palette";
import { hiddenCards } from "./signs/SignAtlas";

/** `small` targets sit inside a bigger one (the portal in the Studio, Adi on the plaza) and win whenever the ray touches them. */
type Target = CityTarget & { box: Box3; half: number; action?: "wave" | "ask" | "villa" | "book" | "asof" | "call" | "rebuild" | "tower"; door?: { slug: string; href: string; gate: Vector3; front: Vector3 }; small?: true; ringY?: number; noRing?: true };

const box = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number) =>
  new Box3(new Vector3(cx - hx, cy - hy, cz - hz), new Vector3(cx + hx, cy + hy, cz + hz));

const DISTRICT_HINT: Record<string, string> = {
  live: "Fly in",
  building: "Fly in · under construction",
  research: "Fly in · under construction",
  idea: "Fly in · coming soon",
};

/** Every pickable thing is just a box; the ray is tested against each once per frame. */
function buildTargets(projects: CityProject[], portrait: boolean): Target[] {
  const out: Target[] = [];
  for (const p of projects) {
    const id = p.district;
    const [x, z] = id === "park" ? [PARK.x, PARK.z] : blockCentre(id);
    out.push({
      id,
      title: p.title,
      hint: DISTRICT_HINT[p.status] ?? "Fly in",
      flyTo: `district-${id}`,
      box: box(x, 1.1, z, 1.6, 1.3, 1.6),
      half: 1.6,
    });
  }
  // each live district's "try it live" gate (see LivePortal), turned like its district
  for (const district of ["studio", "estate", "lab", "exchange"] as const) {
    const live = projects.find((p) => p.district === district && p.live);
    // the Estate only has its gate once it's the finished villa
    if (!live?.live || (district === "estate" && !(live.status === "live" && live.progress >= 1))) continue;
    const [x, , z] = gateLocal(district, portrait);
    const gate = districtToWorld(district, [x, 0.31, z]);
    out.push({
      id: `${district}-portal`,
      title: `Try ${live.title} live`,
      hint: "Step through to the app",
      door: { slug: live.slug, href: live.live, gate, front: districtToWorld(district, [x, 0.31, z - 1]).sub(gate) },
      small: true,
      box: box(gate.x, gate.y + 0.05, gate.z, 0.3, 0.5, 0.3),
      half: 0.3,
    });
  }
  const research = projects.find((p) => p.district === "lab" && p.live);
  if (research) {
    const r = districtToWorld("lab", LAB_RAIL_LOCAL);
    out.push({
      id: "lab-timeline",
      title: "Ask as of another date",
      hint: "The rule changed on 27 Aug 2025",
      action: "asof",
      small: true,
      box: box(r.x, r.y + 0.1, r.z, 0.85, 0.25, 0.85),
      half: 1.1,
      ringY: 0.06,
    });
    const c = districtToWorld("lab", labCardLocal(portrait));
    out.push({
      id: "lab-card",
      title: "Ask as of another date",
      hint: "Same question, other rule version",
      action: "asof",
      small: true,
      box: box(c.x, c.y, c.z, 0.38, 0.26, 0.38),
      half: 0.35,
      noRing: true,
    });
  }
  const estate = projects.find((p) => p.district === "estate");
  if (estate && estate.status === "live" && estate.progress >= 1) {
    const v = districtToWorld("estate", VILLA_LOCAL);
    out.push({
      id: "estate-villa",
      title: "The villa",
      hint: "Click to lift the roof",
      action: "villa",
      small: true,
      box: box(v.x, v.y, v.z, 0.6, 0.42, 0.6),
      half: 0.75,
      ringY: 0.07,
    });
    const c = districtToWorld("estate", bookingLocal(portrait));
    out.push({
      id: "estate-booking",
      title: "Book the demo villa",
      hint: "Try booking it twice",
      action: "book",
      small: true,
      box: box(c.x, c.y, c.z, 0.38, 0.26, 0.38),
      half: 0.35,
      noRing: true, // it floats; a ring on the ground would point at nothing
    });
  }
  if (projects.some((p) => p.district === "exchange")) {
    const p = districtToWorld("exchange", PHONE_LOCAL);
    out.push({
      id: "exchange-phone",
      title: "The clinic's phone",
      hint: "Click to ring it (a demo)",
      action: "call",
      small: true,
      box: box(p.x, p.y, p.z, 0.26, 0.22, 0.26),
      half: 0.3,
      noRing: true, // it stands on a desk, not on the ground
    });
    const c = districtToWorld("exchange", callCardLocal(portrait));
    out.push({
      id: "exchange-call",
      title: "Ring the phone",
      hint: "Nothing is saved without a yes",
      action: "call",
      small: true,
      box: box(c.x, c.y, c.z, 0.38, 0.26, 0.38),
      half: 0.35,
      noRing: true,
    });
  }
  if (projects.some((p) => p.district === "park")) {
    const [mx, my, mz] = MODEL_LOCAL;
    out.push({
      id: "park-model",
      title: "The city, at a tenth of the size",
      hint: "Click to build it again",
      action: "rebuild",
      small: true,
      box: box(PARK.x + mx, PARK.y + my + 0.22, PARK.z + mz, 0.78, 0.26, 0.78),
      half: 0.7,
      ringY: PARK.y + my + 0.02,
    });
  }
  // Alex, the interviewer, once the Studio has its interview set
  if (projects.some((p) => p.district === "studio" && p.screen)) {
    const alex = studioToWorld(ALEX_LOCAL);
    out.push({
      id: "studio-alex",
      title: "Alex · AI interviewer",
      hint: "Click for a real question",
      action: "ask",
      small: true,
      ringY: 0.26, // the studio floor, not the street
      box: box(alex.x, alex.y, alex.z, 0.2, 0.2, 0.2),
      half: 0.2,
    });
  }
  out.push({
    id: "hq",
    title: "HQ",
    hint: "About Adi",
    flyTo: "about",
    box: box(0, 3, 0, 1.1, 3, 1.1),
    half: 1.1,
  });
  for (const [bx, bz] of [
    [0, -4],
    [4, 0],
    [0, 4],
    [-4, 0],
  ]) {
    out.push({
      id: `station-${bx}-${bz}`,
      title: "Transit station",
      hint: "How I build",
      flyTo: "pipeline",
      box: box(bx, 0.8, bz, 1.2, 0.9, 1.2),
      half: 1.2,
    });
  }
  out.push({
    id: "tower",
    title: "Radio tower",
    hint: "What are you looking for?",
    action: "tower",
    box: box(TOWER.x, TOWER.top / 2, TOWER.z, 0.8, TOWER.top / 2, 0.8),
    half: TOWER.half,
    ringY: TOWER.base + 0.05,
  });
  const [ax, , az] = ADI_POSITION;
  out.push({
    id: "adi",
    title: site.name,
    hint: "Say hi",
    action: "wave",
    small: true,
    box: box(ax, 0.3, az, 0.2, 0.32, 0.2),
    half: 0.16,
  });
  return out;
}

/**
 * Hover and click on the city. The canvas sits behind the page, so picking is
 * a ray through the cursor tested against a handful of boxes (one per
 * district, the HQ tower, the stations, Adi). Hovering lights the target's
 * footprint, and the custom cursor closes around it and names it; clicking flies there, page and camera together. Works for taps too, wherever the tap lands on bare background.
 */
export function CityPicker({ projects }: { projects: CityProject[] }) {
  const camera = useThree((s) => s.camera);
  const portrait = useThree((s) => phoneView(s.size));
  const targets = useMemo(() => buildTargets(projects, portrait), [projects, portrait]);
  const ray = useMemo(() => new Raycaster(), []);
  const tmp = useMemo(() => ({ ndc: new Vector2(), hit: new Vector3(), corner: new Vector3() }), []);
  const ring = useRef<Mesh>(null);
  const glow = useRef({ x: 0, y: 0.06, z: 0, scale: 1, opacity: 0, id: "" });

  const ringGeo = useMemo(() => {
    const g = new RingGeometry(0.92, 1, 4, 1, Math.PI / 4);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const ringMat = useMemo(
    () =>
      new MeshBasicMaterial({
        color: palette.signal,
        toneMapped: false,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );

  /** Only offer a flight to a section the page has, and not to the one you are in. */
  const offered = (t: Target) => {
    if (!t.flyTo) return true;
    const r = document.querySelector(`[data-cam="${t.flyTo}"]`)?.getBoundingClientRect();
    const middle = window.innerHeight / 2;
    return !!r && !(r.top < middle && r.bottom > middle);
  };

  const pick = (ndcX: number, ndcY: number): Target | null => {
    tmp.ndc.set(ndcX, -ndcY);
    ray.setFromCamera(tmp.ndc, camera);
    let best: Target | null = null;
    let bestSize = Infinity;
    let bestDist = Infinity;
    for (const t of targets) {
      if (hiddenCards.has(t.id) || (t.door && t.box.distanceToPoint(ray.ray.origin) > DOOR_REACH)) continue;
      if (!ray.ray.intersectBox(t.box, tmp.hit)) continue;
      // the tightest small box the ray touches, or else the nearest big one: a loose box never covers the gate behind it
      const size = t.small ? t.half : Infinity;
      const d = tmp.hit.distanceToSquared(ray.ray.origin);
      if (!best || size < bestSize || (size === bestSize && d < bestDist)) [best, bestSize, bestDist] = [t, size, d];
    }
    return best && offered(best) ? best : null;
  };
  /** Where a box is on screen, kept inside the window. */
  const outline = (b: Box3) => {
    let [x0, y0, x1, y1] = [1, 1, -1, -1];
    for (let i = 0; i < 8; i++) {
      const c = tmp.corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
      if (c.z > 1) continue; // behind the camera
      x0 = Math.min(x0, c.x);
      x1 = Math.max(x1, c.x);
      y0 = Math.min(y0, -c.y);
      y1 = Math.max(y1, -c.y);
    }
    const px = (v: number, size: number) => Math.min(size - 16, Math.max(16, ((v + 1) / 2) * size));
    const r = hoverState.rect;
    r.left = px(x0, window.innerWidth);
    r.top = px(y0, window.innerHeight);
    r.width = px(x1, window.innerWidth) - r.left;
    r.height = px(y1, window.innerHeight) - r.top;
  };
  // the click listener is attached once, but must always use the latest pick
  const pickRef = useRef(pick);
  useEffect(() => {
    pickRef.current = pick;
  });

  useEffect(() => {
    listenToPointer();
    const onClick = (e: MouseEvent) => {
      if (!isCityTarget(e.target)) return;
      const hit = pickRef.current(
        (e.clientX / window.innerWidth) * 2 - 1,
        (e.clientY / window.innerHeight) * 2 - 1,
      );
      if (!hit) return;
      if (hit.door) {
        const { slug, href, gate, front } = hit.door;
        if (fx.door) openDoor(slug, gate, front, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        else window.open(href, "_blank", "noopener");
      } else if (hit.action === "ask") window.dispatchEvent(new Event(STUDIO_ASK_EVENT));
      else if (hit.action === "villa") window.dispatchEvent(new Event(VILLA_TOGGLE_EVENT));
      else if (hit.action === "book") window.dispatchEvent(new Event(BOOKING_EVENT));
      else if (hit.action === "asof") window.dispatchEvent(new Event(LAB_ASOF_EVENT));
      else if (hit.action === "call") window.dispatchEvent(new Event(EXCHANGE_CALL_EVENT));
      else if (hit.action === "rebuild") window.dispatchEvent(new Event(PARK_REBUILD_EVENT));
      else if (hit.action === "tower") window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: hit.hint }));
      else if (hit.action === "wave") window.dispatchEvent(new Event(WAVE_EVENT));
      else if (hit.flyTo) flyTo(hit.flyTo);
    };
    // typed and spoken commands (see CommandBar.tsx)
    const onGo = (e: Event) => {
      const { detail } = e as CustomEvent<GoDetail>;
      e.preventDefault();
      flyTo(detail.key);
      detail.flying = flightState.active;
    };
    window.addEventListener("click", onClick);
    window.addEventListener(GO_EVENT, onGo);
    return () => {
      window.removeEventListener(GO_EVENT, onGo);
      window.removeEventListener("click", onClick);
      hoverState.target = null;
      delete document.documentElement.dataset.cityHover;
    };
  }, []);

  useFrame((_, delta) => {
    const g = glow.current;
    let hit: Target | null = null;
    if (pointerState.fine && pointerState.active && pointerState.overCity && !document.hidden && door.phase === "shut") {
      hit = pick(pointerState.x, pointerState.y);
    }
    if (hit?.id !== hoverState.target?.id) {
      hoverState.target = hit;
      if (hit) document.documentElement.dataset.cityHover = hit.id;
      else delete document.documentElement.dataset.cityHover;
      hoverState.wake?.();
    }
    if (hit) outline(hit.box);

    // the visitor's light: on over the city, off over the page's own text
    const lit = pointerState.fine && pointerState.overCity ? boot.value : 0;
    lamp.uLamp.value += (lit - lamp.uLamp.value) * (1 - Math.exp(-delta * 8));
    if (lit) {
      tmp.corner.set(pointerState.x, -pointerState.y, 0.5).unproject(camera).sub(camera.position).normalize();
      lamp.uLampDir.value.copy(tmp.corner);
    }

    // the footprint ring eases to the hovered target and fades in
    if (hit) {
      const c = hit.box.getCenter(tmp.hit);
      if (g.id !== hit.id) {
        if (g.opacity < 0.05) {
          g.x = c.x;
          g.y = hit.ringY ?? 0.06;
          g.z = c.z;
          g.scale = hit.half;
        }
        g.id = hit.id;
      }
      const k = 1 - Math.exp(-delta * 14);
      g.x += (c.x - g.x) * k;
      g.y += ((hit.ringY ?? 0.06) - g.y) * k;
      g.z += (c.z - g.z) * k;
      g.scale += (hit.half * 1.18 - g.scale) * k;
    }
    g.opacity += ((hit && !hit.noRing ? 0.9 : 0) - g.opacity) * (1 - Math.exp(-delta * 12));
    const r = ring.current;
    if (r) {
      r.visible = g.opacity > 0.01;
      r.position.set(g.x, g.y, g.z);
      r.scale.setScalar(g.scale * 1.41);
      ringMat.opacity = g.opacity;
    }
  });

  return <mesh ref={ring} geometry={ringGeo} material={ringMat} visible={false} userData={{ dynamic: true }} />;
}
