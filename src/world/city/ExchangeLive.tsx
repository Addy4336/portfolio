"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { chirp } from "@/lib/ambience";
import type { CityProject } from "@/lib/districts";
import { call, EXCHANGE_CALL_EVENT, resetCall, ringPhone, tickCall, type CallStep } from "@/lib/exchange-state";
import { palette } from "../palette";
import { SignBoard, type Board } from "../signs/SignAtlas";
import { LivePortal } from "./LivePortal";
import { Scaffold } from "./Scaffold";
import { NameSign } from "./Sign";
import { VideoScreen } from "./VideoScreen";

/** Materials shared with the other districts (so static batching can merge them). */
type SharedMats = { slab: MeshLambertMaterial; body: MeshLambertMaterial; dark: MeshLambertMaterial; warm: MeshBasicMaterial; violet: MeshBasicMaterial };

// Positions in the Exchange's own frame (local −z faces out of the city; +x shows on screen left).
/** The reception: an open-fronted room, lit from inside. */
const FLOOR = 0.06;
const ROOM_H = 0.74;
const ROOM_W = 1.8;
const FRONT = -0.5;
const BACK = 0.12;
/** The band above the window carries the three language signs; the film stands on the roof. */
const ROOF = 1.02;
const DESK_TOP = 0.32;
/** The telephone on the desk, close to the open front so the roof never hides it. */
const PHONE: [number, number, number] = [0.3, DESK_TOP, -0.36];

/** Where the city's picker looks for the phone, the call card and the portal. */
export const PHONE_LOCAL: [number, number, number] = [PHONE[0], PHONE[1] + 0.13, PHONE[2]];
/** The call card floats beside the desk, below the language signs; a portrait phone pulls it in so it stays on screen. */
export function callCardLocal(portrait: boolean): [number, number, number] {
  return portrait ? [-0.78, 0.55, -1.0] : [-1.05, 0.5, -0.95];
}
export const EXCHANGE_PORTAL_LOCAL: [number, number, number] = [0.94, 0.04, -1.15];
/** Height of the district's own sign (Glow.tsx and Air.tsx light it). */
export const EXCHANGE_SIGN_Y = 2.2;

const EXCHANGE_SECTIONS = '[data-cam="district-exchange"],[data-cam="work-exchange"]';

/** Telephone poles behind the building, and the two wires each sends down to the roof. */
const POLES = [1.25, -1.25];
const POLE_Z = 0.95;
const POLE_H = 1.8;

function merge(parts: BufferGeometry[]) {
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return g;
}

/** A wire that sags between two points. */
function wire(from: Vector3, to: Vector3, sag: number) {
  const middle = from.clone().lerp(to, 0.5);
  middle.y -= sag;
  return new CatmullRomCurve3([from, middle, to]);
}

/**
 * VaaniDesk: a small clinic's front desk at night, with an old telephone on
 * it and lines coming in from the street. When it rings, the agent behind the
 * desk picks up, and the card beside it shows what the real one does: the
 * model proposes a slot, code reads it back, and only a yes saves it. Until
 * someone rings it, the phone rings by itself now and then.
 */
