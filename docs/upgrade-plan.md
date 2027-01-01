# Portfolio upgrade plan: the city that answers

For www.aditya-mishra.me. Repo: `Addy4336/portfolio`. Version 3, 23 Dec 2026.
Status: draft for your review. Nothing has been built, changed or deployed.

## What changed in version 3

You asked for GSAP, React Bits, better cursors and scroll effects, research skills, and open-source skills that keep the site from looking AI-made. The new part is **section 5B**, and the work lands in **phase 2C**.

1. **GSAP is in.** It runs the page's scroll scenes. The 3D camera keeps its own scroll code, which already works.
2. **React Bits is in, with four main picks:** a target-lock cursor, a split-flap station board, a line of text that lights up like windows, and a star border on one button.
3. **Glow Cursor is out, and its idea stays.** It simulates fluid across the whole screen on a second graphics canvas, and your laptop already misses 45 fps with one. Instead the city's own windows light up under the pointer.
4. **No React Bits backgrounds behind the city.** Nearly all of them are a second graphics canvas too. The city is the background.
5. **Skills are matched to phases:** yours first, then parts of four open-source sets. You approve every install.
6. **There is a "not AI slop" standard,** with a check that runs before any visual phase counts as done. Your site already has some of the tells, and section 5B names them.

## What changed in version 2

This time I watched the live city move and measured it in Chrome on your laptop. That changed the plan more than the reading did.

1. **The look is now designed for ordinary laptops first.** Your own laptop gets the plain version: no glow, jagged edges, 44 fps. With glow forced on it drops to 26 fps. Version 1 put nearly all the beauty behind settings that you, and probably many recruiters, never see.
2. **"The city obeys" now ships without a server.** Visitors type, tap or say "show me the interview project" and the camera flies there. The browser does the listening, so there is no quota, no bill and no abuse risk, and it works on most phones too.
3. **The live voice agent moves to the end and becomes optional.** It was the most work and the most fragile part, and talking bots on portfolios are now common. InterviewIQ already proves you can build one. Phase 5 has a simple test for whether to build it.
4. **Phones move from last to phase 1.** On a phone-sized screen the InterviewIQ card covers almost the whole district, so phone visitors barely see your 3D.
5. **The broken InterviewIQ link is now the first fix.** In a 2026 survey of design hiring managers, 75% stop at a broken link.
6. **The speed test had a blind spot.** `?bench` skips the glow effects, so it said "fine" while the real frame rate halved. Phase 0 fixes it before anyone trusts it.

Kept from version 1: the concept, the shared rules, the recruiter page, the flights, the radio tower and the full live agent design.

## 1. The goal

A recruiter understands you in 30 seconds. A developer sends the link to a friend. Both happen because the site does the thing you do for a living: it listens, understands, acts and answers.

**Done means:**
- A visitor tells the city what they want to see, and it takes them there.
- There are three moments good enough to screen-record as a reel.
- It looks rich and runs at 45 fps or more on your own laptop, not only on a gaming PC.
- It works fully with no 3D, no mic and no sound.
- It costs nothing to run, and nobody can run up a bill on it.

## 2. The concept

Keep "a living city of agents". Add one rule that ties everything together:

> **The city starts half asleep. Your signal wakes it up, and then it does what you ask.**

The visitor is the lime signal. Each act wakes another part of the city, so scrolling has a reason.

| Act | Section today | What it becomes |
|---|---|---|
| 1. Arrival | Hero | A lime signal falls out of the dark and lands on HQ. The city boots outward from it. |
| 2. HQ | About | Low shot on Adi. HQ windows switch on as the transcript types. |
| 3. The ride | Transit | The camera drops from the map view to street level and chases the packet through the four stations. |
| 4. Districts | Work | Curved flights between districts. Each one lights up when you arrive. |
| 5. The tower | Contact | The whole city is lit. A radio tower stands on the skyline and answers in your voice. |

**The one feature people will remember:** you say "show me the interview project", the tower answers "Flying you to the Studio", and the camera goes. A chatbot that talks is common. In the sites I looked at, I found none where the 3D world obeys.

**The three reel moments:** the signal landing and the city booting (phase 2), the street-level packet chase (phase 2), and the city flying where you told it to (phase 3).

**What I'd leave out:** a WebGPU rewrite, downloaded 3D models, a game mode, a chat bubble, and any effect that needs a second full-screen graphics canvas. The footer line "not a single 3D model was downloaded" is a real selling point, so keep it true.

## 3. What is there now

### Measured on 23 Dec 2026

The live site in Chrome on your Windows laptop: Intel UHD 620, 8 cores, 8 GB, window 1258 x 581.

| | What your laptop gets by default (tier 1) | Glow forced on (`?tier=2`) |
|---|---|---|
| Real frame rate over 3 s | **44 fps**, worst frame 34 ms | **26 fps**, worst frame 150 ms |
| `?bench` result | 11.3 ms a frame | 11.5 ms a frame |
| Draw calls | 176 | 178 |
| Triangles | 36,986 | 47,018 |

- The two bench numbers match while the real ones don't, because `Bench.tsx` calls `gl.render` directly and never runs the effects.
- On tier 1 a real frame takes about 23 ms and the scene accounts for about 11. **Something outside the 3D scene may be costing up to 10 ms.** Find it in phase 0. Suspects: page compositing over the canvas, scroll scripts.
- **The polish branch may add to that.** Its new header has `backdrop-blur-md` (`src/components/Nav.tsx`), which re-blurs the moving canvas every frame. The live site doesn't have it, so it isn't in the numbers above.
- Draw calls by part: districts 84 to 86, park island 34, stations 19, Adi 19, ground 7, HQ 6.
- Loading: the largest text appeared at 5.0 s on the first visit, of which 2.0 s was waiting for the server's first byte. A repeat visit took 0.6 s. That is one visit on one connection, so treat 5.0 s as a warning, not a fact.
- Downloaded: 442 KB of JavaScript, 252 KB of fonts, 79 KB of images. Layout shift was 0.

### What works, so protect it

The concept, the huge type, Adi with the headset, the warm studio with Alex, the villa with its lifted roof, the policy date rail and the lime and violet palette. **The districts up close are your best frames.** Get people there faster.

### What needs fixing

1. **Finished work isn't live.** Vercel's production is `master` from 2 Dec. Branch `polish/site-pass` (14 Dec) adds Experience and Education, a mobile menu, a solid header and new stills, and exists only as a preview.
2. **The InterviewIQ "Code" link** points to a repo that asks for a login. NexState and PolicyDrift are public.
3. **A 3D failure may take down the whole page.** Forcing the 3D in a browser with no usable WebGL replaced the page with "This page couldn't load". Nothing catches the error.
4. **The hero is the weakest frame.** Dim, jagged, no glow, signs too small to read, and "Mishra" runs over the city's edge. It is also the first thing everyone sees.
5. **About has a hard dark strip** down one side, on desktop and phone. Probably an unlit building face close to the camera.
6. **Transit text runs over the map's edge**, and in Contact the heading scrolls under the logo.
7. **On a phone-width screen** the header wraps onto two lines, the About card covers Adi, and the project card covers the district. The polish branch claims mobile fixes, so recheck it there.
8. **The footer credits GSAP, but the site doesn't use it.** The package isn't installed. An engineer who looks will notice. The polish branch already words it correctly. After phase 2C you can credit GSAP and mean it.
9. **The résumé is hard to find on desktop.** It is only in Contact and the mobile menu.
10. **Live copy is going stale.** Workshop Row says side projects "arrive this month". The polish branch already fixes that.

