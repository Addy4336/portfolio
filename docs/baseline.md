# Baseline, 23 December 2026

What the site does today on Adi's own laptop, so later phases have something honest to beat.
Branch `upgrade/phase-0`, production build served from `out/`.

**Machine:** Intel UHD 620, 8 GB RAM, Windows 11, plugged in, Balanced power plan, Chrome.
Roblox Studio was closed. ChatGPT and the Claude app stayed open, with about 840 MB of memory free.
With Roblox Studio open the same page swung between 20 and 57 fps, so **only compare runs made with it closed**.

## Frame rate and render cost

`node scripts/measure.mjs`, visible window, 1258 x 581 page, 5 s of real frames per row.
"Scene" is the 3D scene alone. "With effects" also runs bloom and the other tier 2 passes.

| Tier | View | Average fps | 95th percentile frame | Worst frame | Scene | With effects | Draw calls (with effects) |
|---|---|---|---|---|---|---|---|
| 1 | hero | 47.1 | 33.4 ms | 83.3 ms | 6.3 ms | none on tier 1 | 169 |
| 1 | studio | 53.4 | 33.3 ms | 33.4 ms | 9.4 ms | none on tier 1 | 139 |
| 1 | contact | 57.0 | 33.2 ms | 33.5 ms | 5.9 ms | none on tier 1 | 176 |
| 2 | hero | 43.5 | 33.6 ms | 50.5 ms | 7.8 ms | 17.5 ms | 171 (190) |
| 2 | studio | 39.3 | 50.0 ms | 66.7 ms | 10.0 ms | 16.8 ms | 138 (156) |
| 2 | contact | 41.1 | 49.9 ms | 50.2 ms | 6.3 ms | 14.5 ms | 177 (195) |

Effects cost 7 to 10 ms a frame on this laptop, about doubling the scene. One run each, so treat
differences under about 10 fps as noise. Tier 2 can change its own resolution, so its rows aren't all at the same sharpness.

## Where the missing milliseconds go

The scene bench says 6 ms, which should mean a steady 60 fps. Real frames don't reach it.
A trace of the idle hero on tier 1 (13 samples over 40 s) names the cost:

**Chrome's GPU process, translating our draw calls.** Its main thread spends 15 to 25 ms on each drawn
frame, and 12 to 20 ms of that is WebGL commands (36 to 41 ms and 32 ms in the first sample, right after loading).
Nearly all of it is processor time, not waiting. The graphics chip itself is only about 45% busy.
That points at the cost of issuing draw calls, about 170 a frame, rather than at pixels.
**This is a lead, not a proven cause.** Contact has the most draw calls and the best frame rate, and the same
WebGL work has measured 5 ms and 40 ms on an unchanged page, so the laptop's own speed matters at least as much.

| Per drawn frame, outside the scene bench | Time |
|---|---|
| Chrome's GPU process, WebGL commands | 12 to 20 ms |
| Chrome's GPU process, drawing the page itself | 3 to 5 ms |
| Page scripts (every `useFrame` plus three.js) | 4 to 7 ms |

These run at the same time on different threads, so they don't add up. The slowest one sets the frame rate.
The bench misses it because it draws 60 identical frames back to back, with nothing else running.

An earlier trace saw the same WebGL work take 40 ms, then 5 ms, with no change on the page.
The blur test below fell from about 57 fps to about 21 fps partway through, also with no change on the page.
The laptop itself speeds up and slows down (heat or power limits are likely, not proven).

**Header blur (`backdrop-blur-md`):** no measurable gain from removing it. 14 alternating pairs gave a median of 29.0 fps with
the blur and 28.9 without. It stays.

**For phase 2:** before merging anything, test the lead. Hide groups of objects, alternate with and without, and
see whether real frame rate follows the draw-call count. If it does, merge the signs, cards and plots first.

## Loading

Three first visits, each with an empty browser profile, headless, 1440 x 900. The site chose tier 1 itself:

| Visit | First text and largest item | City ready | Downloaded |
|---|---|---|---|
| 1 | 1.34 s | 4.86 s | 779 KB |
| 2 | 1.10 s | 3.60 s | 779 KB |
| 3 | 1.19 s | 3.74 s | 779 KB |

Lighthouse 12, local server, run one at a time. "Before" is the `polish/site-pass` build on the same laptop, the same evening:

