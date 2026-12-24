---
name: portfolio-design
description: Design rules for this portfolio (Aditya Mishra's Agent City). Use it for any change a visitor can see on this site, including layout, copy, type, colour, spacing, motion, the /quick/ page, project cards, case studies, camera shots and signs in the 3D city, even when the request doesn't mention design. Also use it to review screenshots of the site.
---

# Portfolio design

Read `DESIGN.md` in the repo root first. It holds the colours, type, spacing, motion and banned list, and it wins over any general design advice. This file covers how to work with it.

## Before you change anything

1. Say in one sentence what a visitor should notice on this screen. If the city is the answer, the page around it gets quieter, not louder.
2. Look at the current screen at 390x844 and 1440x900. Most faults here come from text sitting over a moving city, and code alone won't show them.
3. Take facts from `content/`. If a fact isn't there, ask; don't write one.

## While you work

- Prefer removing something to adding something.
- Text over the city needs a calm floor: move the camera's `frame` first, then use a soft dark gradient, and a card only if both fail.
- On phones, keep the section's subject visible in the top 45% of the screen.
- Lime means "live" or "the main action". If you're using it to make something look nicer, use paper instead.
- For motion, say what it shows: cause, place or state. If you can't, leave it out.
- Everything new that moves needs a reduced-motion version that loses no content.

## Before you call it done

1. Take screenshots at 360x740, 390x844, 1258x581 and 1440x900, and look at them.
2. Blur each one. If it could be someone else's site, say what gives it away and fix that.
3. Take one thing away from each screen you changed.
4. Run `node scripts/check-contrast.mjs`, `node scripts/check-phones.mjs`, and the scanner in check-only mode: `node .claude/skills/avoid-ai-design/scripts/detect.mjs src`. Don't use its `--hook` mode.
5. If anything moves, use the `review-animations` skill, then check once with reduced motion on.
6. Add the result to `docs/design-log.md`: what changed, why, and what was kept on purpose.

## When Adi corrects a design

Show Adi the exact wording of the new rule. Once Adi agrees, add it to `DESIGN.md`, not here, so there's only one place to look.

## Credits

Some ideas here are adapted from `frontend-design` (Anthropic), `avoid-ai-design` (MIT, © 2026 ungspirit) and Emil Kowalski's motion skills. Their licences are in their own folders under `.claude/skills/`.
