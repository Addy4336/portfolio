/**
 * Everything personal about the site lives here: edit this file to change
 * your name, headline, links or contact details. Projects live in
 * content/projects/*.mdx.
 */
export const site = {
  /** The deployed address, e.g. "https://adi.is-a.dev". Used for links in search results and shares. */
  url: "https://www.aditya-mishra.me" as string,
  name: "Aditya Mishra",
  role: "AI engineer",
  focus: ["Agentic AI", "Voice AI"],
  headline: "I build AI agents that listen, think and act.",
  intro:
    "Real-time voice agents, multi-step tool use, and the unglamorous plumbing that makes them reliable on a free tier.",
  /** Shown in the hero's status panel. */
  availability: "Open to AI engineering roles",
  /**
   * The About story, one string per paragraph. It "types itself" like a live
   * transcript as visitors scroll, so keep it spoken and short.
   */
  story: [
    "I'm Aditya, an AI engineer. I build agents you can actually talk to: systems that listen, work out what to do next, and then do it.",
    "The problems I like live where language models meet the real world. Turn-taking in a live conversation. A plan the model can't wander away from. A pipeline that answers before the silence gets awkward.",
    "I build on free tiers on purpose. When every token and every second of compute is rationed, you stop prompting and start engineering.",
    "I just shipped a rentals platform with a 3D home tour, and I'm running a study of when AI agents answer from rules that have already changed. Everything I make ends up here, in the city.",
  ],
  /**
   * "How I build": the four stages a voice-agent request goes through, shown
   * as stations on the city's transit loop. `log` is the example request's
   * line for that stage.
   */
  pipeline: [
    {
      id: "listen",
      station: "Ear",
      title: "Listen",
      body: "Audio streams in over WebRTC. Speech-to-text runs live, and turn detection decides when you've actually finished, so a thinking pause isn't mistaken for the end.",
      stack: ["Deepgram Flux", "LiveKit", "WebRTC"],
      log: 'heard   "Can you move my mock interview to Friday?"',
    },
    {
      id: "think",
      station: "Brain",
      title: "Think",
      body: "The model is good at conversation and bad at project management, so the plan lives in code. Each turn gets a short directive saying where things stand, and the reply comes back with a control tag.",
      stack: ["Groq · gpt-oss-120b", "Pipecat", "code-side conductor"],
      log: "plan    intent=reschedule · needs: calendar",
    },
    {
      id: "act",
      station: "Hands",
      title: "Act",
      body: "When talking isn't enough, the agent calls tools: reads and writes real data, behind row-level security, with inputs validated and every call rate-limited.",
      stack: ["Tool calls", "Supabase · Postgres + RLS", "REST APIs"],
      log: 'tool    calendar.move(day="Fri") → ok, 10:00',
    },
    {
      id: "speak",
      station: "Voice",
      title: "Speak",
      body: "The answer is spoken back, streamed sentence by sentence so the first words arrive fast, with a local text-to-speech fallback when the free tier runs dry.",
      stack: ["Deepgram Aura-2", "Kokoro (local)", "streaming"],
      log: 'said    "Done. You\'re booked for Friday at ten."',
    },
  ],
  /** The wider toolbox, shown under the pipeline. Only list what you've shipped with. */
  toolbox: [
    "TypeScript",
    "Python",
    "Next.js",
    "React",
    "Tailwind",
    "Supabase",
    "Pipecat",
    "LiveKit",
    "Turborepo",
    "Vitest",
    "pytest",
    "GitHub Actions",
    "OpenAI Realtime",
    "Gemini Live",
    "Plivo",
    "Deepgram",
    "Silero VAD",
    "Mastra",
    "LangChain.js",
    "pgvector",
  ],
  /** Work history, shown in the Experience section. Bullets are the résumé's, word for word. */
  experience: [
    {
      org: "Slaab.ai",
      role: "AI Engineer",
      place: "Ahmedabad",
      dates: "Jun 2025 – Jun 2026",
      bullets: [
        "Built and ran BotSlaab's production AI agents across WhatsApp, Telegram, web chat and phone (Node.js/TypeScript, Python, Mastra), serving ~1,000 conversations a day per product analytics; diagnosed and fixed live issues to keep chat and voice stable.",
        "Built the AI calling system: a Pipecat voice pipeline on Plivo PSTN for inbound and outbound calls, plus browser voice over WebRTC, with voice activity detection and barge-in (caller interruption) via OpenAI Realtime and Gemini Live; streamed LLM output into TTS to keep replies fast.",
        "Built a pgvector RAG service with tool calling and conversation memory, shared by the voice and chat agents so both answered from the same knowledge base.",
      ],
    },
  ],
  education: [
    {
      org: "TransStadia University",
      degree: "B.Sc. Computer Science (AI & ET)",
      place: "Ahmedabad",
      dates: "2022 – 2025",
      note: "CGPA 9.07 / 10",
    },
  ],
  /** Shown under the availability line in Contact. */
  location: "Ahmedabad, open to remote",
  joining: "Available to join immediately",
  /**
   * Off the clock: a few things outside engineering, shown as lit signs on a
   * little island next to the city. Leave the list empty to hide the section.
   * `note` is one short line.
   */
  offClock: [] as { title: string; note: string }[],
  /** Public contact email. Leave empty to hide the email button. */
  email: "adityamishra7990@gmail.com" as string,
  /** Path under /public, e.g. "/resume.pdf". Leave empty to hide. */
  resume: "/resume.pdf" as string,
  links: {
    github: "https://github.com/Addy4336",
    linkedin: "https://www.linkedin.com/in/aditya-mishra-8303a2264" as string,
  },
} as const;