| Run | Performance | Largest item | Blocking time | Laptop speed index |
|---|---|---|---|---|
| Phone, now | 65 | 3.3 s | 1,730 ms | 615 |
| Phone, now, again | 85 | 3.0 s | 400 ms | 956 |
| Phone, before | 91 | 3.1 s | 200 ms | 1000 |
| Phone, before, again | 67 | 3.5 s | 1,200 ms | 540 |
| Desktop, now | 69 | 0.8 s | 920 ms | 856 |
| Desktop, before | 63 | 0.8 s | 2,070 ms | 646 |

Accessibility, best practices and SEO were 100 and layout shift was 0 in every run.
Performance follows the laptop's speed at that moment, not the branch, so these runs show no regression
but can't prove a gain either. The earlier preview of `polish/site-pass` scored 95 to 97 on phone and 79 to 81 on
desktop. Score the phase 0 preview too, once it exists, before merging.

Bundle (`node scripts/bundle-report.mjs`):

- First load: **145.7 KB** gzipped, 0.7 KB over the 145 KB budget. It was already 145.6 KB before this phase. About 135 KB is Next.js and React.
- Loaded later: 302.8 KB, of which 233.9 KB is the 3D city.

## Screenshots

All ten sections at 390 x 844 and 1440 x 900, tier 1. They stay out of git to keep the repo small. To make them again:
`SHOTS=base SHOTS_DIR=.shots/baseline node scripts/shoot.mjs`

## What happens when 3D fails

`node scripts/check-fallback.mjs`. Before this phase, a browser without WebGL replaced the whole page with
"This page couldn't load". Now all four failures (no WebGL, renderer fails, graphics context lost, context
lost during start-up) end on the still image with all text in place.

Known gap: an error thrown inside a `useFrame` callback is outside React's reach. The city freezes and
the console fills with errors, but the page stays readable and usable. No such error exists today.

## Looks like a template (for phase 1)

Nothing here was changed.

- **Small uppercase monospaced labels:** 26 of them, 10 sitting above headings (`Hero.tsx:18`, `About.tsx:56`, `Experience.tsx:10`, `Pipeline.tsx:92`, `Work.tsx:49,144`, `Contact.tsx:41`, `not-found.tsx:12`).
- **"District 01, 02, 03"** numbering (`Work.tsx:50`).
- **Monospaced type on ordinary text:** 41 lines, such as location and availability (`Contact.tsx:51-54`, `Experience.tsx:21,42`, `CityStatus.tsx:61`).
- **Rounded, bordered cards everywhere:** 16 places (`Work.tsx:35`, `Experience.tsx:9`, `About.tsx:68`, `Pipeline.tsx:147,194`).
- **Pills that look pressable but aren't** (`Work.tsx:26,64`, `Pipeline.tsx:168,183`, `work/[slug]/page.tsx:72`).
- **Blinking "live" dots with nothing live behind them** (`Nav.tsx:32`, `LiveTranscript.tsx:96`, and the "on air" sign).
- **Near-black with one acid-green accent**, a filled and an outlined pill button side by side, and an accent-coloured full stop after the name (`Hero.tsx:26,35,42`).
- **Same hover lift** on 7 different elements, a blurred nav bar, and "scroll to fly in" (`Hero.tsx:55`).
- **Hard to read:** at 1440 the Work heading and its intro sit directly over signs and lights in the city.

## Copy that will go out of date

Fixed: "Opening soon" on the Workshop sign, a dated line in the story, and the footer year.
Left alone, because it's true today or needs Adi:

- "Available to join immediately" and "Open to AI engineering roles".
- PolicyDrift "results pending" (`policydrift.mdx:11,55-56,74`, `LabLive.tsx:451,456`).
- "Fly in · under construction" beside an assistant that already works (`CityPicker.tsx:32`).
- The lab's timeline ends in 2027 and starts "as of 6 Nov 2026" (`LabLive.tsx`), so from January the present is off its end.
- The rentals demo offers "21–24 Oct" (`EstateLive.tsx:360,362`).

# Phase 2A, 25 December 2026

Same laptop, same page size (1258 x 581), tier 1, plugged in. RobloxPlayerBeta was running throughout, before and after.
Branch `upgrade/phase-2a`.

| View | fps before | fps after, 4 runs | Average after | Draw calls before | Draw calls after |
|---|---|---|---|---|---|
| hero | 58.8 | 59.6, 59.4, 60, 60 | 59.8 | 140 | 73 |
| studio | 56.0 | 57.8, 43.5, 59.4, 60 | 55.2 | 138 | 79 to 81 |
| contact | 58.4 | 60, 59.4, 60, 59.8 | 59.8 | 178 | 90 to 91 |

