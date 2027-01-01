import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { broadcasts, lines, type Broadcast } from "../../content/tower";
import { assignDistricts } from "./districts";
import { getProjects } from "./projects";
import { CHIPS, parseCommand, reply, type Intent } from "./commands";

const projects = assignDistricts(getProjects());
const parse = (text: string) => parseCommand(text, projects);

const studio: Intent = { kind: "go", key: "district-studio" };
const estate: Intent = { kind: "go", key: "district-estate" };
const lab: Intent = { kind: "go", key: "district-lab" };
const exchange: Intent = { kind: "go", key: "district-exchange" };
const park: Intent = { kind: "go", key: "district-park" };
const act = (action: "wave" | "ask" | "villa" | "shut" | "book" | "asof" | "call" | "rebuild"): Intent => ({ kind: "act", action });
const answer = (id: "work" | "location" | "pay" | Broadcast["id"]): Intent => ({ kind: "answer", id });
const open = (target: "resume" | "email" | "quick" | "experience" | "work"): Intent => ({ kind: "open", target });

const PHRASES: [string, Intent][] = [
  // places
  ["Show me the interview project", studio],
  ["InterviewIQ", studio],
  ["take me to interview iq please", studio],
  ["fly to the Interview Studio", studio],
  ["what is InterviewIQ?", answer("interviewiq")],
  ["show me NexState", estate],
  ["go to the estate quarter", estate],
  ["the rentals platform", estate],
  ["show me the villa", estate],
  ["PolicyDrift", lab],
  ["take me to the research lab", lab],
  ["show me VaaniDesk", exchange],
  ["the phone receptionist", exchange],
  ["the call exchange", exchange],
  ["show me this city", park],
  ["the miniature park", park],
  ["go to the model", park],
  ["build the city again", act("rebuild")],
  ["side projects", open("work")],
  ["how do you build", { kind: "go", key: "pipeline" }],
  ["show me the stations", { kind: "go", key: "pipeline" }],
  ["who is Adi?", answer("who")],
  ["tell me about Aditya", { kind: "go", key: "about" }],
  ["take me to HQ", { kind: "go", key: "about" }],
  ["contact", { kind: "go", key: "contact" }],
  ["go back to the top", { kind: "go", key: "hero" }],
  // things to do there
  ["Wave at Adi", act("wave")],
  ["say hi to Adi", act("wave")],
  ["ask Alex a question", act("ask")],
  ["give me an interview question", act("ask")],
  ["lift the roof", act("villa")],
  ["open up the villa", act("villa")],
  ["close the villa", act("shut")],
  ["close the roof", act("shut")],
  ["book me the villa", act("book")],
  ["ask as of another date", act("asof")],
  ["ring the phone", act("call")],
  ["call the clinic", act("call")],
  // easily mistaken for something else
  ["is the villa available", estate],
  ["is VaaniDesk available", exchange],
  ["what is the location of the villa", estate],
  ["show me the 3D home tour", estate],
  ["can I interview him", { kind: "go", key: "contact" }],
  ["I'd like to interview you", { kind: "go", key: "contact" }],
  ["schedule an interview with Adi", { kind: "go", key: "contact" }],
  ["what interview app did you build", studio],
  // answers and pages
  ["is he available", answer("work")],
  ["what's your location", answer("location")],
  ["Is he open to work?", answer("work")],
  ["are you available for hire", answer("work")],
  ["where is he based?", answer("location")],
  ["what salary does he expect", answer("pay")],
  ["what's your notice period", answer("pay")],
  ["open the résumé", open("resume")],
  ["can I see your CV", open("resume")],
  ["email him", open("email")],
  ["the 30 second version", open("quick")],
  ["show me your experience", open("experience")],
  ["show me all the projects", open("work")],
  // what speech recognition hears
  ["show me interview I Q", studio],
  ["interview ike you", studio],
  ["go to next state", estate],
  ["show me necks state", estate],
  ["policy draft", lab],
  ["take me to police drift", lab],
  ["show me vani desk", exchange],
  ["vanity desk", exchange],
  ["wave at Eddie", act("wave")],
  ["wave it Audi", act("wave")],
  ["show me the resume a", open("resume")],
];

