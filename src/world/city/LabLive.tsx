"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Vector3,
} from "three";
import { chirp } from "@/lib/ambience";
import type { CityProject } from "@/lib/districts";
import {
  formatDate,
  lab,
  LAB_ASOF_EVENT,
  RULE,
  TIMELINE_END,
  TIMELINE_START,
  LAST_ASKED,
  versionOn,
} from "@/lib/lab-state";
import { phoneView } from "../cameraKeys";
import { palette } from "../palette";
import { gateLocal } from "./layout";
import { LivePortal } from "./LivePortal";
import { Scaffold } from "./Scaffold";
import { SignBoard, type Board } from "../signs/SignAtlas";
import { NameSign, Sign } from "./Sign";

/** Materials shared with the other districts (so static batching can merge them). */
type SharedMats = { slab: MeshLambertMaterial; body: MeshLambertMaterial; dark: MeshLambertMaterial; lime: MeshBasicMaterial };

// Positions in the Lab's own frame (local −z faces out of the city; +x shows on screen left).
/** The timeline board: centre, width and height, tilted up towards the camera. */
const RAIL: [number, number, number] = [0, 0.2, -0.95];
const RAIL_W = 2.3;
const RAIL_H = 0.44;
const RAIL_TILT = 1.05;
const at = new Vector3();

/** Where the city's picker looks for the timeline and the answer card. */
export const LAB_RAIL_LOCAL = RAIL;
export function labCardLocal(portrait: boolean): [number, number, number] {
  return portrait ? [-0.8, 2.02, -0.1] : [-1.11, 1.32, -0.55];
}
/** Where the Lab's name plate hangs. */
export const LAB_PLATE: [number, number, number] = [0, 2.6, 0.3];

/** The older document stands clear of the newer one's top edge, whichever of them is raised. */
const V1_Y = 1.28;
const V2_Y = 0.8;

const SWEEP_FROM = 2023.1;
const SWEEP_TO = LAST_ASKED;
const SWEEP_SECONDS = 14;

/** Canvas x (0…1 across the board) for a decimal year. */
const toU = (year: number) => 0.06 + ((year - TIMELINE_START) / (TIMELINE_END - TIMELINE_START)) * 0.88;

const DOC_W = 512;
const DOC_H = 330;
const DOC = [DOC_W, DOC_H] as const;

/** One version of the rule, as a lit document standing on the archive. */
function drawDoc(ctx: CanvasRenderingContext2D, version: "v1" | "v2", active: boolean) {
  const v = RULE[version];
  const lime = version === "v2";
  ctx.fillStyle = active ? "rgba(237, 234, 226, 0.97)" : "rgba(150, 152, 170, 0.9)";
  ctx.beginPath();
  ctx.roundRect(6, 6, DOC_W - 12, DOC_H - 12, 22);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = active ? (lime ? palette.signal : palette.violet) : "rgba(60, 64, 90, 0.9)";
  ctx.stroke();
  ctx.fillStyle = "#1a1d2b";
  ctx.font = '600 26px "Geist Mono", ui-monospace, monospace';
  ctx.fillText(`${RULE.scheme.toUpperCase()} · ${v.label.toUpperCase()}`, 34, 48);
  ctx.font = "500 24px Geist, system-ui, sans-serif";
  ctx.fillStyle = "#3b3f55";
  ctx.fillText("First loan to a street vendor", 34, 96);
  ctx.fillStyle = "#11131c";
  ctx.font = "700 64px Unbounded, system-ui, sans-serif";
  ctx.fillText(v.value, 34, 160);
  ctx.font = "500 24px Geist, system-ui, sans-serif";
  ctx.fillStyle = "#3b3f55";
  ctx.fillText(version === "v1" ? `27 Apr 2022 – ${RULE.v1.until}` : "From 27 Aug 2025, no end date", 34, 222);
  // the stamp
  const stamp = version === "v1" ? "SUPERSEDED" : "IN FORCE";
  ctx.font = '700 26px "Geist Mono", ui-monospace, monospace';
  const sw = ctx.measureText(stamp).width + 40;
  ctx.beginPath();
  ctx.roundRect(34, 252, sw, 48, 24);
  ctx.fillStyle = version === "v1" ? "rgba(122, 92, 255, 0.18)" : "rgba(200, 245, 58, 0.9)";
  ctx.fill();
  ctx.fillStyle = version === "v1" ? "#4a3aa8" : "#0b0e10";
  ctx.fillText(stamp, 54, 277);
}

const RAIL_PX_W = 1024;
const RAIL_PX_H = 196;
const RAIL_PX = [RAIL_PX_W, RAIL_PX_H] as const;

