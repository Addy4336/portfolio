import { site } from "../../content/site";
import { broadcasts, replies, type Broadcast } from "../../content/tower";
import type { CameraKeyName } from "../world/cameraKeys";
import { DISTRICT_NAMES, type CityProject } from "./districts";

/** What the city can be asked for: a fixed list matched by words, not an AI model. */
export type Intent =
  | { kind: "go"; key: CameraKeyName }
  | { kind: "act"; action: Action }
  | { kind: "answer"; id: "work" | "location" | "pay" | Broadcast["id"] }
  | { kind: "open"; target: "resume" | "email" | "quick" | "experience" | "work" }
  | { kind: "unknown"; suggestions: readonly string[] };

export type Action = "wave" | "ask" | "villa" | "shut" | "book" | "asof" | "call" | "rebuild";

export const CHIPS = ["Show me the interview project", "Wave at Adi", "Is he open to work?"] as const;

/** Where each action happens; the city flies there first. */
export const ACTION_PLACE: Record<Action, CameraKeyName> = {
  wave: "about",
  ask: "district-studio",
  villa: "district-estate",
  shut: "district-estate",
  book: "district-estate",
  asof: "district-lab",
  call: "district-exchange",
  rebuild: "district-park",
};

/** Ways to say each project beyond its title, with what speech recognition tends to hear instead. */
const PROJECT_WORDS: Record<string, string[]> = {
  interviewiq: ["interview", "interview project", "interview i q", "interview ike you", "interviewer", "studio"],
  nexstate: ["next state", "nexus state", "necks state", "next estate", "rentals", "rental platform", "estate", "villa", "home tour", "house tour", "location villa"],
  policydrift: ["policy draft", "policy rift", "police drift", "policy trip", "research", "lab"],
  vaanidesk: ["vani desk", "vanity desk", "wani desk", "funny desk", "receptionist", "phone agent", "exchange"],
  "this-city": ["miniature", "miniature city", "model", "city model", "model city", "tiny city", "mini city", "park", "this site", "this website"],
};

const FIXED: [Intent, string[]][] = [
  [{ kind: "go", key: "hero" }, ["top", "home", "start over", "whole city"]],
  [{ kind: "go", key: "about" }, ["hq", "headquarters", "about adi", "about aditya", "about him", "about you"]],
  [{ kind: "go", key: "pipeline" }, ["how you build", "how he builds", "how he build", "how i build", "pipeline", "transit", "station", "stations"]],
  [{ kind: "go", key: "contact" }, ["contact", "get in touch", "interview him", "interview adi", "interview aditya", "i interview you", "to interview you", "schedule interview", "schedule call", "book call"]],
  [{ kind: "act", action: "wave" }, ["wave adi", "wave aditya", "wave addy", "wave eddie", "wave audi", "wave him", "wave", "say hi", "say hello"]],
  [{ kind: "act", action: "ask" }, ["ask alex", "alex", "interview question", "ask me question"]],
  [{ kind: "act", action: "villa" }, ["lift roof", "open roof", "raise roof", "open villa", "inside villa"]],
  [{ kind: "act", action: "shut" }, ["close roof", "shut roof", "lower roof", "close villa", "shut villa"]],
  [{ kind: "act", action: "book" }, ["book villa", "reserve villa", "book demo villa"]],
  [{ kind: "act", action: "asof" }, ["another date", "different date", "change date", "older rule", "other rule"]],
  [{ kind: "act", action: "call" }, ["ring phone", "ring clinic", "call clinic", "call receptionist", "call vaani desk", "call vani desk", "answer phone", "pick up phone"]],
  [{ kind: "act", action: "rebuild" }, ["build again", "rebuild", "build city again", "build model again", "rebuild city", "rebuild model"]],
  [{ kind: "answer", id: "work" }, ["open to work", "he available", "you available", "adi available", "aditya available", "available hire", "available work", "looking for job", "looking for work", "hire him", "hire you", "hire adi"]],
  [{ kind: "answer", id: "location" }, ["where based", "where he live", "where you live", "his location", "your location", "adi location", "remote"]],
  [{ kind: "answer", id: "pay" }, ["salary", "notice period", "compensation", "ctc", "how much he cost"]],
  [{ kind: "open", target: "resume" }, ["resume", "cv", "curriculum vitae"]],
  [{ kind: "open", target: "email" }, ["email", "e mail", "send message"]],
  [{ kind: "open", target: "quick" }, ["30 second", "thirty second", "short version", "quick version", "hurry"]],
  [{ kind: "open", target: "experience" }, ["experience", "work history", "slaab", "where worked"]],
  [{ kind: "open", target: "work" }, ["projects", "portfolio", "side projects", "your work", "his work"]],
];

