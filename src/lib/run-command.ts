import { site } from "../../content/site";
import { broadcasts, replies, type ReplyId } from "../../content/tower";
import { scrollToTarget } from "../components/SmoothScroll";
import type { CameraKeyName } from "../world/cameraKeys";
import { commandState, FLIGHT_END_EVENT, GO_EVENT, type GoDetail } from "./city-command";
import { ACTION_PLACE, parseCommand, reply, type Action, type Intent } from "./commands";
import type { CityProject } from "./districts";
import { BOOKING_EVENT, VILLA_TOGGLE_EVENT } from "./estate-state";
import { EXCHANGE_CALL_EVENT } from "./exchange-state";
import { LAB_ASOF_EVENT } from "./lab-state";
import { PARK_REBUILD_EVENT } from "./park-state";
import { STUDIO_ASK_EVENT } from "./studio-state";
import { WAVE_EVENT } from "./voice-state";

const ACTION_EVENT: Record<Action, () => Event> = {
  wave: () => new Event(WAVE_EVENT),
  ask: () => new Event(STUDIO_ASK_EVENT),
  villa: () => new CustomEvent(VILLA_TOGGLE_EVENT, { detail: true }),
  shut: () => new CustomEvent(VILLA_TOGGLE_EVENT, { detail: false }),
  book: () => new Event(BOOKING_EVENT),
  asof: () => new Event(LAB_ASOF_EVENT),
  call: () => new Event(EXCHANGE_CALL_EVENT),
  rebuild: () => new Event(PARK_REBUILD_EVENT),
};

/** What the last command did. `times` are measured, in milliseconds, in the order of the four stations. */
export type Turn = {
  /** Which command this belongs to. */
  id: number;
  said: string;
  text: string;
  link?: { href: string; label: string };
  times: [string, number][];
  /** The page itself now shows what was asked for, so the answer needn't stay. */
  brief?: boolean;
  /** The recording that goes with it, if there is one: a file name in public/tower. */
  voice?: string;
  /** Not understood, so the bar offers its examples again. */
  unknown?: boolean;
};

const painted = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));

const cityReady = () => document.querySelector<HTMLElement>(".stage-canvas")?.dataset.ready === "true";
/** Tier 0 is the still picture; until the device has been checked there is no tier at all. */
const cityComing = () => !cityReady() && document.documentElement.dataset.tier !== "0";

/** Goes to a section. Resolves true on arrival, false if the visitor took over; `city` says whether the 3D is there. */
function travel(key: CameraKeyName): { city: boolean; arrived: Promise<boolean> } {
  const el = document.querySelector<HTMLElement>(`[data-cam="${key}"]`);
  const box = el?.getBoundingClientRect();
  const here = !!box && box.top < innerHeight / 2 && box.bottom > innerHeight / 2;
  const city = cityReady();
  if (!el || here) return { city, arrived: Promise.resolve(true) };
  const detail: GoDetail = { key, flying: false };
  const taken = city && !window.dispatchEvent(new CustomEvent(GO_EVENT, { detail, cancelable: true }));
  if (!taken) scrollToTarget(el);
  if (!detail.flying) return { city: taken, arrived: Promise.resolve(true) };
  return {
    city: true,
    arrived: new Promise((resolve) => {
      // every flight ends in this event, even if the city goes away; in a hidden tab it waits with the flight
      window.addEventListener(FLIGHT_END_EVENT, (e) => resolve((e as CustomEvent<boolean>).detail), { once: true });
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
  const id = latest;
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

  const say = async (answer: string, link?: Turn["link"], voice?: string) => {
    commandState.stage = 3;
    const from = performance.now();
    const turn: Turn = { id, said, text: answer, link, voice, times: [...times], unknown: intent.kind === "unknown", brief: intent.kind === "go" || intent.kind === "act" };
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
    // phones only start loading the city on the first touch, which may be this very command
    if (intent.kind === "act" && cityComing()) {
      show({ id, said, text: "The city is still loading. One moment.", times: [...times] });
      const asked = performance.now();
      while (cityComing() && performance.now() - asked < 15_000) {
        await new Promise((r) => setTimeout(r, 200));
        if (!current()) return;
      }
      if (cityComing()) return say("The city is taking a while to load. Ask again in a moment.");
      times.push(["loaded", performance.now() - asked]);
    }
    const key = intent.kind === "go" ? intent.key : ACTION_PLACE[intent.action];
    const leaving = performance.now();
    const { city, arrived } = travel(key);
    const flight = `to-${key.replace("district-", "")}` as ReplyId;
    show({ id, said, text: replies[flight], voice: flight, times: [...times] });
    const landed = await arrived;
    if (!current()) return;
    const took = performance.now() - leaving;
    if (took > 50) times.push([landed ? "flew" : "flew part of the way", took]);
    if (!landed) return say(replies.stopped, undefined, "stopped");
    if (intent.kind === "act") {
      if (!city) return say("That one needs the 3D city, which isn't running here. This is where it happens.");
      window.dispatchEvent(ACTION_EVENT[intent.action]());
    }
    // landing leaves "Flying you to…" to finish; an action has words of its own
    return say(reply(intent, projects), undefined, intent.kind === "act" ? intent.action : flight);
  }
  if (intent.kind === "answer") {
    const cast = broadcasts.find((b) => b.id === intent.id);
    if (cast) {
      if (cast.flyTo) travel(cast.flyTo); // the words don't wait for the flight, nor the flight for the voice
      return say(cast.answer, undefined, cast.id);
    }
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
  return say(reply(intent, projects), undefined, "unknown");
}