"Before" is one run. 60 is the screen's limit. The studio is the tightest view: one run of four fell to 43.5 while other
programs were busy. The phase 1 build dips the same way: in six studio runs taken in turn with the new one it had a middle
value of 43.7 and a low of 20.9.

Tier 2, measured once before the review fixes: 60, 45 and 60 fps (43.5, 39.3 and 41.1 in phase 0).

## The two open questions

**Why contact measured 178 draw calls, not 176.** Nothing got worse. Blinking lights and pulse rings switch on and off, so
contact wanders between 175 and 180 on an unchanged page.

**The cost outside the scene.** The lead was the number of draw calls. That is a small part of it. With the 60 fps limit off
and the runs interleaved, contact took 10.2 ms a frame, and **5.1 ms with one object hidden: the lab's answer card.** It
redrew its text and sent it to the graphics chip on every frame, on screen or not. The scene bench can't see that, because it
only draws. The other 20 textured objects cost about 1.2 ms together. The card now redraws at most 8 times a second, and only
while it is big enough to read.

## What each effect costs, tier 1

`node scripts/fx-cost.mjs` flips each effect on and off on the same page, 7 rounds, and takes the middle difference.
Differences under about 0.5 ms are noise, which is why some are negative.

| Effect (`?fx=` name) | hero | studio | contact | Kept |
|---|---|---|---|---|
| Smooth windows (`windows`) | -0.26 | -0.33 | -0.23 | yes |
| Window glow (`halo`) | -0.07 | -0.06 | +0.12 | yes |
| Sign, gate and beacon glow (`glow`) | +0.37 | +0.67 | +0.12 | yes |
| Haze between blocks (`fog`) | -0.13 | +0.21 | +0.06 | yes |
| Light cones (`cones`) | -0.17 | -0.12 | +0.08 | yes |
| Waking blocks (`wake`) | -0.15 | +0.11 | -0.02 | yes |
| All of the above | +0.57 | +0.82 | +0.61 | |
| Vignette (`vignette`), separate page loads | +0.24 | +0.49 | +0.56 | yes |
| Smooth edges, 4x MSAA | +1.27 | **+2.95** | +1.29 | **no on tier 1, over 2 ms in the studio.** |
| Sharper picture, 1.25x | +1.7 | not measured | +4.7 | **no, over 2 ms** |

Smooth edges looked fine at first: 3 loads gave +0.52 ms in the studio. Six rounds, alternating builds, gave a middle of
+2.95 ms and up to +9 ms when the laptop was busy, and a middle of 51 fps with it against 59 without. So it was cut.
Hero and contact are from 8 pairs.

The arrival (`arrival`) runs once, for 1.65 s, so it has no cost per frame afterwards. Before it, the city waits 0.25 to 0.7 s
for steady frames, so from the first picture to the finished city takes 1.9 to 2.35 s. The first run of this script gave
glow +0.92 ms in the studio and cones +0.69 ms in contact, so treat each figure as good to about half a millisecond.
The 1.25x cost was measured by growing the page to the same number of pixels.

## Phase 2B: flights and the ride

The ride (`?fx=ride` turns it off, `?fx=flight` the flights) timed over 6.5 s of "Play the trip" at 1258x581, alternating off, on, on, off:

| Tier | Ride off | Ride on | Scene cost along the ride | Draw calls |
|---|---|---|---|---|
| 1, first round | 59.9, 59.3 fps | 59.7, 55.9 fps | 5.6 to 7.2 ms | 29 to 60 |
| 1, finished build | 59.3, 60 fps | 58.8, 58.9 fps | 7.3 to 9 ms | 29 to 59 |
| 2 | 27.9, 55.6 fps | 38.7, 41.1 fps | 10.4 to 11.2 ms | 29 to 59 |

The tier 2 runs vary too much to compare on from off. Views at rest on tier 1: hero 60, studio 59.6, contact 60 fps, with 73, 80 and 90 draw calls.
First load 145.0 KB, unchanged. Loaded later: 311.5 KB (309.7 before).

`node scripts/check-flights.mjs` checks that a click or tap lands where scrolling lands, that it also works during "Play the trip", that input takes over without a jump, and that reduced motion gets neither.

## Phase 2C: the page layer