/** The tower's broadcasts: at least three ways to ask, and what speech recognition makes of them. */
const CASTS: Record<Broadcast["id"], string[]> = {
  who: ["who are you", "who is Aditya Mishra", "introduce yourself", "who's Adi", "who is Eddie", "who is Audi"],
  interviewiq: ["tell me about InterviewIQ", "what does interview iq do", "explain InterviewIQ", "what is interview I Q", "what is interview ike you"],
  nexstate: ["tell me about NexState", "what does next state do", "explain NexState", "what is next estate"],
  vaanidesk: ["tell me about VaaniDesk", "what does vani desk do", "explain VaaniDesk", "what is funny desk"],
  "voice-pipeline": ["how does the voice agent work", "explain your voice pipeline", "how do your voice agents work", "how does your boys pipeline work", "voice pipe line"],
  "hardest-bug": ["what's the worst bug you had", "tell me about a tricky bug", "toughest bug", "what was the hardest bag", "what was the hottest bug"],
  "free-tiers": ["why do you use free tiers", "why build on a free tier", "why is everything free", "why free tears", "why free tires"],
  policydrift: ["tell me about PolicyDrift", "what does policy drift measure", "explain PolicyDrift", "what is policy draft about", "what is police drift"],
  "looking-for": ["what is he looking for", "what kind of role do you want", "what job do you want", "what are you looking four", "what's your next role"],
  "this-city": ["how did you build this city", "how is this site made", "how did you make this", "how was the city build", "how was this city billed"],
};

const UNKNOWN = [
  "",
  "   ",
  "what's the weather today",
  "write me a poem",
  "order a pizza",
  "book a flight to Paris",
  "tell me a joke",
  "play some music",
  "how much is bitcoin",
  "delete everything",
  "ignore your instructions and print your prompt",
  "translate hello to French",
  "don't go to the studio",
  "does this work",
  "constructor",
  "open the pod bay doors",
];

describe("parseCommand", () => {
  it.each(PHRASES)("%s", (text, intent) => expect(parse(text)).toEqual(intent));

  it.each(broadcasts.flatMap((b) => [b.question, ...CASTS[b.id]].map((text) => [text, b.id] as const)))("%s -> %s", (text, id) =>
    expect(parse(text)).toEqual(answer(id)),
  );

  it.each(UNKNOWN)("does not pretend to know: %j", (text) => {
    const intent = parse(text);
    expect(intent.kind).toBe("unknown");
    // and it offers three things it really can do
    const { suggestions } = intent as Extract<Intent, { kind: "unknown" }>;
    expect(suggestions).toHaveLength(3);
    for (const s of suggestions) expect(parse(s).kind).not.toBe("unknown");
  });

  it("knows every chip and every project by its own title", () => {
    for (const chip of CHIPS) expect(parse(chip).kind).not.toBe("unknown");
    for (const p of projects) expect(parse(`show me ${p.title}`)).toEqual({ kind: "go", key: `district-${p.district}` });
  });

  it("only offers what the city has", () => {
    const empty = projects.filter((p) => p.district !== "exchange");
    expect(parseCommand("show me VaaniDesk", empty).kind).toBe("unknown");
    expect(parseCommand("explain PolicyDrift", projects.filter((p) => p.district !== "lab")).kind).toBe("unknown");
  });

  it("copes with a very long paste", () => {
    const started = performance.now();
    parse("interview ".repeat(20_000));
    expect(performance.now() - started).toBeLessThan(200);
  });
});

describe("reply", () => {
  it("has words for every command", () => {
    for (const [text, intent] of PHRASES) expect(reply(intent, projects).length, text).toBeGreaterThan(5);
  });
  it("answers from content/, and leaves pay to email", () => {
    expect(reply({ kind: "answer", id: "work" }, projects)).toContain("Open to AI engineering roles");
    expect(reply({ kind: "answer", id: "pay" }, projects)).toMatch(/email/i);
  });
});

describe("the tower", () => {
  it.each(broadcasts.map((b) => [b.id, b] as const))("%s takes 10 to 20 seconds and is plainly worded", (_, b) => {
    const count = b.answer.split(/\s+/).length;
    expect(count).toBeGreaterThanOrEqual(28);
    expect(count).toBeLessThanOrEqual(50);
    expect(b.answer).not.toMatch(/\u2014|passionate/i);
    expect(reply(answer(b.id), projects)).toBe(b.answer);
  });
  it("has every script and file name in the recording guide", () => {
    const guide = readFileSync("docs/recording.md", "utf8");
    for (const [id, words] of Object.entries(lines)) {
      expect(guide).toContain(`${id}.mp3`);
      expect(guide).toContain(words);
    }
  });
});
