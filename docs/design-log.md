# Design log

One entry per phase: what changed, why, and what was kept on purpose. The rules are in [DESIGN.md](../DESIGN.md).

## Phase 4: doors, phones and the final pass (1 January 2027)

Pictures: [1440x900](design/phase4-hero-1440.webp), [1258x581](design/phase4-park-1258.webp), [390x844](design/phase4-park-390.webp), [844x390](design/phase4-sideways-844.webp)

### What changed

- **Gates are doors.** Click a district's glowing gate and the camera dives through violet to a card with the product's picture and a real link, so no browser blocks it. "Back to the city" returns to the same view.
- **Opening a case study is one move:** the project's billboard lifts off the city and lands on the page's picture.
- **This city is a project too.** It stands in the Miniature Park as a white card model on a table, with a board showing what the current frame costs, and has its own case study.
- **Case studies open with the product:** picture beside the text, and no video is fetched before someone presses play.
- **Smooth edges on every tier,** for 0.9 to 1.5 ms a frame on tier 1. They were jagged before.
- **The city paces itself.** A slow device gives up sharpness first, then passers-by, then effects. After ten quiet seconds a phone rests at 30 fps, and a hidden tab draws nothing.
- **Three layouts, one rule.** Text sits beside the city in a wide window and under it on phones and upright tablets. The page and the camera share that rule, and a test keeps them in step. A phone held sideways gets shorter cards and a lowered city.
- **The moving city can be turned off** from the footer. The choice lasts for the visit, and the footer then offers to turn it back on.
- **Buttons answer a press:** they shrink by 3% for as long as they are held.
- PolicyDrift's picture is new, taken from the live app.

### Fixed on the way

- A phone held sideways showed a nearly black hero, and its districts hid behind the card.
- On an upright tablet the text lay beside a city that was framed for text below it, and the command bar floated over the words. The bar now sits in the header there.
- At 200% zoom "How I build" cut its text off. Low windows now list all four stops and pin nothing.
- Resting reset the city's clock, which froze parts of it on phones, and made the pacing forget what it had learned.
- On small phones the district names showed through "Aditya Mishra.". Names now stay above the heading, and are left out on screens under 350 px wide.
- On a desktop the command chips slid over "Hello from HQ." in the first moments of scrolling.
- In squarer windows (1024x768) Alex's words ran off the right edge. The camera now looks wider there.
- On case-study pages the district's name sign was cut by the header.
- PolicyDrift's gate could not be clicked at 1258x581: a looser box in front of it took the click.
- `@react-three/drei` was installed but never used. It is gone.

### Decided without Adi

- The role line for "This city" ("My own site. 3D scene, commands, content and performance") is my wording.
- Real phones are tested with `/?fps`, which shows frames a second in the corner. The steps are in [phone-test.md](phone-test.md).
- Small things outside the plan: the off switch, and "opens in a new tab" for screen readers on outside links.

### Slop check

- **Every section** photographed at 360x740, 390x844, 1258x581 and 1440x900, plus 320x640, 375x553, 390x664, 844x390, 820x1180, 1024x1366, 1080x1920 and a 200% zoom (629x290).
- **Could it be someone else's site?** No: every screen but the quick page shows the city, and the quick page is plain on purpose, because it gets printed.
- **Taken away:** the Research Lab's floating answer card, whenever you are in another district. It stuck out from behind two other projects' text.
- **Scanner** (`avoid-ai-design`, check only): 11 findings, none P0, at most one tell in any file. What is new since phase 1:

| Flagged | Why it stays |
|---|---|
| Warm glow under the lit words in About | It is a row of lit windows, and the only place with it |
| "No mic found" | An error message with its cause, not an empty state |

- **Motion**, against `review-animations`: one finding, no press feedback on buttons. Added. Interface motion stays under 300 ms and scrolling always wins.
- **Reduced motion:** no flights, no chase, no cursor effects, and a door opens its card at once (`check-flights`, `check-doors`).

### Accessibility, WCAG 2.2 AA

| Finding | Criterion | Was | Now |
|---|---|---|---|
| Text cut off at 200% zoom in "How I build" | 1.4.4, 1.4.10 | serious | All four stops are listed |
| No way to stop the moving city without a system setting | 2.2.2 | serious | A switch in the footer, first in the tab order too, that lasts for the visit |
| Demo films had no description of their picture | 1.1.1 | moderate | Each has one |
| Outside links opened a new tab without saying so | 3.2.5 (AAA) | minor | Screen readers hear it |
| Quick page and footer links under 44 px on touch | 2.5.8 passed, our own rule did not | minor | 44 px, except links inside a sentence |