export function ExchangeLive({ project, shared }: { project: CityProject; shared: SharedMats }) {
  const portrait = useThree((t) => t.size.width / t.size.height < 0.9);
  const mats = useMemo(
    () => ({
      wall: new MeshLambertMaterial({ color: "#cfcabd", emissive: "#2c2519" }),
      glow: new MeshBasicMaterial({ color: "#f0ae5c", toneMapped: false }),
      wood: new MeshLambertMaterial({ color: "#8a5a34" }),
      paper: new MeshBasicMaterial({ color: palette.paper, toneMapped: false }),
      bakelite: new MeshLambertMaterial({ color: "#23273a", emissive: "#0c0e18" }),
      agent: new MeshLambertMaterial({ color: "#6f5ff0", emissive: "#3a2ba8" }),
      wire: new MeshLambertMaterial({ color: "#6d779f" }),
      live: new MeshBasicMaterial({ color: palette.signal, toneMapped: false }),
    }),
    [],
  );

  const shapes = useMemo(() => {
    // the handset is a bar with a cup at each end
    const handset = merge([
      new BoxGeometry(0.34, 0.04, 0.06),
      new CylinderGeometry(0.05, 0.058, 0.055, 14).translate(-0.15, -0.035, 0),
      new CylinderGeometry(0.05, 0.058, 0.055, 14).translate(0.15, -0.035, 0),
    ]);
    // sound coming off a ringing phone, both sides
    const arcs = merge(
      [0, Math.PI].flatMap((side) =>
        [0.27, 0.33].map((r) => new TorusGeometry(r, 0.009, 6, 14, 0.9).rotateZ(side - 0.45)),
      ),
    );
    const top = (x: number, bar: number) => new Vector3(x + bar, POLE_H - 0.09, POLE_Z);
    const curves = POLES.flatMap((x) =>
      [-0.16, 0.16].map((bar) => wire(top(x, bar), new Vector3(Math.sign(x) * 0.72 + bar * 0.5, ROOF + 0.03, 0.2), 0.12)),
    );
    const across = [-0.16, 0.16].map((bar) => wire(top(POLES[0], bar), top(POLES[1], bar), 0.16));
    const wires = merge([...curves, ...across].map((c) => new TubeGeometry(c, 14, 0.007, 4)));
    // the way a call takes: down the wire, over the roof's edge and into the phone
    const roofEnd = curves[0].getPoint(1);
    const route = new CatmullRomCurve3([
      ...curves[0].getPoints(6),
      new Vector3(roofEnd.x, ROOF + 0.03, FRONT - 0.03),
      new Vector3(PHONE[0] + 0.2, 0.7, FRONT - 0.03),
      new Vector3(PHONE[0], PHONE[1] + 0.2, PHONE[2] - 0.05),
    ]);
    return { handset, arcs, wires, route };
  }, []);

  const handset = useRef<Group>(null);
  const arcs = useRef<Mesh>(null);
  const pulse = useRef<Mesh>(null);
  const auto = useRef({ touched: false, next: 3 });

  useEffect(() => {
    const onCall = () => {
      auto.current.touched = true;
      ringPhone();
      chirp();
    };
    window.addEventListener(EXCHANGE_CALL_EVENT, onCall);
    return () => {
      window.removeEventListener(EXCHANGE_CALL_EVENT, onCall);
      resetCall();
    };
  }, []);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const a = auto.current;
    // Until a visitor rings it, the phone rings by itself while the district is on screen.
    if (call.step !== "idle") a.next = t + 5;
    else if (!a.touched && t > a.next) {
      const r = document.querySelector(EXCHANGE_SECTIONS)?.getBoundingClientRect();
      if (r && r.bottom > 0 && r.top < window.innerHeight) ringPhone();
      a.next = t + 1;
    }
    tickCall();

    const ringing = call.step === "ringing";
    const talking = !ringing && call.step !== "idle" && call.step !== "saved";
    // two short bursts, then a breath, like a bell
    const beat = (t * 1.25) % 1;
    const bell = ringing && beat < 0.7 && (beat < 0.3 || beat > 0.4);
    const h = handset.current;
    if (h) {
      const k = 1 - Math.exp(-delta * 9);
      h.position.y += ((talking ? 0.35 : 0.215) - h.position.y) * k;
      h.rotation.z += ((talking ? 0.3 : bell ? Math.sin(t * 70) * 0.12 : 0) - h.rotation.z) * (bell ? 1 : k);
    }
    if (arcs.current) {
      arcs.current.visible = bell;
      arcs.current.scale.setScalar(0.95 + Math.sin(t * 30) * 0.05);
    }
    if (pulse.current) {
      pulse.current.visible = ringing || talking;
      if (pulse.current.visible) shapes.route.getPoint((t * 0.55) % 1, pulse.current.position);
    }
  });

  const middle = (FRONT + BACK) / 2;
  return (
    <group>
      <mesh position-y={0.02} material={shared.slab}>
        <boxGeometry args={[2.9, 0.04, 2.9]} />
      </mesh>

      {/* the building behind the reception */}
      <mesh position={[0, ROOF / 2, 0.42]} material={shared.body}>
        <boxGeometry args={[ROOM_W, ROOF, 0.6]} />
      </mesh>
      {/* the reception: floor, lit back wall, sides, and the band above the window */}
      <mesh position={[0, FLOOR, middle - 0.04]} material={mats.wood}>
        <boxGeometry args={[ROOM_W + 0.1, 0.05, BACK - FRONT + 0.14]} />
      </mesh>
      <mesh position={[0, FLOOR + ROOM_H / 2, BACK - 0.005]} rotation-y={Math.PI} material={mats.glow}>
        <planeGeometry args={[ROOM_W - 0.08, ROOM_H]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (ROOM_W / 2 - 0.02), ROOF / 2, middle]} material={mats.wall}>
          <boxGeometry args={[0.05, ROOF, BACK - FRONT]} />
        </mesh>
      ))}
      <mesh position={[0, (FLOOR + ROOM_H + ROOF) / 2, middle]} material={mats.wall}>
        <boxGeometry args={[ROOM_W, ROOF - FLOOR - ROOM_H, BACK - FRONT]} />
      </mesh>
      {/* a lamp strip under the band */}
      <mesh position={[0, FLOOR + ROOM_H - 0.012, FRONT + 0.03]} material={shared.warm}>
        <boxGeometry args={[ROOM_W - 0.1, 0.024, 0.04]} />
      </mesh>

      {/* the desk */}
      <mesh position={[0.05, DESK_TOP - 0.02, PHONE[2] + 0.02]} material={mats.wood}>
        <boxGeometry args={[1.25, 0.04, 0.32]} />
      </mesh>
      <mesh position={[0.05, (DESK_TOP + FLOOR) / 2, PHONE[2] + 0.03]} material={mats.wall}>
        <boxGeometry args={[1.17, DESK_TOP - FLOOR - 0.04, 0.24]} />
      </mesh>
      {/* the appointment book, open on the desk */}
      <mesh position={[-0.06, DESK_TOP + 0.008, PHONE[2] - 0.02]} material={mats.paper}>
        <boxGeometry args={[0.2, 0.014, 0.14]} />
      </mesh>

      {/* the receptionist: an agent, so violet, with a headset */}
      <group position={[-0.2, 0.44, -0.1]}>
        <mesh material={mats.agent}>
          <sphereGeometry args={[0.11, 20, 14]} />
        </mesh>
        <mesh material={shared.dark}>
          <torusGeometry args={[0.118, 0.012, 6, 20, Math.PI]} />
        </mesh>
        {[-0.038, 0.038].map((x) => (
          <mesh key={x} position={[x, 0.015, -0.102]} material={mats.paper}>
            <sphereGeometry args={[0.016, 8, 6]} />
          </mesh>
        ))}
      </group>

      {/* the telephone */}
      <group position={PHONE}>
        <mesh position-y={0.08} rotation-y={Math.PI / 4} material={mats.bakelite}>
          <cylinderGeometry args={[0.11, 0.2, 0.16, 4]} />
        </mesh>
        <mesh position={[0, 0.09, -0.115]} rotation-x={-1.05} material={mats.paper}>
          <cylinderGeometry args={[0.072, 0.072, 0.02, 20]} />
        </mesh>
        <mesh position={[0, 0.094, -0.125]} rotation-x={-1.05} material={mats.bakelite}>
          <cylinderGeometry args={[0.03, 0.03, 0.02, 14]} />
        </mesh>
        <group ref={handset} position-y={0.215} userData={{ dynamic: true }}>
          <mesh geometry={shapes.handset} material={mats.bakelite} />
        </group>
        <mesh ref={arcs} position={[0, 0.17, -0.16]} geometry={shapes.arcs} material={mats.live} visible={false} userData={{ dynamic: true }} />
      </group>

      {/* in progress: the back corner is still being built, as the page says */}
      {project.progress < 1 && <Scaffold width={0.5} depth={0.6} height={1.25} position={[-0.92, 0.04, 0.44]} />}

      {/* lines in from the street */}
      {POLES.map((x) => (
        <group key={x} position={[x, 0, POLE_Z]}>
          <mesh position-y={POLE_H / 2} material={mats.wood}>
            <cylinderGeometry args={[0.022, 0.032, POLE_H, 7]} />
          </mesh>
          <mesh position-y={POLE_H - 0.12} material={mats.wood}>
            <boxGeometry args={[0.44, 0.03, 0.03]} />
          </mesh>
        </group>
      ))}
      <mesh geometry={shapes.wires} material={mats.wire} />
      <mesh ref={pulse} material={mats.live} visible={false} userData={{ dynamic: true }}>
        <sphereGeometry args={[0.026, 10, 8]} />
      </mesh>

      {/* a clinic's cross on the roof */}
      <group position={[-0.76, ROOF + 0.2, -0.3]}>
        <mesh position-y={-0.12} material={shared.dark}>
          <boxGeometry args={[0.03, 0.18, 0.03]} />
        </mesh>
        <mesh material={mats.paper}>
          <boxGeometry args={[0.2, 0.064, 0.03]} />
        </mesh>
        <mesh material={mats.paper}>
          <boxGeometry args={[0.064, 0.2, 0.03]} />
        </mesh>
      </group>

      {LANGUAGES.map((text, i) => (
        <LanguageSign key={text} text={text} position={[(1 - i) * 0.57, (FLOOR + ROOM_H + ROOF) / 2, FRONT - 0.012]} />
      ))}

      {/* the demo film, standing on the roof */}
      {project.screen && (
        <VideoScreen screen={project.screen} position={[0.05, 1.53, 0.1]} width={1.15} aspect={16 / 9} sections={EXCHANGE_SECTIONS} />
      )}

      <CallCard position={callCardLocal(portrait)} width={portrait ? 0.85 : 0.95} />
      {project.live && <LivePortal position={EXCHANGE_PORTAL_LOCAL} />}

      <NameSign
        district="Call Exchange"
        plateAt={[0, 2.6, 0.3]}
        lines={["Call Exchange", project.title]}
        position={[0, EXCHANGE_SIGN_Y, 0.1]}
        accent={project.accent}
      />
    </group>
  );
}

