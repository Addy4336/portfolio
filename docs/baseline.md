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