/** The timeline: years, the two version spans and the day the rule changed. */
function drawRail(ctx: CanvasRenderingContext2D) {
  const W = RAIL_PX_W;
  const H = RAIL_PX_H;
  ctx.fillStyle = "rgba(7, 8, 12, 0.9)";
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 26);
  ctx.fill();
  ctx.strokeStyle = "rgba(237, 234, 226, 0.25)";
  ctx.lineWidth = 3;
  ctx.stroke();
  const y = 92;
  const x1 = toU(RULE.v1.from) * W;
  const x2 = toU(RULE.v2.from) * W;
  const x3 = toU(LAST_ASKED) * W;
  // version spans
  ctx.fillStyle = palette.violet;
  ctx.fillRect(x1, y - 12, x2 - x1 - 3, 24);
  ctx.fillStyle = palette.signal;
  ctx.fillRect(x2 + 3, y - 12, x3 - x2 - 3, 24);
  ctx.font = '600 22px "Geist Mono", ui-monospace, monospace';
  ctx.fillStyle = "#c8bcff";
  ctx.fillText(`v1 · ${RULE.v1.value}`, x1 + 6, y - 34);
  ctx.fillStyle = palette.signal;
  ctx.fillText(`v2 · ${RULE.v2.value}`, x2 + 10, y - 34);
  // the change
  ctx.fillStyle = palette.paper;
  ctx.fillRect(x2 - 2, y - 30, 4, 60);
  ctx.font = '500 18px "Geist Mono", ui-monospace, monospace';
  ctx.fillText("RULE CHANGED 27 AUG 2025", x2 - 128, y + 46);
  // years
  ctx.fillStyle = "rgba(237, 234, 226, 0.55)";
  ctx.font = '500 20px "Geist Mono", ui-monospace, monospace';
  for (let yr = TIMELINE_START; yr <= TIMELINE_END; yr++) {
    const x = toU(yr) * W;
    ctx.fillRect(x - 1, y + 16, 2, 10);
    if (Math.abs(x - x2) > 70) ctx.fillText(String(yr), x - 26, y + 78);
  }
  ctx.font = '600 20px "Geist Mono", ui-monospace, monospace';
  ctx.fillStyle = palette.paper;
  ctx.fillText("CLICK TO ASK AS OF ANOTHER DATE", 30, 30);
}

const CARD_W = 512;
const CARD_H = 340;
const CARD = [CARD_W, CARD_H] as const;
const TAG = [256, 96] as const;
/** The date on the card sweeps on every frame, but drawing it is slow: this often is enough to read it. */
const CARD_REDRAW_SECONDS = 0.125;

/** The answer for the chosen date, like PolicyDrift's own answer panel. */
function drawCard(ctx: CanvasRenderingContext2D, asOf: number) {
  const version = versionOn(asOf);
  const v = RULE[version];
  const changed = version === "v2";
  ctx.fillStyle = "rgba(7, 8, 12, 0.94)";
  ctx.strokeStyle = changed ? palette.signal : palette.violet;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(4, 4, CARD_W - 8, CARD_H - 8, 26);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = changed ? palette.signal : "#c8bcff";
  ctx.font = '600 23px "Geist Mono", ui-monospace, monospace';
  ctx.fillText(`AS OF ${formatDate(asOf).toUpperCase()}`, 30, 40);
  ctx.fillStyle = "rgba(237, 234, 226, 0.75)";
  ctx.font = "500 24px Geist, system-ui, sans-serif";
  ctx.fillText(RULE.question, 30, 84);
  ctx.fillStyle = palette.paper;
  ctx.font = "700 60px Unbounded, system-ui, sans-serif";
  ctx.fillText(v.value, 30, 146);
  ctx.font = '600 21px "Geist Mono", ui-monospace, monospace';
  ctx.fillStyle = changed ? palette.signal : "#c8bcff";
  ctx.fillText(`${RULE.scheme.toUpperCase()} ${v.label.toUpperCase()} · IN FORCE THEN`, 30, 200);
  ctx.fillStyle = "rgba(237, 234, 226, 0.8)";
  ctx.font = "500 22px Geist, system-ui, sans-serif";
  ctx.fillText("✓ Figure found in a cited official source", 30, 244);
  if (changed) {
    ctx.fillStyle = "#ffd08a";
    ctx.fillText("⟳ Rule changed: v1 kept for reference", 30, 284);
  } else {
    ctx.fillStyle = "rgba(237, 234, 226, 0.55)";
    ctx.fillText("A later version exists after 26 Aug 2025", 30, 284);
  }
}

const TAGS = [
  { text: "EN", font: "600 40px Geist, system-ui, sans-serif" },
  { text: "हिंदी", font: '600 40px "Nirmala UI", "Noto Sans Devanagari", "Mangal", system-ui, sans-serif' },
  { text: "ગુજરાતી", font: '600 40px "Nirmala UI", "Noto Sans Gujarati", "Shruti", system-ui, sans-serif' },
];