Keyboard: every control has a name and a visible focus, in reading order, on the home page, the quick page, the case studies and the 404. Text over the city: all 52 lines pass.
The glowing gates only open with a click or a tap. By keyboard, each project's "Live" link leads to the same place.
No one has tried it with a real screen reader yet.

### Not checked

- The frame rate, the Lighthouse scores and five minutes on a phone, on the finished build: other programs kept the laptop too busy to measure fairly.
  The first view took 90 draw calls. The 60 frames a second in the "This city" case study is from phase 2B.
- The three vertical clips (`scripts/film.mjs`) are not filmed yet.
- A real iPhone and a real Android phone: [phone-test.md](phone-test.md).
- The voice recordings are postponed (Adi's choice). Until then the tower answers in writing.
- An error inside a running frame still freezes the city's picture. The page stays usable.

## Phase 3B: the radio tower, and four scroll scenes (30 December 2026)

Pictures: [1258x581](design/phase3b-tower-1258.webp), [390x844](design/phase3b-tower-390.webp)

### What changed

- **A radio tower** on its own rock north of the city, drawn in code. It is what Contact looks at. Click it and it answers "What are you looking for?".
- **Ten broadcasts** (the plan's eight, plus NexState and VaaniDesk) and 17 short replies, as captions. Broadcasts arrive word by word.
- **Your voice is a file away.** Save `public/tower/<name>.mp3` and the next build finds it. Scripts and steps are in [recording.md](recording.md). Until then there is no play button at all.
- **Sound that reacts:** the city dips under a voice, sounds muffled inside a case study, and air rushes past on a flight. The tower's rings follow the voice.
- **Four scroll scenes** with GSAP: About's last sentence lights up word by word, Experience's line draws itself, each project card assembles once, and the city dims behind Contact.

### Fixed on the way

- The four district names piled up behind the tower at Contact. They fade out there.
- The lit words in About looked like selected text. Now a thin warm light sits under each word.
- From the review: Escape stops a broadcast from anywhere, captions wait up to 2 s for a recording to load, the tower goes quiet while the next clip loads, and a command opens no audio channel while the sound is off.

### Decided without Adi

- "What was the hardest bug?" tells the story of the lab card that redrew itself on every frame. **Adi should confirm it is the story to tell.** Its facts, and those of "How was this city built?", come from this repo's docs, not from `content/`.

### Slop check

- Lime appears on the tower only while it speaks. At rest its light is a slow warm white.
- Contrast: all 52 lines pass, with the tower behind the text too.

### Not checked

- A real iPhone and a real Android phone, with sound on and off. The recordings themselves.

## VaaniDesk's own district: the Call Exchange (30 December 2026)

Pictures: [1258x581](design/exchange-1258.webp), [390x844](design/exchange-390.webp)

- **Adi's correction:** VaaniDesk is a main project, so it no longer stands under "Side projects". Workshop Row and its empty plots are gone.
- **The district:** a clinic's front desk at night. Its film plays on the roof, the phone rings, the three languages are lit over the window, and a door leads to the live site.
- **The toy:** ring the phone (click it, or type "ring the phone"). A card shows the rule that matters: the model proposes, code reads it back, and only a yes saves it. It says "Demo, not a real call".
- **Scaffolding at the back corner,** because the page says projects in progress still have some.
- **Four districts, four projects.** A fifth project stops the build with a clear message until the city gets another district.
- The 30-second page lists all four and still prints on one sheet, Letter or A4.
- The hero's small counts are hidden on windows under 860 px high, where the command bar covered them.
- The share picture and the two still pictures were taken again.
- Fixed: a very quick Tab after Escape in the command bar was undone one frame later.

## Phase 3A: ask the city (29 December 2026)

Pictures: [1258x581](design/phase3a-bar-1258.webp), [1440x900](design/phase3a-bar-1440.webp), [390x844](design/phase3a-bar-390.webp)

### What changed

- **"Ask the city".** Type, tap a chip or press the mic; the camera flies there and a caption answers. A fixed word list, no AI model, and the bar says so.
- **The answer shows measured times:** heard, matched, flew, answered. The four Transit stations light up as a command goes through them.
- **The first mic press only says where the voice goes.** Listening starts with the second press.
- **The bar keeps to the side without text,** so it never covers a card's buttons. An answer about the place on screen leaves after 5 seconds.
- On phones it is one button, bottom right, that opens the bar.
- "Scroll to fly in" is gone on screens under 700 px high, where it ran into the bar.

### Different from the plan

- Answers cover work, location and pay only. The rest are the tower's broadcasts, in 3B.
- A mic session's three best guesses are tried in order, not only the first.
- The camera ignores commands' station lights: its ride through Transit follows the scroll alone.

### Slop check

- Lime is used for the focus ring, "Start listening" and the live mic only. The bar is a plain dark field, with no glow, gradient or blur.
- Contrast: all 53 lines pass. Buttons are at least 44 px on phones.
- `node scripts/check-commands.mjs` covers typing, tapping, a stand-in for speech, a refused mic, the keyboard, no 3D, and a phone.

### Acceptance review

A fresh reviewer said ready after six fixes. All six are done: the listening clock now starts after the permission prompt, "close the villa" no longer opens
it, four phrases that got a wrong answer are right, a command waits for a city that is still loading, and focus and announcements
work by keyboard. Kept: "Stop listening" cancels instead of using what was heard so far.

**Not proven yet:** a real voice. It needs Adi's laptop, an Android phone and an iPhone.

## Phase 2C: the page layer (28 December 2026)

Done: everything that needs no new package. The GSAP steps (one shared clock and four scroll scenes) wait for Adi's yes.

| | Pictures |
|---|---|
| Section shapes, before and after | [1258x581](design/phase2c-shapes.webp) |
| The cursor | [free, on a link, on a building, on a gate](design/phase2c-cursor.webp) |
| Every section | [1440x900](design/phase2c-after-1440x900.webp), [1258x581](design/phase2c-after-1258x581.webp), [390x844](design/phase2c-after-390x844.webp), [360x740](design/phase2c-after-360x740.webp) |

### What changed

- **The visitor carries a light.** Windows near the pointer switch on and the street under it glows lime. It is drawn inside the existing building and ground shaders, not as the extra quad the plan suggested, so it adds no draw call.
- **A cursor that locks on.** Brackets close around links, buttons and buildings, and name the building. It replaces the old hover label. No spin, no blend. Phones and reduced motion keep their normal pointer.
- **A shape per section.** Work is a case file with its status on the tab, "How I build" a station board, Experience a line with stops, the facts in About a ticket. The live transcript kept its card.
- **The station board flips** to the current stage, once per change. The explanation beside it is plain text, and the letters are there before the script is.
- **A light circles the main button** three times, then rests. It starts again on hover, with a mouse only.
- **Project files fit a 1258x581 screen.** PolicyDrift was already too tall for it before this phase.
- The city no longer offers to fly you to the section you are already in.

### Taken away

| Screen | Removed |
|---|---|
| Experience | The card around everything |
| About | Separate boxes for each fact |
| How I build | Separate boxes for the steps and the log, and a second layout for phones |
| Work | The boxes inside the side-projects card |

### Slop check

- **Scanner** (`avoid-ai-design`, check only): 10 findings, none P0, at most one tell in any file.
- **Could it be someone else's site?** Experience was the closest to a template. It is now a line with stops, but still the plainest screen.
- **Motion**, against `review-animations`: the board settles within 300 ms and only transforms. The cursor settles in about 200 ms and can be interrupted. Only the button's light loops, and only while hovered.
- **Reduced motion:** no canvas, no custom cursor, all transcript words shown, and nothing moved between two screenshots a second apart in seven sections.
- **Text over the city:** 53 lines measured, all pass. Experience is measured for the first time, now that it has no card.

### Acceptance review

A fresh reviewer found no crash or leak, and nine smaller things, all fixed. The main ones: the button's light could keep running off screen on phones after a tap, some
buttons were under 44px on touch screens, a pen could lose its pointer, and the contrast check skipped Experience.

### Cut or left out

- **The button light's first version** used a mask and measured about 2.7 ms a frame. The version kept has no mask.
- **React Bits' own StarBorder** now draws on a canvas. Ours is CSS with the same idea.

## Phase 2B: a camera that flies (27 December 2026)

| | Before | After |
|---|---|---|
| A click on NexState | the page scrolled and the camera cut through the city | [frame by frame](design/phase2b-flight.webp) |
| "How I build" | one still map view | [the ride, frame by frame](design/phase2b-ride.webp) |
| Every section at rest | the phase 2A sheets | [1440x900](design/phase2b-after-1440x900.webp), [1258x581](design/phase2b-after-1258x581.webp), [390x844](design/phase2b-after-390x844.webp), [360x740](design/phase2b-after-360x740.webp) |

### What changed

- **Clicking a place flies there**, up and around HQ, in 1.8 seconds. The camera code moves the page on the same frame and curve, so text and camera land together, on phones too.
- **Scroll stays in charge.** A wheel, touch or key ends a flight within a frame, and the camera carries on at about the speed it had.
- **Scrolling between districts** follows the same arc instead of a straight line.
- **The ride.** In "How I build" the camera drops from the map to just above the rooftops, follows the request from Ear to Brain to Hands, and climbs back.
  Desktop only. Phones keep the map.
- **The request now stops at the Hands** to work, then takes the result back to the Brain. Before, it drove past the Hands and waited at the Brain.

### Taken away

No screen gained anything at rest, so there was little to remove. The ride lost its first, lower path: at street level, buildings kept covering the request.

### Slop check

- **Scanner** (`avoid-ai-design`, check only): the same 10 findings as in phase 2A, none P0, at most one tell in any file.
- **Could it be someone else's site?** The ride only makes sense here: it is the voice pipeline, driven through the city built for it.
- **Motion**, against `review-animations`: a flight is rare, starts from a click, shows where a place is, and can be interrupted. It is far longer than a
  menu's 300 ms because it is a journey, not a control. The ride moves only as the visitor scrolls, or on "Play the trip". Bank is at most 3 degrees.
- **Reduced motion:** no canvas by default. With a tier forced in the address, the camera cuts between shots: no flight, no ride.
- **Text over the city:** `node scripts/check-contrast.mjs` now also checks four points along the ride. All pass.

### Acceptance review

A fresh reviewer found one real bug, now fixed: a district clicked during "Play the trip" moved the camera but not the page. Also fixed: on phones the
text arrived before the camera, the request jumped between stations when seen up close, and the Back button or a new window width did not end a flight.

### Cut or left out

- **A chase right behind the request, at street level:** blocks are too close together. The camera rides above and behind instead.

## Phase 2A: a rich city on an ordinary laptop (25 December 2026)

| | Before | After |
|---|---|---|
| Hero, 1258x581 | [old tier 2 beside new tier 1](design/phase2a-hero-side-by-side.webp) | |
| Desktop, 1440x900 | [phase 1 sheet](design/phase1-after-1440x900.webp) | [sheet](design/phase2a-after-1440x900.webp) |
| Short laptop, 1258x581 | [phase 1 sheet](design/phase1-after-1258x581.webp) | [sheet](design/phase2a-after-1258x581.webp) |
| Phones, 390x844 | [phase 1 sheet](design/phase1-after-390x844.webp) | [sheet](design/phase2a-after-390x844.webp) |
| Small phone, 360x740 | [phase 1 sheet](design/phase1-after-360x740.webp) | [sheet](design/phase2a-after-360x740.webp) |
| The arrival | none | [frame by frame](design/phase2a-arrival.webp) |

### What changed

- **Light has a source.** Every glow sits on something that would give light: a sign, a gate, a lit room, a lamp, the beacon,
  the island's lit rim. That is what keeps it on the right side of "no glow as decoration".
- **Four names, not twenty signs.** In whole-city shots the small signs give way to four name plates that keep one size on screen.
- **The city wakes as you read.** Station blocks keep 15% of their window light until their section is reached. HQ and the four names start awake.
- **The arrival.** A lime signal falls to HQ and the city boots outward from it. 1.65 seconds, after a short wait for steady frames. Any scroll finishes it at once.

### Taken away

| Screen | Removed |
|---|---|
| Hero, Contact | Every small sign and card nobody could read from there |
| Contact on phones | The name plates that sat behind the heading |
| Districts | Signs of other districts once they are too small to read |
| All | Hard, jagged edges on windows |

### Slop check

- **Scanner** (`avoid-ai-design`, check only): 10 findings, none P0, at most one tell in any file. The same ten as in phase 1, kept for the same reasons.
- **Could it be someone else's site?** Not the hero, the districts, About or Contact. Experience is still the plainest screen, and is due in 2C.
- **Motion**, against `review-animations`: the arrival is seen once a visit, explains where the city comes from, and can be interrupted.
  The waking blocks change light only. Nothing on the page itself got new motion.
- **Reduced motion:** no canvas, a still of the awake city, and nothing moved between two screenshots a second apart in seven sections.
  With a tier forced in the address, the city is up and awake from the first frame and no signal falls. Agents and signs still move there; no visitor gets that without typing it.
- **Text over the city:** `node scripts/check-contrast.mjs` passes on every line.

### Acceptance review

A fresh reviewer found one regression, now fixed: tablets and phones held sideways use the phone camera but got the desktop
sign rules, so name plates covered the "How I build" section. Also fixed: a shorter arrival, smooth edges measured again and cut,
safer shader maths, and a small memory leak when a phone is rotated.

The safety net can't tell a browser held at 30 fps by a battery saver from a slow laptop, so both lose bloom.

### Cut or left out

- **Sharper picture on tier 1:** 1.7 to 4.7 ms, over the 2 ms limit.
- **Smooth edges (4x MSAA) on tier 1:** about 3 ms in the studio. Building outlines and thin lines keep their stair-steps there; windows are smoothed in their own shader.
- **Bloom at half resolution:** not tested. The bloom in use ignores that setting, so it would need a different kind of blur.
- **Tilt-shift, ambient occlusion, wet streets:** tier 3 only, and not in this run's list.

## Phase 1: a clear path, and no template look (24 December 2026)

| | Before | After |
|---|---|---|
| Phones, 390x844 | [sheet](design/phase1-before-390x844.webp) | [sheet](design/phase1-after-390x844.webp) |
| Desktop, 1440x900 | [sheet](design/phase1-before-1440x900.webp) | [sheet](design/phase1-after-1440x900.webp) |
| Small phone, 360x740 | not taken | [sheet](design/phase1-after-360x740.webp) |
| Short laptop, 1258x581 | not taken | [sheet](design/phase1-after-1258x581.webp) |

### What was taken away

| Screen | Removed |
|---|---|
| Hero | The spaced capital label, the lime full stop, the availability dot (availability and location now sit under the role) |
| About | The label, and the building that blacked out the left of the frame |
| Experience | The label |
| Transit | The label, "01" style numbers (now 1 to 4), pills around the stack |
| Work | The label, "District 01", the status pill, stack pills; on phones, the cover image |
| Contact | The label, the availability dot |
| Header | The pinging dot, one of the two lime buttons |
| Everywhere | Monospace outside the transcript clock, the example log and the city status |

### Look changes to approve

These go a little past "clean out the template look", so Adi should see them:

- The toolbox list has a soft dark backing. Its pills used to provide the contrast.
- The label that follows the cursor lost its lime border and glow.
- The violet and lime glow behind the still city is gone.
- "Get in touch" in the header is outlined, so each screen has one lime action.

### Left for later

Phones held sideways get the desktop layout: the hero buttons start below the fold and project cards are taller than the
screen. Everything can be reached by scrolling. Fix it with the cards in phase 2C.

### Scanner (`avoid-ai-design`, check only)

23 findings before, 10 after. None at the top level (P0), and at most one distinct tell in any file.

| Still flagged | Why it stays |
|---|---|
| Geist as the body font | Adi chose to keep it after a trial of two others (25 December 2026) |
| Blurred header and phone menu | Text scrolls under both, and the header's blur has no measurable cost |
| `ArrowRight` and `Check` icons | Both do a job: "next project" and "copied" |
| Pulsing dot in the transcript | Pulses only while words are being typed |
| Middle dots in the 3D city | They are on signs, drawn like real signs |

### Text over the city

`node scripts/check-contrast.mjs` measures each word against the brightest thing that passes behind it, at 390x844,
1258x581 and 1440x900. Every line passes WCAG AA. The worst before the fix was Contact on phones, at 1.24:1.

### Motion

- Checked against the `review-animations` standards. Interface transitions are 150 to 300 ms and nothing uses `transition: all`.
- The scroll cue in the hero loops until you scroll. It stays because it points to the way in.
- With reduced motion on, nothing moved between two screenshots a second apart in any section, and every word of the
  transcript showed at once.

### Could it be someone else's site?

The hero, the districts and About: no, the city carries them. **Experience is the closest to a template:** a plain card with
bullet points. It is due in phase 2C with the other cards.

### Acceptance review

A fresh reviewer checked the phase against its goals: ready after fixes. Fixed: availability and location now sit under the
role in the hero, everything important fits on a 1258x581 screen, the phone menu stays reachable with text at 200%, and the
hero's city status no longer sticks on "connecting" after coming back from a case study.