### What you can build on, already in the code

| Hook | Where | Used for |
|---|---|---|
| `data-cam` shots per section | `src/world/CameraRig.tsx`, `cameraKeys.ts` | Flights (it blends in a straight line today) |
| Click actions | `src/world/CityPicker.tsx` | Wave, interview questions, villa, booking and "as of" date already fire events. **They are ready-made targets for commands. Don't rebuild them.** |
| `aSeed`, `aDelay`, `uWindows` | `src/world/city/Buildings.tsx` | Waking the city, smoother windows, cheap glow |
| `StaticBatch` | `src/world/StaticBatch.tsx` | Already merges plain meshes. It skips textured ones, so signs and cards are the draw calls left to win. |
| `pipelineState.progress` 0 to 4 | `src/lib/pipeline-state.ts` | Commands driving the packet |
| `voiceState.level`, `speak()` | `src/lib/voice-state.ts` | Real audio level driving lights |
| `master` gain | `src/lib/ambience.ts` | Muffle, duck and analyse sound |
| Tiers 0 to 3 | `src/lib/tier.ts` | Every new effect goes behind a tier |

### Still not checked

Real phones, loading on slow networks, the polish branch in 3D, and your Groq, LiveKit and Deepgram accounts. The phone notes come from a phone-width window on your laptop.

## 4. What the research says, and what to take

**From the best 3D sites**
- **One continuous world, not pages of effects.** Joseph Santamaria's site is a single camera take with rest points. *Take: the flights.*
- **One strong mood beats ten effects.** Brice Deguigne's site is one room with great light. He cut the first download from 8.8 MB to about 3 MB and runs four quality levels. *Take: one lighting grade, few effects.*
- **Lower resolution first, effects second.** Emotion Agency does this when a device struggles, and muffles the music when a project opens. *Take: phases 2 and 3.*
- **WebGL is still the safe choice.** three.js can fall back from WebGPU to WebGL2, and that can be slower than plain WebGL. *Take: stay on the current renderer.*

**From people who hire.** One survey by UXfolio, a portfolio builder, asked over 100 people who hire designers (published Nov 2026). They aren't your exact audience, so treat it as a strong hint.
- 65% spend under 4 minutes on a first look, and 75% stop at a broken link. *Take: phase 0.*
- 35% stop at heavy animation or scroll effects. *Take: short flights that scrolling always interrupts.*
- 5 of the 8 people interviewed review on a phone. *Take: phones in phase 1.*
- 73% open the project closest to the role first. *Take: InterviewIQ one tap from the hero.*

**From voice portfolios.** "Add a voice agent to your portfolio in 30 minutes" has been a tutorial since July 2025, and one such project's commenters complained about freezing and early mic prompts. *Take: the talking isn't special any more. The world obeying is. Never ask for the mic before a tap.*

## 5. How to use this plan

1. Edit anything you disagree with. Section 14 lists the calls that are really yours.
2. Save it in the repo as `docs/upgrade-plan.md`. The file `kickoff-prompt.md` starts your session on phase 0.
3. After that, start a fresh Claude Code session for each phase and paste that phase's prompt.
4. Check the acceptance list yourself, on your phone too, before merging.

**Order and cut line.** Phases are in priority order, and each ends with something you can ship.

| Phase | What you get | |
|---|---|---|
| 0 | Everything finished goes live, nothing can crash, honest numbers | Must do |
| 1 | The recruiter's 30 seconds, and phones that show the city | Must do |
| 2 | A hero that looks expensive on a cheap laptop, then the flights, then the cursor and scroll scenes | Must do |
| 3 | The city obeys, and the tower answers in your voice | The headline |
| 4 | Districts as doors, final polish, three clips | Finishes it |
| 5 | The live voice agent | Optional, has a test first |

If you only have energy for one big thing after phase 1, do 2A, then the typed half of 3A.

### Shared rules (every phase)

