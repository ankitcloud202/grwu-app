# GRWU brand guide

**Name:** GRWU, short for "Get Ready With Us". Say it as one word: **"grew"**.
**Tagline:** Rehearse the room before you walk into it.

## Files

| File | What it is |
|---|---|
| `tokens.css` | Colors, fonts, type scale, radius. The only place brand values are defined. |
| `hero.html` | The first hero design, kept for reference. Open it through a local server so `tokens.css` loads. |
| `BRAND.md` | This guide. |
| `mascot/grwu-parrot.png` | Master image of the parrot mark (1024 × 1024). |

## Colors

| Token | Hex | Role |
|---|---|---|
| `--grwu-sky` | `#0090C6` | **Sky Blue.** Primary brand color: links, focus rings, charts, "ready" states. |
| `--grwu-white` | `#FCFFFF` | **White.** Text on dark and on imagery, light surfaces, primary button on dark. |
| `--grwu-pink` | `#D83995` | **Hot Pink.** Accent only: live and recording dots, the one word you want noticed, "needs work" states. |
| `--grwu-ink` | `#070B24` | Deep navy. Dark backgrounds, body text on light. |
| `--grwu-mist` | `#E7F2F8` | Pale sky. Light section backgrounds. |
| `--grwu-slate` | `#5A6585` | Secondary text on light. |

**Proportion:** about 60% ink or white, 30% Sky Blue, 10% Hot Pink. Hot Pink gets stronger the less you use it.

**Contrast rules:**
- Body text: White on Ink, or Ink on White/Mist only.
- Sky Blue on White is about 3.6:1 and Hot Pink with White about 4.2:1. Use them for large text (24px+), icons and fills, not for body text.
- White text on the gradient needs the dark scrim behind it, as in `hero.html`.

## Typography

| Role | Font | Weights | Use |
|---|---|---|---|
| Display and UI | **Geist** | 300 headlines, 400 body, 500 labels and buttons, 600 wordmark | Everything readable |
| Landing display | **Newsreader** | 300, 400 for small titles | Headlines and large figures on the landing page only |
| Data | **Geist Mono** | 400, 500 | Times, durations, readiness scores, eyebrow labels |

**Why Geist:** a clean, neutral grotesk. It looks like a modern business product at light weights (the hero headline is Geist 300) and stays very readable in small UI text. Geist Mono marks anything measured, so scores and times look exact.

Both fonts are free on Google Fonts:

```html
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@300..700&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">
```

**Type scale** (1.25 ratio, 16px base): 12 · 14 · 16 · 20 · 31 · 49. Hero headline: 44–84px, weight 300, letter-spacing −0.035em, line-height 0.98.

**Headline pattern:** light weight with **one word in 500** for emphasis, for example "Rehearse the room **before** you walk into it."

## Visual language

- **Signature background:** a blurred figure in motion, in Sky Blue, Hot Pink and White over navy, with a fine vertical "ribbed glass" texture. It suggests a person speaking or presenting.
- **Glass surfaces:** nav pill, cards and secondary buttons use white at 14–22% opacity, a 1px white border at 28%, and an 18px backdrop blur.
- **Shapes:** pills for buttons and nav, 18px radius for cards, 10px for inner panels.
- **Mark:** the GRWU parrot. Parrots talk, and GRWU is about speaking out loud. Only its face shows: a round white head with a small crest, closed calm eyes, soft pink cheeks and a Hot Pink beak, on a Sky Blue rounded tile. Master image: `mascot/grwu-parrot.png` (made with the ip-as-logo skill; it has the first pink and brown colours, the site uses brand colours). The site uses a vector copy (`src/components/brand/Logo.tsx`) whose beak talks and body hops; motion stops under reduced motion. Its colours are the `--grwu-parrot-*` tokens. On the public pages (landing, terms, privacy) the parrot sits in a round tile beside the name in Newsreader (`src/components/landing/LandingBrand.tsx`); inside the app it keeps the square tile and Geist.

## Voice

- Talk like a calm coach, never a judge: "Ready 64" plus a fix, not "You failed".
- Name real moments: "board review", "renewal call", "the CFO's question".
- Short sentences. One idea each.
