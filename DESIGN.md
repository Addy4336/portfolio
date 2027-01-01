# Design

A night-time toy city of agents. **The city is the one bold thing. The page around it stays quiet.**

If a choice isn't covered here, pick the plainer option.

## Colour

| Token | Value | Means |
|---|---|---|
| `void` | `#07080C` | Night. The page background and anything text sits on. |
| `paper` | `#EDEAE2` | Text, and lit windows: people at home. |
| `paper-dim` | `#A8A69F` | Supporting text. Never for something a visitor must notice. |
| `signal` | `#C8F53A` | **The live signal, only.** The main action on a screen, the active step, the packet, focus rings, anything running right now. |
| `violet` | `#7A5CFF` | Agents and their buildings. In the city, rarely on the page. |
| `line` | paper at 12% | Hairlines between things. |

One lime action per screen. If lime is only decoration, use paper.
Body text over the city needs WCAG AA contrast (4.5:1) against the brightest thing that can pass behind it.

## Type

- **Unbounded** for the name, section headings and project titles. Nothing else.
- **Geist** for everything people read, including dates, places and the stack.
- **Geist Mono** only for logs, timers and code: the transcript's clock, the example request, code blocks.
- Sentence case. Small spaced-out capitals belong on signs inside the city, not above headings.
- Body text is 16px or larger, 15px at the least inside cards. Lines stay under about 65 characters.

## Shape and space

- Content is at most `max-w-7xl` wide, with 16px sides on phones and 32px above.
- Pills are for things you press. The stack is a plain, comma-separated line.
- Cards only where text sits over the moving city and needs a floor. Never a card inside a card.
- Pressable things are at least 44px tall on touch screens, and a pill shrinks by 3% while it is pressed.
- On phones, the subject of a section stays visible in the top 45% of the screen.

## Motion

- Motion shows cause, place or state. If it shows none of these, leave it out.
- Interface motion is under 300 ms and moves only `transform` and `opacity`.
- One planned moment per section. Sections don't all fade up the same way.
- A dot pulses only while something is really running.
- Scrolling always wins: it interrupts any camera move.
- `prefers-reduced-motion` turns all of it off, and nothing is lost.

## Words

- Every fact comes from `content/`.
- Specific beats grand: real numbers, real bugs, real names. If a sentence would fit anyone's portfolio, cut it.
- Say what's unfinished.

## Banned

- Labels in small spaced capitals above headings
- Numbers on things with no order (the four Transit steps do have one)
- Monospace for everyday text
- Pills that can't be pressed
- Pulsing dots with nothing live behind them
- A single word or full stop coloured for effect
- Gradient text, glass panels, glow used as decoration
- Three identical cards in a row
- A second full-screen graphics canvas, and downloaded 3D models

## Kept on purpose

- **Lime on near-black.** A common AI-made palette, and also this site's identity. It earns its place by meaning only one thing.
- **The blurred header.** Text scrolls under it, and it costs nothing measurable (see `docs/baseline.md`).
- **Capitals on signs in the 3D city.** Real signs look like that.