- Read `AGENTS.md`, then the Next.js docs in `node_modules/next/dist/docs/` before writing Next.js code.
- Look for skills that fit the work and use them before starting. Section 5B lists them by phase. Check your own list too, because names may differ.
- Research before you build: read the current official docs of any library you touch, and say which page you used.
- Install nothing, packages or skills, until I've said yes to that exact name and source.
- One branch per phase, from the latest shipped branch. Small commits. Never push to `master` or deploy without my yes.
- Free tools and assets only. No downloaded 3D models. No new dependency unless the phase names it and I've approved it. Only 2C (`gsap`, `@gsap/react`) and phase 5 name any.
- **Design for tier 1 on an Intel UHD 620 first.** Tiers 2 and 3 are extras on top. A phase isn't done if only tier 3 looks good.
- Values that change every frame live in plain mutable objects like `pipelineState`. Never React state.
- Every new effect sits behind a tier and turns off with `prefers-reduced-motion`. Tier 0 must keep all content.
- Text stays real HTML. Nothing important exists only in the canvas.
- Every fact shown or spoken about me comes from `content/`. Invent nothing.
- Any phase that changes how the site looks passes the slop check in section 5B before it's done.
- Before you call it done, run `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `node scripts/bundle-report.mjs`. Report real output.
- **Budgets:** initial JS at or under 145 KB gzip (the current budget). Tier 1 at 45 fps or more on the laptop above, measured as real frames. Draw calls never above the phase 0 baseline, and 120 or fewer after 2A. LCP under 2.5 s, CLS under 0.1, INP under 200 ms on a throttled phone profile. Everything added in 2C: 2 ms a frame in total on tier 1, and it loads after first paint.

---

## 5B. The design layer

### Skills to use, by phase

Names are from my list, so your session should check its own and say what's missing. The middle column needs no install.

| Phase | Skills you already have | Open-source ones to add |
|---|---|---|
| 0 Measure | `superpowers:systematic-debugging`, `superpowers:test-driven-development`, `agent-protocols:performance-optimization`, `superpowers:verification-before-completion` | `threejs-scene-doctor` for exact draw calls and memory leaks |
| 1 Recruiter, phones | `design:design-critique`, `design:ux-copy`, `design:design-system`, `vercel:react-best-practices` | `frontend-design`, `avoid-ai-design` |
| 2A Look | `agent-protocols:performance-optimization`, `design:design-critique` | `threejs-performance`, `threejs-postprocessing`, `threejs-scene-doctor`, `avoid-ai-design` |
| 2B Camera | `superpowers:test-driven-development` | `review-animations` |
| 2C Page layer | the 8 GSAP skills already in the repo (`.claude/skills/`), `mattpocock-skills:prototype` | `choreograph`, `animation-performance`, `review-animations`, `avoid-ai-design` |
| 3 Commands, tower | `superpowers:test-driven-development`, `design:ux-copy`, `agent-protocols:frontend-ui-engineering` | `choreograph` |
| 4 Polish | `design:accessibility-review`, `agent-protocols:browser-testing-with-devtools`, `design:design-critique` | `review-animations`, `avoid-ai-design`, `threejs-scene-doctor` |

**Research skills, for every phase**
- `agent-protocols:source-driven-development`: read the current docs before coding. Three.js, GSAP and Next.js all move faster than a model's memory.
- `megapowers:evidence-research` or `mattpocock-skills:research`: when a phase has an open question, like "why does this frame take 23 ms".
- `research-desk:decision-matrix`: when two approaches are close.
- `design:user-research`: a five-person, 30-second test at the end of phases 1 and 4.
- Leave out `research-superpowers`. It's for academic papers.

### Open-source skills worth adding

I read the files of ten sets. These four add something you don't have. Nothing is installed.

| Set | What it adds | How to use it | Runs or installs |
|---|---|---|---|
| **avoid-ai-design** (funboy322, MIT, updated 22 Dec) | About 75 known signs of AI-made design, and a scanner that finds the ones visible in code | Whole, in check-only mode | One script, no network, no packages. It has an optional hook. Leave it off. |
| **skills** (Emil Kowalski, MIT, 17 Dec) | Motion taste: when to animate, how fast, and how several things move together | Three skills: `review-animations`, `animation-performance`, `choreograph` | Text only |
| **frontend-design** (Anthropic, Apache 2.0, 22 Dec) | Makes the session pick one bold idea and critique its own plan before coding | Whole | Text only |
| **threejs-skills** (Emilio Dominguez, MIT, 14 Dec) | Written for your exact versions: three r186, React Three Fiber 9, drei 10 | Four skills: `threejs-scene-doctor`, `threejs-model-inspect` (the doctor needs it), `threejs-performance`, `threejs-postprocessing` | The doctor is a script that opens your own Chrome in the background and reads the scene. Its counts are reliable. Its fps isn't. |

**Read and left out**
- `impeccable`: good advice, but it hooks into every edit and runs its own program.
- `taste-skill`: built for starting new pages, so it would fight the look you have.
- `ui-ux-pro-max`: picks ready-made styles from a menu, which is how sites end up alike.
- `r3f-skills` and `three-agent-skills`: covered by the set above, and the second hasn't changed since January.
- Vercel's `web-design-guidelines` (MIT): good, but it overlaps your accessibility skill. Add it in phase 4 only if you want a second opinion.

### Your own skill: `portfolio-design`

In phase 1D, have the session write a small skill into `.claude/skills/portfolio-design/`, using `skill-creator`. It holds your palette and type rules, the standard below, and the motion rules adapted from the sets above, with their licence notices kept. Every later phase loads it. When you correct a design, the correction goes in there, after you've approved the wording.

### Installs that need your yes

Nothing here goes in until you say so. Each is copied at the exact version I read, not whatever is newest that day.

| What | Exact source | When |
|---|---|---|
| avoid-ai-design | `github.com/funboy322/avoid-ai-design` at `4be4bd5` | Before phase 1 |
| frontend-design | `github.com/anthropics/skills` at `719bc4d`, folder `skills/frontend-design` | Before phase 1 |
| 4 three.js skills | `github.com/emiliodominguez/threejs-skills` at `03856a2`, folders named above | Phase 0 |
| 3 motion skills | `github.com/emilkowalski/skills` at `82d613b`, folders named above | Before 2B |
| `gsap` 3.15.1, `@gsap/react` 2.1.2 | npm | 2C |

Copy each folder and its licence file into the repo's `.claude/skills/`. The React Bits components are copied source files, so they add no package beyond GSAP.

### React Bits: what goes where

The licence is MIT plus Commons Clause: free to use in your site, but you can't resell or republish the components as a kit. Your repo is public, so keep their licence file next to them, as your job finder does.

The costs are my estimates until 2C measures them on your laptop.

| Pick | Where | Needs | Cost | Phone | Reduced motion |
|---|---|---|---|---|---|
| **TargetCursor**, your tuned copy from the job finder | Everywhere with a mouse. Brackets lock onto buttons, links and city buildings, and show the building's name. | Nothing | Low | Off | Off, normal pointer |
| **City glow**, in place of GlowCursor | Windows near the pointer light up, with one soft lime pool on the street | One shader value and one draw call | Low | Off | Off |
| **SplitFlapText** | Transit: a station board that flips LISTEN, THINK, ACT, SPEAK as the packet arrives | Nothing | Only while it flips | On | Changes with no flip |
| **ScrollReveal** | About: one sentence whose words light up like windows as you scroll | GSAP | Low, with its blur turned off | Plays once, no scroll link | Fully lit |
| **StarBorder** | The main hero button, and nowhere else | Nothing | Low, and it stops off screen | On | Static |
| **FuzzyText**, optional | The 404 page, as a lost signal | Nothing | Low | On | Static |

**Left out on purpose**
- **GlowCursor, SplashCursor, GhostCursor:** each runs a second full-screen graphics canvas on top of the city.
- **Moving backgrounds:** nearly all have the same problem. If you ever want one, `ShapeGrid` on a page with no 3D is the cheap choice.
- **Count-up numbers, typing headlines, tilting cards, logo strips, click sparks:** they are on thousands of sites. They'd make yours look less special.

**Rule for every pick:** never ship it in its stock look. Use the city's colours, its speed and its story, or leave it out.

### GSAP and the 3D camera

GSAP is free for commercial use, under its own no-charge licence.

- **GSAP moves page elements. `CameraRig` moves the camera.** Neither touches the other's job. Transit keeps its own scroll code too.
- **One clock.** Lenis runs from GSAP's ticker, so smooth scroll and scroll scenes can't drift apart.
- **No `pin: true`.** The page already holds sections with CSS `sticky`, and `CameraRig` measures section heights. GSAP pinning would change them.
- It loads after first paint, about 50 KB gzipped, and never for tier 0 or reduced motion.
- Phones don't use Lenis, so there the scenes play once on arrival instead of following the finger.
- One public report has this trio dropping a phone from 60 to 40 fps. So 2C measures with ScrollTrigger on and off.

```js
// SmoothScroll.tsx, only when GSAP has loaded. Create Lenis with autoRaf: false.
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);
```

### The "not AI slop" standard

**What makes a site look AI-made:** it's a pile of defaults nobody chose. One of them is harmless. Six on one page reads as a template.

**What your site has today** (polish branch)

| Tell | Where | Do this |
|---|---|---|
| Near-black with one acid-lime accent, now a known AI palette | Whole site | Keep it, but make lime mean one thing: the live signal. Violet marks the agents, warm light marks people. See call 8 in section 14. |
| Tiny spaced-out capitals above headings | About 25 uses in 11 files | Keep them on real signs and live logs. Remove the rest. |
| Numbers on things with no order | "District 01" and so on | Drop them. Keep 1 to 4 in Transit, where the order is real. |
| Monospace for everyday text | 13 files | Only logs, timers and code. |
| The same rounded dark card in every section | Work, About, Experience | Let each section borrow from its place: a ticket, a station board, a case file, a rail. |
| Pills everywhere | Stack chips, buttons, nav | Plain text for the stack. Pills only for things you press. |
| Pulsing dots with nothing live behind them | Logo, transcript | Pulse only when something is running. |
| Default body font | Geist | Unbounded already gives you character. Try one other body font. See call 9. |

**What it does instead**
1. **The city is the one bold thing.** The page around it stays quiet.
2. **One planned moment per act.** Not every section fading up the same way.
3. **Specific words.** Real numbers, real bugs, real names from `content/`. If a sentence fits anyone's portfolio, cut it.
4. **Motion has a job.** It shows cause, place or state. Interface motion stays under 300 ms. Scroll always wins.

**The slop check, before any visual phase is done**
- [ ] Screenshots of every section at 390 x 844, 1258 x 581 and 1440 x 900.
- [ ] Blur each one. Could it be someone else's site? If yes, fix it.
- [ ] Run the `avoid-ai-design` scanner in check-only mode. Fewer than six different tells, and none at its top level (P0). Choices you made on purpose are listed with the reason.
- [ ] Take one thing away from each screen. If it isn't missed, leave it out.
- [ ] `review-animations` on everything that moves, and one full pass with reduced motion on.
- [ ] Results go in `docs/design-log.md`, with the screenshots.

The scanner is a prompt to look, not a judge. It dislikes some things you chose, and your choice wins.

---

## 6. Phase 0: ship what's ready, make it unbreakable, measure it honestly

**Why first:** most of it is done, it removes the things that end a visit, and every later phase needs real numbers.

**Build, in this order**
1. **InterviewIQ code link.** Hide the button now: one line in `content/projects/interviewiq.mdx`. Bring it back when the repo is public.
2. **Footer.** The polish branch already dropped the GSAP claim in `src/sections/Contact.tsx`. Confirm it.
3. **Review `polish/site-pass`** against `master` and get it ready to ship. Recheck the phone header and the solid header on it.
4. **Crash safety.**
   - Add `src/world/CityBoundary.tsx`, a React error boundary around `<Scene>` in `Stage.tsx`. On error it renders nothing, sets `document.documentElement.dataset.tier = "0"` and fires `CITY_TIER_EVENT` with tier 0, so the still backdrop shows.
   - Handle `webglcontextlost` on the canvas the same way.
   - Make a forced `?tier=1..3` still pass the WebGL check in `src/lib/tier.ts`.
5. **Fix the speed test** in `src/world/Bench.tsx`.
   - `__cityBench()` keeps its meaning (scene only).
   - `__cityBench(frames, { effects: true })` renders through the effect composer.
   - `__cityFps(seconds)` returns average fps, the 95th percentile frame time and the worst frame, from real animation frames.
6. **Find the missing milliseconds.** Record a Chrome performance trace of the idle hero on tier 1 and name what runs outside the scene. Then compare the polish branch's header with `backdrop-blur-md` on and off, before that branch ships. Fix it only if the fix is small. Otherwise write it down for 2A.
7. **Baseline** in `docs/baseline.md`: `__cityFps` and both benches on tiers 1 and 2 for hero, studio and contact, Lighthouse for phone and desktop, the bundle report, three cold loads, and a screenshot of every section.

**Free tools:** none new. Vercel Web Analytics is optional: 50,000 events a month free on Hobby, and it pauses at the limit instead of charging. It shows page views only, and turning it on is your call.

**Acceptance**
- [x] In a private window, no link 404s and no "Code" link asks for a login.
- [x] With WebGL disabled in Chrome, `/?tier=2` shows the full page and the still backdrop.
- [x] Throwing an error inside `Scene` on purpose leaves all text readable.
- [x] `WEBGL_lose_context` in the console falls back without a white screen.
- [x] On tier 2, `effects: true` reports a clearly higher cost than the scene-only bench. If it doesn't, the bench is still wrong.
- [x] `docs/baseline.md` holds real numbers and names what costs the extra time.

**Risks:** making InterviewIQ public can expose old secrets in git history. Scan the full history first (`gitleaks` is free).

The prompt for this phase is the kickoff prompt, in `kickoff-prompt.md`.

---

## 7. Phase 1: the recruiter's 30 seconds, and phones

**Why now:** this gets you interviews, and it needs almost no new 3D.

### 1A. The fast path

- **Hero:** the main button goes straight to InterviewIQ's district. Beside it, "Résumé". "Scroll to fly in" already covers exploring, so "Explore the city" can go. Under them, a quiet text link: "In a hurry? The 30-second version".
- **Desktop nav:** add Résumé.
- **New page `/quick/`** (`src/app/quick/page.tsx`), one screen on a laptop:
  - name, role, location, availability
  - one sentence on what you build
  - three projects: what it does, your role, one real proof point, live link
  - latest experience and degree
  - résumé, email with a copy button, LinkedIn, GitHub
- It reads from `content/site.ts` and `content/projects/*.mdx`. No second copy of your facts.
- **No 3D on `/quick/`.** `Stage` sits in the root layout, so it must skip loading on this path.
- Add JSON-LD `Person` data and a proper title and description for `/quick/`.

### 1B. Phones show the city

- **Project cards become a short card at the bottom:** status, name, one line, two buttons. "More" opens the rest. The district stays visible in the top 45% of the screen.
- The same for About, so Adi is visible.
- The header stays on one line at 360 px wide.
- Adjust the `mobile` shots in `cameraKeys.ts` to the new free space.
- Keep today's rule that phones start the 3D on first touch or scroll.

### 1C. Layout faults

- Hero: "Mishra" no longer runs over the city. Shift the shot's `frame`, or add a soft dark gradient behind the text.
- About: find the cause of the hard dark strip and remove it at the source.
- Transit: the text no longer crosses the map's edge.

### 1D. Clean out the template look

- Work through the "what your site has today" table in section 5B: labels, numbers, monospace, pills and dots. Leave the cards until 2C, and don't touch colour or fonts until calls 8 and 9 are answered.
- Write `DESIGN.md` in the repo root: colours and what each means, type, spacing, corners, motion, and what's banned.
- Write the `portfolio-design` skill from it. Show me the text before saving.

**Free tools:** none new.

**Acceptance**
- [ ] Someone who has never seen the site tells you, within 30 seconds, what you do, where you are and whether you're available, and finds your résumé. *Needs a person: ask a friend who hasn't seen it.*
- [x] InterviewIQ is one tap from the hero.
- [x] On `/quick/` the network tab shows no three.js chunk and no video. It prints on one page.
- [ ] On your real phone, every district and Adi are visible without closing anything. *Passes in an emulated phone. Yours: [phone-test.md](phone-test.md).*
- [x] Hero text passes WCAG AA contrast over the brightest part of the city.
- [ ] The slop check in section 5B passes, with before and after screenshots.

**Risks:** two versions drifting apart (solved by one content source). Overclaiming (use only proof points already in your case studies).

```text
Read docs/upgrade-plan.md: sections 3, 5 (shared rules) and 5B, then Phase 1. Implement Phase 1 only, in the order 1A, 1B, 1C, 1D.
Tell me which skills from 5B you have, which you'll use, and which are missing. Install nothing I haven't approved.
Show me the exact copy for /quick/ before you build it, with the content file each fact comes from.
For 1B, show me one district at 390x844 before you change the rest.
For 1D, show me the list of what you'll remove before you remove it, and DESIGN.md before you save the portfolio-design skill.
Finish with the acceptance list and screenshots at 360x740, 390x844 and 1440x900.
```

---

## 8. Phase 2: the look and the flights

**Why now:** this is the "how did they do that" layer. Do it in three sessions: **2A** the look, **2B** the camera, **2C** the page layer.

### 2A. A rich city on an ordinary laptop

The aim: tier 1 should look like today's tier 2 and run at least as fast as today's tier 1.

**First, make room**
- **Signs and cards in one texture.** Each sign is its own 512 x 160 canvas and its own draw call. Draw them all into one atlas and render them as one instanced mesh. Start with the districts (84 to 86 calls) and the park island (34).
- **Signs that read or hide.** Fade signs out when they'd be too small to read, and enlarge the four district names in the hero and contact shots.
- Fix whatever phase 0 found outside the scene.
- Target: 120 draw calls or fewer.

**Then spend it**

| Look | How, cheaply | Tiers |
|---|---|---|
| Smooth windows | In the `Buildings.tsx` shader, replace the hard `step()` edges with `smoothstep` over `fwidth` | 1, 2, 3 |
| Glowing windows | A soft halo around lit windows, in the same shader | 1, 2, 3 |
| Glowing signs, gates and beacon | One instanced set of soft additive quads. No post-processing. | 1, 2, 3 |
| Depth between blocks | Two or three fog cards, plus light cones under signs | 1, 2, 3 |
| Sharper picture | Raise tier 1's top resolution from 1 to 1.25 only if it still holds 45 fps | 1 |
| Vignette | Darken the edges in the fog and building shaders first. Any see-through layer over the live canvas makes the browser blend the whole screen again, so use one only if it measures under 0.5 ms. No moving grain. | 1, 2, 3 |
| Real bloom | Keep it, and test it at half resolution | 2, 3 |
| Tilt-shift, for a miniature feel | Hero and Transit only | 3 |
| Ambient occlusion, wet streets | N8AO, `MeshReflectorMaterial` | 3, only if you still miss them |

- **Tier safety net.** If tier 2 averages under 40 fps for 3 seconds at its lowest resolution, turn bloom off and stay there. `PerformanceMonitor` only lowers resolution today.
- **Waking city.** Add a per-instance block index to `Buildings.tsx` and a uniform array `uWake[]`. Windows go from 15% to full. State lives in `src/lib/wake-state.ts` as `wakeState: Record<BlockId, number>`. A block wakes when its section is first reached and stays awake. The hero must still look alive, so HQ and the four district signs start awake.
- **Arrival.** Before the boot sequence, a lime streak falls to HQ. Reuse the look of `Flare.tsx`, in reverse. Under 2 seconds and skippable by scrolling. The hero text is visible from the first frame.
- **`?fx=` flag** that turns each effect off by name, so you can measure what each one costs.

**Acceptance, 2A**
- [x] Hero, studio and contact on tier 1: `__cityFps(5)` averages 45 or more on your laptop, with 120 draw calls or fewer.
- [ ] Side by side, the new tier 1 hero looks richer than the old tier 2 hero. You decide, from screenshots. *Adi's call.*
- [x] District names are readable in the hero at 1258 x 581.
- [x] `docs/baseline.md` lists the cost of each effect. Anything over 2 ms on tier 1 is cut or moved up.

### 2B. Camera

- **`src/world/flight.ts`**
  - `flightCurve(from: CameraKey, to: CameraKey): CatmullRomCurve3` is a pure function that arcs up and around HQ.
  - `flyTo(key: CameraKeyName): void` starts a flight and scrolls the page to the matching section, so camera and text always agree.
  - `flightState = { active: boolean, t: number }`
- `CameraRig` follows the curve while a flight is active. Any wheel, touch or key input hands control back to scroll straight away.
- Scroll between two districts uses the same curve instead of the straight line.
- Flights last 2 seconds or less. Bank by at most 3 degrees, widen the lens by about 6 degrees mid-flight, settle softly.
- **The ride.** In Transit, blend from the map view to a chase shot behind the packet between stations 1 and 3, then back up. Desktop only, tiers 1 to 3. Phones keep the map view.
- `CityPicker` clicks call `flyTo`.

**Free libraries:** already installed: three (`CatmullRomCurve3`), drei, postprocessing, Lenis. The camera doesn't use GSAP. The page does, in 2C.

**Acceptance, 2B**
- [x] Unit test: for every pair of districts, 50 points along `flightCurve` never enter the HQ tower or drop below y = 0.8.
- [x] Scrolling mid-flight takes over within one frame, with no jump.
- [x] Clicking a district lands on the same view as scrolling to it.
- [x] Reduced motion: no flights, no streak, no chase.
- [ ] Screen-record the arrival and the ride. If you wouldn't post them, it isn't done.

### 2C. The page layer: cursor, scroll scenes, text

Read section 5B first. Add one at a time, in this order, and measure after each. The order is by value, so if you hit the budget, stop there.

1. **City glow.** `uCursor` in the `Buildings.tsx` shader brightens windows near the pointer. One additive quad lays a lime pool on the street. The position comes from `src/lib/pointer-state.ts`, projected onto the ground.
2. **Target-lock cursor.** Copy `TargetCursor.tsx` and its CSS from your job finder's `web/src/bits/`, with the licence file.
   - Turn off idle spin and the `difference` blend.
   - It locks onto `a` and `button`. For buildings, `CityPicker` hands it the hovered object's rectangle on screen, through a plain `cursorState = { rect, label }`. Its label replaces the one in `CityHover`.
   - Hide the system pointer only while the custom one is running. Text fields keep the normal one.
3. **Station board.** `SplitFlapText` in `Pipeline.tsx` shows the current stage from `pipelineState`. No loop. The explanation beside it stays plain text.
4. **GSAP and one clock.** Load `gsap` and `ScrollTrigger` after first paint, wired as in section 5B. Use `useGSAP` with a scope, so everything is cleaned up on page change.
5. **Four scroll scenes, no more:**
   - About: one sentence lights up word by word (`ScrollReveal`, blur off).
   - Work: the district's card assembles once when the camera lands, in under 600 ms. It fires on `flightState` ending, or on the section arriving.
   - Experience: the timeline draws itself as a route, linked to scroll.
   - Contact: the page goes quiet as the tower comes up.
6. **Star border** on the main hero button, in the city's lime. The hero heading is never hidden or animated in, because it is the largest paint.
7. **Section shapes.** Replace the repeated rounded card with the shapes in section 5B.
8. **Footer:** credit GSAP and React Bits, now that it's true.

The cursor and city glow run on tiers 1 to 3 with a mouse. Tier 0 gets the station board and nothing else. Each one gets a name in `?fx=`, so you can switch it off and see what it costs.

**Needs your yes:** `gsap` 3.15.1 and `@gsap/react` 2.1.2 from npm.

**Acceptance, 2C**
- [x] `docs/baseline.md` lists each effect with its cost on tier 1. All together: 2 ms a frame or less.
- [x] `__cityFps(5)` still averages 45 or more on your laptop, idle and while scrolling. Any effect that breaks that is cut, not excused.
- [x] Still one WebGL canvas on the page.
- [x] Camera and text agree at every section with GSAP on, and the 2B tests still pass.
- [x] Initial JS is still within 145 KB. GSAP shows up only in a later chunk.
- [x] On a phone: no custom cursor, no GSAP smooth scroll, and no text waiting on an effect to be readable.
- [x] Reduced motion: everything readable straight away, normal pointer.
- [ ] The slop check in section 5B passes.

**Risks**
- *Effects stacking up:* the `?fx=` flag settles arguments with numbers.
- *GSAP and the camera fighting over scroll:* each has its own job, one clock, no pinning.
- *Looking like a component demo:* four scenes, one cursor, one button. Nothing in its stock look.
- *Motion annoys people:* keep the bank small, never spin, never lock scrolling.
- *Looking like everyone else's neon city:* lime and violet only, dark elsewhere. The people and rooms in your districts are what make it yours.

```text
Read docs/upgrade-plan.md: sections 2, 3, 5 and 5B, then Phase 2, and docs/baseline.md. Implement 2A only (I'll run 2B in a separate session).
Before coding, read Buildings.tsx, Sign.tsx, StaticBatch.tsx, Effects.tsx, tier.ts, Flare.tsx and boot.ts and tell me your approach in ten lines.
Cut draw calls first and show me the new count. Then add looks one at a time on ?tier=1, measuring each with __cityFps and logging it in docs/baseline.md.
Judge everything at tier 1 first. Show me before and after screenshots of hero, about, transit and one district before moving on.
```

```text
Read docs/upgrade-plan.md: sections 2, 3, 5 and 5B, then Phase 2. Implement 2B only.
Write the flightCurve test first and show it failing.
The page scroll stays the source of truth: a flight always ends where scrolling would have put the camera.
Finish with the acceptance list and tell me exactly how to record the two clips.
```

```text
Read docs/upgrade-plan.md: sections 2, 3, 5 and 5B, then Phase 2, and docs/baseline.md. Implement 2C only.
Load the portfolio-design skill and the GSAP skills in .claude/skills (react, scrolltrigger, performance). Read the current GSAP, Lenis and React Bits docs before coding; don't rely on memory.
Before installing anything, ask me about gsap 3.15.1 and @gsap/react 2.1.2 from npm. Until I say yes, do steps 1 to 3, which need neither.
Add one effect at a time in the listed order. After each: a screenshot, its cost from __cityFps with ?fx=, and a line in docs/baseline.md. Stop for my check after step 3 and after step 5.
If an effect breaks 45 fps on tier 1, cut it and tell me. Finish with the acceptance list and the slop check.
```

---

## 9. Phase 3: the city obeys

**The headline.** No server, no quota and no bill. Two sessions: **3A** commands, **3B** the tower.

### 3A. Commands

**What the visitor sees.** A slim bar at the bottom: "Ask the city". Three chips beside it: "Show me the interview project", "Wave at Adi", "Is he open to work?". Type, tap a chip, or press the mic. The camera flies and a caption answers.

**`src/lib/commands.ts`** is a pure function with a fixed list, not an AI model:

```ts
type Intent =
  | { kind: "go"; key: CameraKeyName }
  | { kind: "act"; action: "wave" | "ask" | "villa" | "book" | "asof" }
  | { kind: "answer"; id: string }          // a tower broadcast, phase 3B
  | { kind: "open"; target: "resume" | "email" | "quick" }
  | { kind: "unknown"; suggestions: string[] };

export function parseCommand(text: string): Intent;
```

- Matching is by keywords and synonyms per intent, built from project titles, districts and `content/`. Add spellings that speech gets wrong, like "interview IQ" and "next state".
- `act` first flies to the right district, then fires the event `CityPicker` already uses.
- `unknown` never pretends. It says "I can't do that one yet" and offers three things it can do.
- **Say what it is.** The help text reads "Commands run in your browser. No AI model involved." Honest, and engineers will respect it.

**`src/lib/speech.ts`** wraps the browser's own speech recognition:

```ts
export function speechMode(): Promise<"device" | "browser" | "none">;
export function listenOnce(opts: { phrases: string[]; signal: AbortSignal }): Promise<{ text: string; ms: number }>;
```

| Mode | When | What the button says before the first use |
|---|---|---|
| `device` | `SpeechRecognition.available()` with `processLocally` answers "available" | "Your voice stays on this device." |
| `browser` | Plain speech recognition exists. That covers Chrome on desktop and Android, and Safari on iPhone. | "Your browser's speech service turns this into text, by Google in Chrome or Apple in Safari. This site only gets the text." |
| `none` | Everything else | No mic. The bar and chips do the same job. |

- Test for features, never browser names. Firefox 160 and later on desktop works on the device.
- **Don't offer the Chrome language pack download.** One project's notes put it at about 60 MB, and report installs that never finish outside Google's own Chrome.
- One phrase per press, `continuous` off. On iPhone, `continuous` has been reported to never return the final text.
- The mic only starts from a press, and stops after 6 seconds.
- **Transit becomes real.** During a command, Listen, Think, Act and Speak light up from measured times: speech time, match time, flight time, answer time. The log shows them. Scroll drives Transit the rest of the time.

**Acceptance, 3A**
- [x] "Show me the interview project" typed, tapped and spoken (with a stand-in for the mic) all fly to the Studio.
- [x] Tests cover 40 or more phrases, including misheard ones and ten that must return `unknown`.
- [ ] Spoken commands work in Chrome on your laptop, Chrome on Android and Safari on an iPhone. *Needs real devices: [phone-test.md](phone-test.md).*
- [x] No permission prompt before a press. Refusing the mic leaves the typed bar working.
- [x] The bar works by keyboard alone, and answers are announced to screen readers.
- [x] Tier 0: the same commands scroll the page, with no 3D.

### 3B. The radio tower, in your voice

- **A real tower.** `src/world/city/RadioTower.tsx`, made of lattice boxes and drawn in code. Place it on a free edge block away from the four districts, with its own shot for Contact. Rings pulse out from it with the audio level.
- **Eight broadcasts**, 10 to 20 seconds each, with live captions through the existing transcript component. Commands can trigger them:
  1. Who are you?
  2. What is InterviewIQ?
  3. How does your voice pipeline work?
  4. What was the hardest bug?
  5. Why free tiers?
  6. What is PolicyDrift about?
  7. What are you looking for?
  8. How was this city built?
- **About ten short replies** of one or two seconds: "Flying you to the Studio", "Lifting the roof", "I can't do that one yet".
- **Record them in your own voice.** It is free, and nothing else on the site will feel as personal. Kokoro, which you already use, is the backup.
- Files: mono MP3 at about 48 kbps, loaded only when needed. Text in `content/tower.ts` as `{ id, question, answer, audio, flyTo? }`. The fact in each answer comes from `content/`.
- **Sound that reacts** (`ambience.ts`): expose `setMuffle(0..1)`, `duck(on)` and `getLevel()`. Muffle when a case study opens, duck under speech, whoosh on flights.

**Free tools:** Web Audio API, your mic, Audacity or `ffmpeg`.

**Acceptance, 3B**
- [x] No audio plays before a click, and every line has captions.
- [ ] Works on iPhone Safari and Android Chrome with sound on and off. *Needs real devices: [phone-test.md](phone-test.md).*
- [x] A command never waits for audio. The flight starts at once.
- [ ] Record the third reel: you speak, the city goes.

**Risks**
- *Wrong matches:* the fixed list and the test phrases keep it predictable. Add real misses as you find them.
- *iOS audio* needs a tap first and is easy to break, so test on a real iPhone.
- *Browser speech changes:* the typed bar never depends on it.

```text
Read docs/upgrade-plan.md: sections 2, 3, 5 and 5B, then Phase 3. Implement 3A only.
Write the parseCommand tests first, with the 40 phrases, and show me the list before you code.
Build in this order, stopping for my check after each: (1) parser, (2) command bar and chips wired to flyTo and the CityPicker events, (3) speech.
Read MDN's current Web Speech API pages before the speech step; don't rely on memory.
```

```text
Read docs/upgrade-plan.md: sections 2, 3, 5 and 5B, then Phase 3. Implement 3B only.
Draft the eight answers and ten short replies in my voice from content/site.ts and content/projects/*.mdx, for me to edit and record. Don't invent facts; leave a gap where you need one from me.
Build with silent placeholder audio so I can drop my recordings in by file name.
```

---

## 10. Phase 4: districts as doors, and the final polish

### 4A. Doors

The districts already have working toys, so this is about arriving in the real product.

- Clicking a `LivePortal` flies the camera into the gate. The violet veil fills the screen, and an arrival card fades in: product still, one line, "Open InterviewIQ".
- **Open the products in a new tab. Don't embed them.** InterviewIQ needs a mic and a login, which often break inside a frame. NexState would run a second 3D scene on the same page.
- The button must be a real link, because browsers block tabs opened after an animation.
- Case-study pages: the district's screen grows into the page's hero image, so the click feels like one move.
- **Give this city its own place** (Workshop Row is gone since 30 December 2026: VaaniDesk's Call Exchange stands there) with a short case study: the laptop problem, the numbers before and after, how commands work. "44 fps with no glow, to this" is a story an engineer will read.

### 4B. Phones, second pass

- Test on a real mid-range Android and an iPhone.
- Step down while running: resolution first, then agents, then effects. Remember the level in `localStorage`.
- After 10 seconds with no input, drop to 30 fps. Stop drawing when the tab is hidden.
- Re-encode `public/projects/nexstate/demo.mp4` (3.2 MB, the largest file) and confirm no demo video loads before play.

### 4C. Final pass

- Keyboard and screen-reader run through every section, the command bar and custom cursor included.
- The slop check in section 5B, one last time, on the whole site.
- New `og.jpg` and tier 0 stills from the new look.
- Three vertical clips, one per reel moment.

**Free tools:** `ffmpeg`, Lighthouse, `scripts/shoot.mjs`.

**Acceptance**
- [ ] Phone: 30 fps or more while scrolling, no crash in 5 minutes.
- [ ] Lighthouse phone: performance no lower than the phase 0 baseline, accessibility 100 or every miss explained.
- [x] Tier 0, reduced motion, no mic: each one is still a complete site.
- [x] Every portal opens the right product, with no popup blocked.
- [ ] You have three clips you'd post.

**Risks:** polish never ends. When the list is ticked, ship it.

```text
Read docs/upgrade-plan.md: sections 3, 5 and 5B, then Phase 4. Implement 4A, then stop for my check, then 4B, then 4C.
For 4B give me a short test script to run on my own phones and wait for my results before tuning.
```

---

## 11. Phase 5 (optional): the live tower agent

**Is it worth it?** Not yet. InterviewIQ already proves you can ship a live voice agent. This one adds a server, shares your free limits with InterviewIQ, can take 10 to 20 seconds to wake up, and serves about 12 calls a day. Phase 3 gives nearly every visitor the memorable part for free.

**Build it only if all three are true:**
1. Phases 0 to 4 are live, and people have seen them.
2. You keep getting questions the fixed list can't answer, or interviewers ask to see a second voice framework.
3. InterviewIQ's own limits have room to spare.

A visitor calls the tower, talks for up to 90 seconds, and the city moves with the conversation.

### Shape

```text
Browser ── POST /api/tower/ ──► checks: bot, limits, switch ──► short LiveKit token
   │
   └── WebRTC ◄──► LiveKit room ◄──► tower agent
                                      Deepgram Flux ► Groq ► Deepgram Aura-2
agent attributes ──► browser: which stage it's in, which place to show
```

### Decisions I'd make

- **Agent on LiveKit Cloud, with the LiveKit Agents framework (Python).** The free plan includes one agent deployment, and InterviewIQ's Pipecat bot runs elsewhere, so the slot should be free. You then have both major voice frameworks in public. Don't add it to the InterviewIQ server: a busy portfolio could take down your best demo.
- **Endpoint inside the site.** Remove `output: "export"` in this phase only. Pages still prebuild as static, and the site gains one function. `bundle-report.mjs` and `npm run preview` read `out/`, so both need updating.
- **`gpt-oss-20b` as the tower's model.** InterviewIQ uses `gpt-oss-120b`, and Groq's limits are per model and shared across your organisation, so this keeps the two apart. Check which model InterviewIQ falls back to.
- **One tool only: `show_place(place)`**, with a fixed list: `hq, transit, studio, estate, lab, exchange, tower`. The agent sets an attribute on itself, the browser checks it against the list and turns it into the same `Intent` phase 3 uses. No web access, no email, no database.
- **It says it's an AI**, in its first line. It never claims to be you.

### Cost and limits

| Service | Free allowance (read 21 to 22 Dec 2026) | What it means here |
|---|---|---|
| LiveKit Build | 1,000 agent minutes a month, 5 at once, **shared across your projects**. Hard stop, no bill. | The real ceiling |
| Groq | The page lists 10 requests a minute, 100 a day and 8K tokens a minute for each gpt-oss model. It doesn't say clearly which plan that is. **Check your own limits page.** | One call at a time |
| Deepgram | $200 credit, no expiry, no card. Flux $0.0065 a minute, Aura-2 $0.03 per 1,000 characters. | About $11 a month at the full cap below, so roughly 17 months from a full $200 |
| Upstash Redis | 500K commands a month | Plenty for counters |
| Vercel Hobby | 1M function calls, 1 rate-limit rule, BotID Basic free | Plenty |

**Limits to start with**, all in `src/lib/tower-limits.ts`:

| Limit | Value | Reason |
|---|---|---|
| Call length | 90 s, with a spoken goodbye at 80 s | Long enough for the magic, short enough to share |
| Calls at once | 1 | Groq's tokens a minute |
| Calls per visitor | 2 a day | Stops one person draining it |
| Calls per day | 12 | At about 7 turns each, 84 of Groq's 100 daily requests |
| Calls per month | 380 | 570 minutes, leaving about 430 for other LiveKit use |
| Prompt size | 1,200 tokens, replies under 120 | 6 turns a minute fits 8K tokens |

If your Groq page shows higher limits, raise calls per day first. LiveKit's 1,000 minutes is then the wall.

### Abuse protection

1. BotID Basic on the route. Vercel's rate-limit rule: 5 requests per 10 minutes per IP.
2. Counters in Redis with a salted hash of the IP that expires in a day. **If Redis is down, refuse the call.**
3. Token: one room, one identity, microphone only, no data publishing, 2-minute expiry. Room: 2 people at most.
4. **The agent enforces the 90 seconds** and deletes the room. Never trust the browser's timer.
5. Also hang up after 12 seconds of silence.
6. A `tower:off` key in Redis closes the line at once with no redeploy.
7. Prompt: only talks about you and your work, from `content/`. Refuses salary, private life, opinions on people and anything it doesn't know, and points to your email.
8. Privacy line beside the button: "Audio is processed live by LiveKit, Deepgram and Groq to answer you. This site doesn't record or save it." **Check recording and training settings in each dashboard before you publish that.**

### The call, as the visitor sees it

- **Tuning in.** A sleeping free agent can take 10 to 20 seconds to join. Make that the show: static, a dial sweeping across the skyline, rings searching, "finding a signal". Request the agent the moment the panel opens, not when the mic is allowed.
- After 25 seconds without an agent, drop to the broadcasts: "The operator is out. Try a recording."
- **On air:** captions, a countdown ring around the tower and one big "Hang up".
- **Line closed:** no error, just the eight broadcasts and your email.
- Three example prompts on screen, because people freeze at a mic: "Show me your best project", "How fast is your voice bot?", "Are you open to work?"

### Files

- Create: `src/app/api/tower/route.ts`, `src/lib/tower-limits.ts` (with tests), `src/lib/tower-state.ts`, `src/components/TowerCall.tsx`, `agent/` (Python, its own README and `.env.example`)
- `towerState = { status: "idle" | "tuning" | "live" | "ended" | "closed", stage: "listen" | "think" | "act" | "speak" | null, level: number }`
- New packages: `livekit-client`, `livekit-server-sdk`, `botid`, `@upstash/redis`. All free. `livekit-client` loads only when the panel opens.

### Transit and the trip card

- `pipelineState` gains `source: "scroll" | "command" | "live"`. During a call the agent drives it: hearing you is Listen, waiting on the model is Think, `show_place` is Act, talking is Speak.
- After a call, a "trip card" shows your question, the four measured timings and the total. It downloads as a PNG made in the browser, with no name or IP in it.

**Acceptance**
- [ ] "Show me the interview project" makes the city fly to the Studio while the agent talks, through the phase 3 commands.
- [ ] With the tab's JavaScript paused, the call still ends at 90 seconds.
- [ ] A third call from one visitor, a 13th in a day and a second at the same time each get the friendly closed state. All three have tests.
- [ ] Redis unreachable: call refused, page fine.
- [ ] `curl` on the endpoint gets no token.
- [ ] Ten attempts to make it break character, reveal its prompt or state something false about you are logged in `docs/tower-redteam.md`, with results.
- [ ] Build output still marks every page as static. Initial JS is still within budget.
- [ ] InterviewIQ still works while a tower call is live.
- [ ] The packet's position matches the agent's real state for a full call, and hands back to scroll with no jump.

**Risks**
- *A post goes viral and the day's calls are gone in an hour:* expected, and handled. The broadcasts take over.
- *Slow replies:* your case study says InterviewIQ takes about three seconds. The tower has no patience hold, so aim for under 1.5 seconds, measure it, and show the real number.
- *It says something wrong about you:* small fact sheet, "I don't know" allowed, red-team list.
- *`trailingSlash: true`* redirects `/api/tower` to `/api/tower/`. Call and protect the version with the slash, or BotID may flag real people.

```text
Read docs/upgrade-plan.md: sections 2, 3 and 5, then Phase 5. Implement it in this order, stopping for my check after each:
(1) tower-limits.ts with tests, and the API route returning a token, using fake keys in tests;
(2) the Python agent, talking to me locally with no 3D;
(3) TowerCall.tsx with tuning, live, ended and closed states;
(4) show_place wired to the phase 3 intents;
(5) Transit and the trip card.
Read the current LiveKit Agents, LiveKit token and BotID docs before coding; don't rely on memory.
List every account, key and dashboard setting you need from me at the start. Never print or commit a secret.
Don't deploy. End with the acceptance list and the red-team log.
```

---

## 12. Overall risks

| Risk | Guard |
|---|---|
| It looks great only on fast machines | Tier 1 on an Intel UHD 620 is the design target and the acceptance test. |
| Numbers that lie | Real frames count, not only `?bench`. |
| Slower first load | 3D stays behind first paint. JS budget checked every phase. |
| Motion or effects drive people away | Flights of 2 seconds or less, scrolling always wins, `/quick/` for anyone in a hurry. |
| It looks AI-made, or like a component demo | The standard and check in section 5B, and few effects, each reworked for the city. |
| Third-party skills and code | Exact versions, licences kept, no hooks, nothing installed without your yes. |
| Phone heat and crashes | Step-down while running, 30 fps when idle. |
| Browser speech changes or fails | Typing and chips do the same job. |
| Voice bill, phase 5 only | LiveKit stops at its cap and Deepgram has no card on file. Keep it that way. |
| Spectacle hides the engineer | `/quick/`, measured timings and the city's own case study. |

## 13. Definition of "shipped"

You're done after phase 4. Phase 5 is a new project, not a missing piece.

## 14. Your calls

1. **InterviewIQ repo:** hide the link, or make it public after a secrets scan? *Hide now, open once scanned.* An open repo of your best project is worth more than any effect here.
2. **Voice through the browser's own service:** fine with a clear label, or on-device only? *With the label. On-device only would lose Android and iPhone.*
3. **Broadcast voice:** yours, or Kokoro? *Yours.*
4. **Tower's character:** a radio operator, or a neutral guide? *Operator. It suits the world.*
5. **Salary and notice period:** should the tower answer? *No. It should point to email.*
6. **Web Analytics:** on or off? *On. Page views are the only way to know whether anyone visits.*
7. **VaaniDesk on Workshop Row?** The row still says "Opening soon", and VaaniDesk looks close to finished. *Yes, once its demo video exists. It fills the emptiest district with a second voice project.*
8. **Lime on near-black:** keep it, or change it? It's your identity, and also one of the most common AI palettes now. *Keep it, and use lime only for the live signal. That makes it a choice instead of a default.*
9. **Body font:** keep Geist, or try another free one? *Try two in phase 1 and decide from screenshots.*
10. **The installs in section 5B:** all, some or none? *All four skill sets, and GSAP at 2C.*

## 15. Check again before building

- Phase 0: loading on your phone's mobile data, not only on Wi-Fi.
- Phase 1: the polish branch on a real phone.
- Phase 2C: the React Bits and GSAP versions and licences, because both change often.
- Phase 3: browser speech support, because it changed twice this autumn.
- Phase 5: your own Groq limits page, how much of the $200 Deepgram credit is left, and whether your LiveKit agent slot is unused.

## 16. Sources

**Seen or measured directly, 22 and 23 Dec 2026:** your repo (`master` 3bc6f17, `polish/site-pass` 8ca915d), your Vercel deployments, and the live site in Chrome on your laptop.

**Hiring**
- UXfolio, State of UX Portfolios 2026: https://blog.uxfol.io/how-hiring-managers-review-ux-portfolios/

**3D and performance**
- Brice Deguigne's portfolio: https://tympanus.net/codrops/2026/11/25/brice-deguigne-3d-portfolio/
- Emotion Agency: https://tympanus.net/codrops/2026/12/18/emotion-agency/
- Joseph Santamaria's portfolio: on Codrops, 28 Apr 2026
- three.js in 2026: https://www.utsubo.com/blog/threejs-2026-what-changed
- Glow without bloom: https://discourse.threejs.org/t/glow-effect-to-linebasicmaterial-without-bloom/84313

**Design skills and effects** (files read 23 Dec 2026)
- avoid-ai-design: https://github.com/funboy322/avoid-ai-design
- Emil Kowalski's skills: https://github.com/emilkowalski/skills
- Anthropic's frontend-design: https://github.com/anthropics/skills
- threejs-skills: https://github.com/emiliodominguez/threejs-skills
- React Bits and its licence: https://github.com/DavidHDev/react-bits
- GSAP's official skills, already in your repo: https://github.com/greensock/gsap-skills
- GSAP licence: https://gsap.com/standard-license
- Lenis with GSAP: https://github.com/darkroomengineering/lenis
- Left out: https://github.com/pbakaus/impeccable, https://github.com/Leonxlnx/taste-skill, https://github.com/nextlevelbuilder/ui-ux-pro-max-skill, https://github.com/EnzeD/r3f-skills, https://github.com/emalorenzo/three-agent-skills
- Optional: https://github.com/vercel-labs/agent-skills

**Browser speech**
- MDN, Using the Web Speech API: https://developer.mozilla.org/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API
- Browser support, Nov 2026: https://micdrop.dev/blog/web-speech-api
- On-device support table: https://caniuse.com/mdn-api_speechrecognition_processlocally
- Language pack size and failed installs, one project's notes: https://github.com/amngy/glossa/issues/47

**Voice portfolios that already exist**
- https://levelup.gitconnected.com/i-built-and-deployed-a-voice-ai-agent-to-my-portfolio-in-30-minutes-dd28dbbf0aed
- https://dev.to/roshan_sharma_727f281cdd4/how-i-built-an-ai-driven-portfolio-with-an-autonomous-voice-assistant-3mgd

**Free plans**
- LiveKit: https://livekit.com/pricing.md
- Groq limits: https://console.groq.com/docs/rate-limits.md
- Deepgram: https://deepgram.com/pricing.md
- Vercel Hobby: https://vercel.com/docs/plans/hobby.md
- Vercel Web Analytics: https://vercel.com/docs/analytics/limits-and-pricing
- Vercel rate limiting: https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting
- Vercel BotID: https://vercel.com/docs/botid
- Upstash Redis: https://upstash.com/pricing/redis.md