/** Ways to ask for each of the tower's broadcasts, and what speech recognition tends to hear instead. */
const CAST_WORDS: Record<Broadcast["id"], string[]> = {
  who: ["who adi", "whos adi", "who aditya", "who he", "who you", "who eddie", "who addy", "who audi", "introduce yourself"],
  interviewiq: ["interviewiq", "interview iq", "interview i q", "interview ike you", "interview project"].flatMap((name) => [`what ${name}`, `about ${name}`, `explain ${name}`]),
  nexstate: ["nexstate", "nex state", "next state", "next estate"].flatMap((name) => [`what ${name}`, `about ${name}`, `explain ${name}`]),
  vaanidesk: ["vaanidesk", "vaani desk", "vani desk", "funny desk", "phone agent", "ai receptionist"].flatMap((name) => [`what ${name}`, `about ${name}`, `explain ${name}`]),
  "voice-pipeline": ["voice pipeline", "voice pipe line", "boys pipeline", "voice pipe lying", "voice agent work", "voice agents work", "how pipeline work", "how pipeline works"],
  "hardest-bug": ["hardest", "worst", "toughest", "trickiest", "tricky"].flatMap((how) => [`${how} bug`, `${how} problem`]).concat("hardest bag", "hardest bugs", "hottest bug"),
  "free-tiers": ["free tier", "free tiers", "why free", "free tears", "free tires", "free tyres"],
  policydrift: ["policydrift", "policy drift", "policy draft", "policy rift", "police drift", "policy trip"].flatMap((name) => [`what ${name}`, `about ${name}`, `explain ${name}`]),
  "looking-for": ["what you looking for", "what he looking for", "what adi looking for", "what you looking four", "what kind role", "what kind job", "what job you want", "what role you want", "next role"],
  "this-city": ["city", "site", "website"].flatMap((it) => ["built", "made", "build", "billed"].map((done) => `how ${it} ${done}`)).concat("how build this", "how built this", "how make this", "how made this", "how you build this city", "how you build this site"),
};

const NOT = new Set(["not", "dont", "never", "stop"]);

const words = (text: string) =>
  text
    .replace(/([a-z])([A-Z])/g, "$1 $2") // InterviewIQ is said as two words
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Are these words said in this order, with at most two others between each? */
function says(said: string[], wanted: string[]) {
  return said.some((_, start) => {
    let at = start;
    return wanted.every((word, i) => {
      const found = said.indexOf(word, at);
      if (found < 0 || found - at > (i ? 2 : 0)) return false;
      at = found + 1;
      return true;
    });
  });
}

/** The longest phrase said wins, so "open the villa" beats "villa". */
export function parseCommand(text: string, projects: readonly CityProject[]): Intent {
  const said = words(text.slice(0, 200));
  const list: [Intent, string[]][] = [...FIXED];
  for (const p of projects) {
    const title = words(p.title).join(" ");
    const place: Intent = { kind: "go", key: `district-${p.district}` };
    list.push([place, [title, title.replaceAll(" ", ""), DISTRICT_NAMES[p.district], ...(PROJECT_WORDS[p.slug] ?? [])]]);
  }
  for (const { id, flyTo } of broadcasts) {
    if (flyTo?.startsWith("district-") && !projects.some((p) => flyTo === `district-${p.district}`)) continue;
    list.push([{ kind: "answer", id }, CAST_WORDS[id]]);
  }
  let best: Intent = { kind: "unknown", suggestions: CHIPS };
  let score = 0;
  if (said.some((w) => NOT.has(w))) return best;
  for (const [intent, phrases] of list) {
    for (const phrase of phrases) {
      const wanted = words(phrase);
      const length = wanted.join("").length;
      if (length > score && says(said, wanted)) [best, score] = [intent, length];
    }
  }
  return best;
}

/** What the city says back. Every fact comes from content/. */
export function reply(intent: Intent, projects: readonly CityProject[]): string {
  switch (intent.kind) {
    case "go": {
      const here = projects.filter((p) => intent.key === `district-${p.district}`);
      if (here.length) return here.map((p) => `${p.title}. ${p.tagline}.`).join(" ");
      return { hero: "The whole city.", about: `HQ, where ${site.name} works.`, pipeline: "Transit: the trip every request takes.", contact: "The edge of the city. Say hello." }[
        intent.key as "hero" | "about" | "pipeline" | "contact"
      ];
    }
    case "act":
      return replies[intent.action];
    case "answer": {
      const cast = broadcasts.find((b) => b.id === intent.id);
      if (cast) return cast.answer;
      return {
        work: `Yes. ${site.availability}. ${site.joining}.`,
        location: `${site.location}.`,
        pay: "That one is better by email.",
      }[intent.id as "work" | "location" | "pay"];
    }
    case "open":
      return {
        resume: "Here's the résumé.",
        email: `Writing to ${site.email}.`,
        quick: "The 30-second version.",
        experience: `Where he's worked: ${site.experience.map((j) => `${j.role}, ${j.org}`).join("; ")}.`,
        work: "Every project, one district each.",
      }[intent.target];
    case "unknown":
      return replies.unknown;
  }
}
