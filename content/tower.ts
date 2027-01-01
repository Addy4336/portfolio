import type { CameraKeyName } from "../src/world/cameraKeys";

/**
 * What the radio tower says, in Adi's voice. A recording is optional: save it as public/tower/<id>.mp3 and the
 * next build finds it (docs/recording.md has the scripts). Until then the words are shown as captions.
 */
export type Broadcast = {
  id: "who" | "interviewiq" | "nexstate" | "vaanidesk" | "voice-pipeline" | "hardest-bug" | "free-tiers" | "policydrift" | "looking-for" | "this-city";
  question: string;
  /** 28 to 50 words: 10 to 20 seconds read aloud. */
  answer: string;
  /** Where the camera goes while it plays. */
  flyTo?: CameraKeyName;
};

export const broadcasts: readonly Broadcast[] = [
  {
    // source: content/site.ts, story[0], location and experience[0]
    id: "who",
    question: "Who are you?",
    answer:
      "I'm Adi, an AI engineer in Ahmedabad. I build agents you can talk to: they listen, work out what to do next, and then do it. At Slaab I built and ran agents on WhatsApp, Telegram, web chat and phone.",
    flyTo: "about",
  },
  {
    // source: content/projects/interviewiq.mdx, summary and links.live
    id: "interviewiq",
    question: "What is InterviewIQ?",
    answer:
      "InterviewIQ is a voice interviewer. You pick a role and a difficulty, then have a real spoken interview. It probes your answers, tests your claims, and ends with a scored report and your full transcript. It's live, so you can try it.",
    flyTo: "district-studio",
  },
  {
    // source: content/projects/nexstate.mdx, summary and role
    id: "nexstate",
    question: "What is NexState?",
    answer:
      "NexState is a furnished rentals platform for India that I built alone. You walk through a 3D villa, search in plain English, and book with a price worked out on the server. Staff run the listings and bookings from their own admin app.",
    flyTo: "district-estate",
  },
  {
    // source: content/projects/vaanidesk.mdx, summary and proof
    id: "vaanidesk",
    question: "What is VaaniDesk?",
    answer:
      "VaaniDesk is an AI phone receptionist for small businesses. It answers in Gujarati, Hindi or English, and books the appointment. The model can only propose a slot. Code reads it back, waits for a yes, and only then saves it.",
    flyTo: "district-exchange",
  },
  {
    // source: content/site.ts, pipeline (listen, think, speak)
    id: "voice-pipeline",
    question: "How does your voice pipeline work?",
    answer:
      "Your voice streams in, and speech to text runs live. Turn detection decides when you've finished, so a thinking pause doesn't count. The plan lives in code, the model writes the reply, and it's spoken back sentence by sentence.",
    flyTo: "pipeline",
  },
  {
    // source: docs/baseline.md, "The cost outside the scene" (10.2 ms a frame at Contact, 5.1 ms with the card hidden).
    // The repo calls no bug "the hardest", so this doesn't claim it either.
    id: "hardest-bug",
    question: "What was the hardest bug?",
    answer:
      "One that hid well was in this city. The answer card in the lab redrew its text on every frame, on screen or not. At Contact that was half of each frame's time. My benchmark only timed the drawing, so it couldn't see it.",
    flyTo: "district-lab",
  },
  {
    // source: content/site.ts, story[2]; content/projects/interviewiq.mdx, "Built for a free tier"
    id: "free-tiers",
    question: "Why free tiers?",
    answer:
      "On purpose. When every token and every second of compute is rationed, you stop prompting and start engineering. InterviewIQ gets about eight thousand tokens a minute per model, so it trims the history and switches to a second model at the limit.",
  },
  {
    // source: content/projects/policydrift.mdx, summary
    id: "policydrift",
    question: "What is PolicyDrift about?",
    answer:
      "It's an assistant for Indian government schemes. You ask in English, Hindi or Gujarati, and pick a date. It shows which version of the rule it used, cites the official source, and warns you when a figure needs checking.",
    flyTo: "district-lab",
  },
  {
    // source: content/site.ts, availability, story[1], location and joining
    id: "looking-for",
    question: "What are you looking for?",
    answer:
      "An AI engineering role. I like the problems where language models meet the real world, like turn-taking in a live conversation. I'm in Ahmedabad, open to remote, and I can join immediately. If that fits, email me.",
    flyTo: "contact",
  },
  {
    // source: README.md ("in code: no 3D models are downloaded"); docs/design-log.md, phase 3A ("A fixed word list, no AI model"); src/lib/districts.ts
    id: "this-city",
    question: "How was this city built?",
    answer:
      "It's 3D, drawn in code, and it runs in your browser. Every project gets its own district. When you ask the city for something, it matches your words against a fixed list. There's no AI model behind it.",
    flyTo: "district-park",
  },
];

/** The short things the city says while it works. Same rule for recordings. */
export const replies = {
  "to-hero": "Flying you to the skyline.",
  "to-about": "Flying you to HQ.",
  "to-pipeline": "Flying you to Transit.",
  "to-contact": "Flying you to the edge of the city.",
  "to-studio": "Flying you to the Studio.",
  "to-estate": "Flying you to the Estate.",
  "to-lab": "Flying you to the Lab.",
  "to-exchange": "Flying you to the Call Exchange.",
  "to-park": "Flying you to the Miniature Park.",
  villa: "Lifting the roof. Look inside.",
  shut: "The villa's roof is back on.",
  wave: "Adi waves back.",
  ask: "Alex has a question for you.",
  call: "The clinic's phone is ringing. VaaniDesk picks up.",
  book: "Trying the villa's dates. Ask twice and the second booking is refused.",
  asof: "Asking about another date. The rule's answer changes with it.",
  rebuild: "Building the model again, block by block, in the order the city did.",
  stopped: "The flight was stopped, so I left it there.",
  unknown: "I can't do that one yet. Try one of these.",
} as const;

export type ReplyId = keyof typeof replies;

/** Every line that can have a recording, by its file name. */
export const lines: Record<string, string> = { ...replies, ...Object.fromEntries(broadcasts.map((b) => [b.id, b.answer])) };