Tier 1, 1258x581. `node scripts/page-cost.mjs` loads the page with an effect on and off in turn, keeps the effect busy, and compares main-thread time per
frame (middle value). `node scripts/fx-cost.mjs <url> 1 load lamp` times the pointer light on the graphics chip.
Single runs vary by 1 to 2 ms on this laptop, so the small figures are not exact.

| Effect (`?fx=` name) | Cost a frame | Kept |
|---|---|---|
| Pointer light (`lamp`) | +0.15 hero, -0.39 studio, +0.05 contact | yes |
| Cursor (`cursor`) | about 1 to 2 ms while the mouse moves, compared with hiding it on the same page | yes |
| Station board (`board`) | 1.22 ms while flipping non-stop; it really flips for 0.3 s per stage | yes |
| Button light (`star`) | not measurable on the same page; 1.28 ms between page loads | yes |
| Button light, first version with a mask | 2.75 ms | **no, over 2 ms** |
| Light, cursor and button light together | **1.83 ms** (6 pairs; 2.14 before the cursor was trimmed) | under the 2 ms limit, not by much |

The board is not in that total: it is never on screen with the button.

**Frame rate** (`__cityFps(5)`): idle 60. First scroll down the page, four fresh loads each, alternating: 56.8, 59.6, 49.7, 58.2 with the effects, 59.4, 60, 48.1, 50.6
without. One earlier first scroll, in a new browser, averaged 42.9; the pass right after it was 58.6.

First load 145.0 KB, unchanged. Loaded later: 314.5 KB (311.5 before). To make room, the toolbox and About's facts are now sent as plain HTML, without script.

## Phase 3A: commands

`?tier=1`, a local build, one run each: main paint 0.78 s at 390x844 and 0.48 s at 1258x581, no layout shift on load, slowest press 64 ms.
Matching a command takes about 1 ms and a flight 1.8 s.

First load **144.4 KB** (145.0 before): the sound code now loads after the page, which more than pays for the bar's 0.2 KB. Loaded later: 328.4 KB (314.5 before).

`check-flights` failed once in three runs of the same build, then passed 18 of 18 twice. It drives a visible Chrome window, so leave the laptop alone while it runs.

### The Call Exchange

VaaniDesk's own district adds 9 draw calls to the hero (68 to 77), all in the Districts group. Its film is a silent 381 KB loop, fetched only near the district.

## Phase 3B: the tower and the scroll scenes

`node scripts/page-cost.mjs <url> scenes 4`, 16 loads in alternating order: the four scroll scenes cost **0.22 ms a frame** (limit 2 ms), about 58 fps with and without.
A run of 4 loads said 1.95 ms because of one slow first load. Use 4 rounds.

The tower adds 3 meshes: hero 69 to 70 draw calls, Contact 87 to 82 because it now looks from the north.

First load **144.8 KB** of 145. The next thing on the first page has to push something else out. Loaded later: 382.0 KB (330.5 before).

## Phase 4: smooth edges and pacing

**Smooth edges** (SMAA on the finished picture; tier 1 had none before). Milliseconds a frame at 1258x581, the scene alone, then as visitors see it:

| View | Tier 1 | Tier 2, with bloom |
|---|---|---|
| Hero | 5.45 → 6.86 | 5.87 → 10.85 |
| Studio | 6.96 → 7.86 | 6.58 → 10.26 |
| About | 9.42 → 10.47 | 6.86 → 10.86 |
| Contact | 7.36 → 8.88 | 5.32 → 8.35 |

So 0.9 to 1.5 ms on tier 1. The graphics card's own smoothing (MSAA) would have cost 4 to 6.5 ms.

**Pacing** (`node scripts/check-pace.mjs`): 60 frames a second in use, 30 after ten quiet seconds, 60 again on the first touch, none in a hidden tab.
A phone that falls behind gives up sharpness first, then passers-by, and starts at that level next time. A browser capped at 30 gets its sharpness back.

**Films:** NexState's demo went from 3.2 to 1.9 MB and VaaniDesk's from 4.2 to 2.9 MB. No demo is fetched before someone presses play.

## Bundle

First load **145.0 KB** of 145, 47 bytes under the limit: anything new on the first page has to push something else out.
Loaded later: 390.5 KB, of which 236.5 KB is the 3D city and 44.5 KB is GSAP.

## Safety net

With the processor slowed 12 times, tier 2 dropped its resolution to the lowest step, then gave up bloom. Back at full speed it stayed
off and ran at 60 fps.
