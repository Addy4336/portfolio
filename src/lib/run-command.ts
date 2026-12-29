import { site } from "../../content/site";
import { scrollToTarget } from "../components/SmoothScroll";
import type { CameraKeyName } from "../world/cameraKeys";
import { commandState, FLIGHT_END_EVENT, GO_EVENT, type GoDetail } from "./city-command";
import { ACTION_PLACE, parseCommand, reply, type Action, type Intent } from "./commands";
import { DISTRICT_NAMES, type CityProject, type DistrictId } from "./districts";
import { BOOKING_EVENT, VILLA_TOGGLE_EVENT } from "./estate-state";
import { LAB_ASOF_EVENT } from "./lab-state";
import { STUDIO_ASK_EVENT } from "./studio-state";
import { WAVE_EVENT } from "./voice-state";

const ACTION_EVENT: Record<Action, string> = {
  wave: WAVE_EVENT,
  ask: STUDIO_ASK_EVENT,
  villa: VILLA_TOGGLE_EVENT,
  book: BOOKING_EVENT,
  asof: LAB_ASOF_EVENT,
};

/** What the last command did. `times` are measured, in milliseconds, in the order of the four stations. */
export type Turn = {
  said: string;
  text: string;
  link?: { href: string; label: string };
  times: [string, number][];
  /** The page itself now shows what was asked for, so the answer needn't stay. */
  brief?: boolean;
  /** Not understood, so the bar offers its examples again. */
  unknown?: boolean;
};

const painted = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

function placeName(key: CameraKeyName) {
  if (key.startsWith("district-")) return `the ${DISTRICT_NAMES[key.slice(9) as DistrictId]}`.replace("the Workshop", "Workshop");
  return { hero: "the skyline", about: "HQ", pipeline: "Transit", contact: "the edge of the city" }[key as string] ?? "it";
}

/** Goes to a section. Resolves true on arrival, false if the visitor took over; `city` says whether the 3D is there. */
function travel(key: CameraKeyName): { city: boolean; arrived: Promise<boolean> } {
  const el = document.querySelector<HTMLElement>(`[data-cam="${key}"]`);
  const box = el?.getBoundingClientRect();
  const here = !!box && box.top < innerHeight / 2 && box.bottom > innerHeight / 2;
  const city = document.querySelector<HTMLElement>(".stage-canvas")?.dataset.ready === "true";
  if (!el || here) return { city, arrived: Promise.resolve(true) };
  const detail: GoDetail = { key, flying: false };
  const taken = city && !window.dispatchEvent(new CustomEvent(GO_EVENT, { detail, cancelable: true }));
  if (!taken) scrollToTarget(el);
  if (!detail.flying) return { city: taken, arrived: Promise.resolve(true) };
  return {
    city: true,
    arrived: new Promise((resolve) => {
      // a hidden tab stops drawing, and with it the flight
      const timer = setTimeout(() => done(false), 6000);
      const onEnd = (e: Event) => done((e as CustomEvent<boolean>).detail);
      const done = (landed: boolean) => {
        clearTimeout(timer);
        window.removeEventListener(FLIGHT_END_EVENT, onEnd);
        resolve(landed);
      };
      window.addEventListener(FLIGHT_END_EVENT, onEnd);
    }),
  };
}

/** Only the latest command may move the stations or write to the panel. */
let latest = 0;
/** Starts a new turn, ending whatever the last one was doing. Returns whether it is still the latest. */
export function newTurn(stage: number) {
  const id = ++latest;
  commandState.stage = stage;
  return () => latest === id;
}

type Tools = { projects: CityProject[]; show: (turn: Turn) => void; visit: (path: string) => void };

/** Runs a command. `texts`: what was said, best guess first. `listened`: how long hearing it took, if it was spoken. */
export async function runCommand(texts: string[], { projects, show, visit }: Tools, listened?: number) {
  const current = newTurn(1);
  const times: Turn["times"] = listened === undefined ? [] : [["heard", listened]];

  const started = performance.now();
  let said = texts[0];
  let intent: Intent = parseCommand(said, projects);
  for (const guess of texts.slice(1)) {
    if (intent.kind !== "unknown") break;
    const other = parseCommand(guess, projects);
    if (other.kind !== "unknown") [said, intent] = [guess, other];
  }
  times.push(["matched", performance.now() - started]);

  const say = async (answer: string, link?: Turn["link"]) => {
    commandState.stage = 3;
    const from = performance.now();
    const turn: Turn = { said, text: answer, link, times: [...times], unknown: intent.kind === "unknown", brief: intent.kind === "go" || intent.kind === "act" };
    show(turn);
    await painted();
    if (!current()) return;
    show({ ...turn, times: [...times, ["answered", performance.now() - from]] });
    setTimeout(() => {
      if (current()) commandState.stage = -1;
    }, 2500);
  };

  if (intent.kind === "go" || intent.kind === "act") {
    commandState.stage = 2;
    const key = intent.kind === "go" ? intent.key : ACTION_PLACE[intent.action];
    const leaving = performance.now();
    const { city, arrived } = travel(key);
    show({ said, text: `Going to ${placeName(key)}.`, times: [...times] });
    const landed = await arrived;
    if (!current()) return;
    const took = performance.now() - leaving;
    if (took > 50) times.push([landed ? "flew" : "flew, then you took over", took]);
    if (!landed) return say("You took over, so I stopped there.");
    if (intent.kind === "act") {
      if (!city) return say("That one needs the 3D city, which isn't running here. This is where it happens.");
      window.dispatchEvent(new Event(ACTION_EVENT[intent.action]));
    }
    return say(reply(intent, projects));
  }
  if (intent.kind === "answer") {
    return say(reply(intent, projects), intent.id === "pay" ? { href: `mailto:${site.email}`, label: site.email } : undefined);
  }
  if (intent.kind === "open") {
    const answer = reply(intent, projects);
    if (intent.target === "resume") {
      window.open(site.resume, "_blank"); // a spoken command may be blocked from this, so the link is there too
      return say(answer, { href: site.resume, label: "Open the résumé" });
    }
    if (intent.target === "email") {
      window.location.href = `mailto:${site.email}`;
      return say(answer, { href: `mailto:${site.email}`, label: "Write the email" });
    }
    if (intent.target === "quick") return visit("/quick/");
    scrollToTarget(`#${intent.target}`);
    return say(answer);
  }
  return say(reply(intent, projects));
}