function LanguageTag({ text, font }: { text: string; font: string }) {
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      ctx.fillStyle = "rgba(7, 8, 12, 0.9)";
      ctx.strokeStyle = palette.signal;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(4, 4, 248, 88, 44);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.paper;
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.fillText(text, 128, 52);
    },
    [text, font],
  );
  return <SignBoard size={TAG} width={0.36} letters={40} draw={draw} />;
}

const drawV1 = (ctx: CanvasRenderingContext2D) => drawDoc(ctx, "v1", versionOn(lab.asOf) === "v1");
const drawV2 = (ctx: CanvasRenderingContext2D) => drawDoc(ctx, "v2", versionOn(lab.asOf) === "v2");
const drawAnswer = (ctx: CanvasRenderingContext2D) => drawCard(ctx, lab.asOf);

/**
 * PolicyDrift: a rule archive holding two real versions of one rule, a
 * timeline with an "as of" date sweeping across it, and an answer card that
 * uses whichever version was in force on that date. Click the timeline or
 * the card to ask about the other side of the change. Questions in English,
 * Hindi and Gujarati orbit the archive, and a corner is still under
 * scaffolding: the research paper is waiting for independent review.
 */
export function LabLive({ project, shared }: { project: CityProject; shared: SharedMats }) {
  const portrait = useThree(phoneView);
  const mats = useMemo(
    () => ({
      deck: new MeshLambertMaterial({ color: "#2b3352" }),
      beam: new MeshBasicMaterial({
        color: palette.signal,
        transparent: true,
        opacity: 0.35,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
      status: new MeshBasicMaterial({ color: "#ffb347", toneMapped: false }),
    }),
    [],
  );

  const doc1 = useRef<Group>(null);
  const doc2 = useRef<Group>(null);
  const knob = useRef<Group>(null);
  const card = useRef<Group>(null);
  const board1 = useRef<Board>(null);
  const board2 = useRef<Board>(null);
  const answer = useRef<Board>(null);
  const tags = useRef<Group>(null);
  const status = useRef<Mesh>(null);
  const seen = useRef({ version: "", day: "", drawnAt: 0 });

  useEffect(() => {
    const onAsk = () => {
      // jump to the other side of the change and hold there for a while
      lab.target = versionOn(lab.asOf) === "v1" ? LAST_ASKED : 2024.2;
      chirp();
    };
    window.addEventListener(LAB_ASOF_EVENT, onAsk);
    return () => window.removeEventListener(LAB_ASOF_EVENT, onAsk);
  }, []);

  useFrame(({ clock, camera }, delta) => {
    const t = clock.elapsedTime;
    // the date: a visitor's choice glides there and holds; otherwise a slow sweep
    if (lab.target !== null) {
      lab.asOf += (lab.target - lab.asOf) * (1 - Math.exp(-delta * 3.5));
      if (Math.abs(lab.target - lab.asOf) < 0.002) {
        lab.asOf = lab.target;
        lab.target = null;
        lab.holdUntil = t + 6;
      }
    } else if (t > lab.holdUntil) {
      const phase = ((t - lab.holdUntil) % SWEEP_SECONDS) / SWEEP_SECONDS;
      // there and back, easing at each end
      const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2;
      const eased = tri * tri * (3 - 2 * tri);
      const goal = SWEEP_FROM + (SWEEP_TO - SWEEP_FROM) * eased;
      lab.asOf += (goal - lab.asOf) * (1 - Math.exp(-delta * 2));
    }

    const version = versionOn(lab.asOf);
    const s = seen.current;
    if (version !== s.version) {
      s.version = version;
      if (board1.current) board1.current.dirty = true;
      if (board2.current) board2.current.dirty = true;
    }
    const day = formatDate(lab.asOf);
    if (day !== s.day && answer.current?.shown && t - s.drawnAt > CARD_REDRAW_SECONDS) {
      s.day = day;
      s.drawnAt = t;
      answer.current.dirty = true;
    }

    // the version in force rises and leans forward; the other settles back
    const k = 1 - Math.exp(-delta * 6);
    for (const [ref, v] of [
      [doc1, "v1"],
      [doc2, "v2"],
    ] as const) {
      const g = ref.current;
      if (!g) continue;
      const on = version === v ? 1 : 0;
      g.position.y += ((v === "v1" ? V1_Y : V2_Y) + on * 0.1 - g.position.y) * k;
      g.scale.setScalar(g.scale.x + ((0.9 + on * 0.12) - g.scale.x) * k);
    }

    // the date marker rides the timeline
    if (knob.current) knob.current.position.x = (0.5 - toU(lab.asOf)) * RAIL_W;

    // the card floats, and unfolds as the camera arrives: from the other districts it stuck out from behind their text
    if (card.current) {
      card.current.position.y = labCardLocal(portrait)[1] + Math.sin(t * 1.3) * 0.015;
      const open = MathUtils.smoothstep(-camera.position.distanceTo(card.current.getWorldPosition(at)), -10.5, -9);
      card.current.scale.setScalar(Math.max(0.001, open)); // the atlas leaves out what is too small to read
    }

    // questions in three languages orbit the archive, the near side higher so they never cross the documents
    const g = tags.current;
    if (g) {
      g.children.forEach((tag, i) => {
        const a = t * 0.35 + (i / g.children.length) * Math.PI * 2;
        tag.position.set(Math.cos(a) * 0.95, 1.99 - Math.sin(a) * 0.09 + Math.sin(t * 1.1 + i) * 0.03, 0.45 + Math.sin(a) * 0.55);
      });
    }

    // the test run's status light blinks
    if (status.current) status.current.visible = Math.sin(t * 4) > -0.2;
  });

  const cardPos = labCardLocal(portrait);
  const docW = portrait ? 0.8 : 0.95;
  return (
    <group>
      <mesh position-y={0.02} material={shared.slab}>
        <boxGeometry args={[2.9, 0.04, 2.9]} />
      </mesh>

      {/* the archive: a long low building with a deck for the rule documents */}
      <mesh position={[0, 0.25, 0.45]} material={shared.body}>
        <boxGeometry args={[1.6, 0.42, 0.95]} />
      </mesh>
      <mesh position={[0, 0.475, 0.45]} material={mats.deck}>
        <boxGeometry args={[1.7, 0.03, 1.05]} />
      </mesh>
      {/* a lit slot along the front, like a reading room */}
      <mesh position={[0, 0.27, -0.031]} rotation-y={Math.PI} material={shared.lime}>
        <planeGeometry args={[1.3, 0.035]} />
      </mesh>

      {/* the two versions of the rule, v1 behind and higher, v2 in front */}
      <group ref={doc1} position={[portrait ? 0.1 : 0.02, V1_Y, 0.72]} rotation-x={0.12} userData={{ dynamic: true }}>
        <SignBoard handle={board1} size={DOC} width={docW} letters={64} billboard={false} rotationY={Math.PI} draw={drawV1} />
      </group>
      <group ref={doc2} position={[portrait ? -0.15 : -0.18, V2_Y, 0.36]} rotation-x={0.12} userData={{ dynamic: true }}>
        <SignBoard handle={board2} size={DOC} width={docW} letters={64} billboard={false} rotationY={Math.PI} draw={drawV2} />
      </group>

      {/* the timeline, tilted up towards the camera, with the "as of" marker */}
      <group position={RAIL} rotation-x={RAIL_TILT}>
        <SignBoard size={RAIL_PX} width={RAIL_W} letters={48} billboard={false} rotationY={Math.PI} draw={drawRail} />
        <group ref={knob} position={[0, (0.5 - 92 / RAIL_PX_H) * RAIL_H, -0.02]} userData={{ dynamic: true }}>
          <mesh material={shared.lime}>
            <sphereGeometry args={[0.04, 14, 10]} />
          </mesh>
          <mesh position-z={-0.16} rotation-x={Math.PI / 2} material={mats.beam}>
            <cylinderGeometry args={[0.012, 0.012, 0.32, 8, 1, true]} />
          </mesh>
        </group>
      </group>

      <group ref={card} position={cardPos} userData={{ dynamic: true }}>
        <SignBoard handle={answer} size={CARD} width={portrait ? 0.85 : 0.95} letters={60} draw={drawAnswer} pickId="lab-card" />
      </group>

      {/* too small to read on a phone */}
      {!portrait && (
        <group ref={tags} userData={{ dynamic: true }}>
          {TAGS.map((tag) => (
            <group key={tag.text}>
              <LanguageTag text={tag.text} font={tag.font} />
            </group>
          ))}
        </group>
      )}

      {/* still being built: the paper, unpublished until it is independently reviewed */}
      <Scaffold width={0.3} depth={0.45} height={0.75} position={[0.7, 0.49, 0.72]} />
      <mesh ref={status} position={[0.7, 1.28, 0.72]} material={mats.status} userData={{ dynamic: true }}>
        <sphereGeometry args={[0.035, 10, 8]} />
      </mesh>
      <Sign lines={["Paper review", "Pending"]} width={0.62} position={[0.66, 0.66, 0.06]} />

      {project.live && <LivePortal position={gateLocal("lab", portrait)} />}

      <NameSign
        district="Research Lab"
        plateAt={LAB_PLATE}
        lines={[project.progress < 1 ? `Research Lab · ${Math.round(project.progress * 100)}% built` : "Research Lab", project.title]}
        position={[0, 2.45, 0.3]}
        accent={project.accent}
      />
    </group>
  );
}