const LANGUAGES = ["ગુજરાતી", "हिन्दी", "English"];
const TAG = [256, 104] as const;

/** One of the languages the phone is answered in, as a lit shop sign over the window. */
function LanguageSign({ text, position }: { text: string; position: [number, number, number] }) {
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      ctx.fillStyle = "#12141f";
      ctx.strokeStyle = "#f0ae5c";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(4, 4, TAG[0] - 8, TAG[1] - 8, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.paper;
      ctx.font = '600 50px Geist, "Nirmala UI", "Noto Sans Gujarati", "Noto Sans Devanagari", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(text, TAG[0] / 2, TAG[1] / 2 + 3);
    },
    [text],
  );
  return <SignBoard size={TAG} width={0.52} letters={50} billboard={false} rotationY={Math.PI} position={position} draw={draw} />;
}

const CARD = [512, 320] as const;

const COPY: Record<CallStep, { title: string; lines: [string, string?] }> = {
  idle: { title: "Ring the phone", lines: ["See how a booking gets saved,", "one step at a time."] },
  ringing: { title: "Ringing…", lines: ["Someone calls the clinic."] },
  answered: { title: "Picked up", lines: ["The agent asks what they need."] },
  proposed: { title: "Proposed: 11:00", lines: ["The model picks a free slot.", "It can't save it."] },
  readback: { title: "Read back: 11:00", lines: ["Code repeats the details.", "Nothing is saved yet."] },
  waiting: { title: "Waiting for a yes", lines: ["No yes, no booking.", "Nothing is saved yet."] },
  saved: { title: "Saved: 11:00 ✓", lines: ["The caller said yes,", "so code saved it."] },
};
/** The four things that must happen, in order; the card's bar fills as they do. */
const BAR: CallStep[] = ["proposed", "readback", "waiting", "saved"];

