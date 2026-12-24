# Design log

One entry per phase: what changed, why, and what was kept on purpose. The rules are in [DESIGN.md](../DESIGN.md).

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