/** The demo call, step by step. Lime only while something is live: a ringing phone, and the saved booking. */
function drawCall(ctx: CanvasRenderingContext2D) {
  const [W, H] = CARD;
  const { step } = call;
  const { title, lines } = COPY[step];
  const lit = step === "ringing" || step === "saved" ? palette.signal : step === "proposed" ? "#a894ff" : palette.paper;
  ctx.fillStyle = "rgba(7, 8, 12, 0.93)";
  ctx.strokeStyle = step === "idle" ? "rgba(237, 234, 226, 0.55)" : lit;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(237, 234, 226, 0.75)";
  ctx.font = '500 25px "Geist Mono", ui-monospace, monospace';
  ctx.fillText("DEMO, NOT A REAL CALL", 32, 44);
  ctx.fillStyle = lit;
  ctx.font = "600 40px Unbounded, system-ui, sans-serif";
  ctx.fillText(title, 32, 98, W - 64);
  ctx.fillStyle = "rgba(237, 234, 226, 0.85)";
  ctx.font = "500 29px Geist, system-ui, sans-serif";
  lines.forEach((l, i) => l && ctx.fillText(l, 32, 152 + i * 38));

  if (step === "idle") {
    ctx.font = '600 24px "Geist Mono", ui-monospace, monospace';
    ctx.fillStyle = palette.signal;
    ctx.beginPath();
    ctx.roundRect(32, 232, ctx.measureText("RING").width + 60, 56, 28);
    ctx.fill();
    ctx.fillStyle = palette.void;
    ctx.fillText("RING", 62, 261);
    return;
  }
  const at = BAR.indexOf(step);
  const w = (W - 64 - 3 * 10) / 4;
  BAR.forEach((_, i) => {
    ctx.fillStyle = i <= at ? lit : "rgba(237, 234, 226, 0.2)";
    ctx.beginPath();
    ctx.roundRect(32 + i * (w + 10), 256, w, 14, 7);
    ctx.fill();
  });
}

function CallCard({ position, width }: { position: [number, number, number]; width: number }) {
  const card = useRef<Group>(null);
  const board = useRef<Board>(null);
  const seen = useRef(-1);
  useFrame(({ clock }) => {
    if (!card.current || !board.current) return;
    if (call.version !== seen.current) {
      if (call.step === "saved") chirp();
      seen.current = call.version;
      board.current.dirty = true;
    }
    card.current.position.y = position[1] + Math.sin(clock.elapsedTime * 1.3) * 0.015;
  });
  return (
    <group ref={card} position={position} userData={{ dynamic: true }}>
      <SignBoard handle={board} size={CARD} width={width} letters={40} draw={drawCall} pickId="exchange-call" />
    </group>
  );
}
