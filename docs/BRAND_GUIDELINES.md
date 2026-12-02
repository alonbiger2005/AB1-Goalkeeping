# Brand guidelines

## The approved logo

The approved AB1 Goalkeeping logo shows Alon's extended diving save, with the bold **AB1** lettering and the **GOALKEEPING** bar. It is the only brand mark. **Do not redraw, recolor or rearrange the illustration.**

- Original (unchanged): `brand/source/ab1-logo-approved-original.webp` (1313×1198) and `public/brand/ab1-logo-original.png`
- All derived files are generated reproducibly by `scripts/prepare-logo.py`, using only background removal, cropping/arranging, and plain outlines or plates. No pixels of the artwork are redrawn.
- The jersey's sportswear detailing is part of the approved illustration. Never imply any sponsorship or endorsement by Adidas or any other brand.

| File (`public/brand/`) | Use |
| --- | --- |
| `ab1-logo-transparent.png/.webp` | Full logo on **light** backgrounds (white/off-white) |
| `ab1-logo-dark-bg.png/.webp` | Full logo on **dark** backgrounds: the approved artwork on a white die-cut "sticker" outline so the black inks stay legible |
| `ab1-horizontal.png/.webp` | Horizontal lockup (AB1 + GOALKEEPING bar) on light backgrounds |
| `ab1-horizontal-reversed.png/.webp` | Horizontal lockup on dark backgrounds (site navigation, emails) |
| `ab1-wordmark(-reversed).png/.webp` | Stacked wordmark without the illustration |
| `ab1-icon(-reversed).png/.webp` | Compact "AB1" mark |
| `ab1-app-icon-192/512.png`, `src/app/icon.png`, `apple-icon.png`, `favicon.ico` | App and browser icons (reversed AB1 on black) |
| `ab1-social-square-light/dark.png` | 1080×1080 social profile images |
| `public/og-image.png` | 1200×630 link-preview image |

**Reversed treatment:** on dark backgrounds the neutral black and white inks of the *lettering only* are swapped (black → white). The fluorescent yellow "1" and swooshes stay unchanged, which is standard knockout practice. The illustration is never inverted.

**Vector:** an automatic SVG trace was tested and rejected (wavy edges, 441 KB). For print and apparel, commission a professional vectorization or use the designer's original file.

**Clear space and minimum size:** keep clear space of at least the height of the "1" around the logo. Minimum widths: full logo 120 px (print 30 mm); horizontal lockup 140 px; AB1 icon 24 px.

## Save → logo animation

The logo was drawn from a real penalty save by Alon. The hero film shows that origin. It opens on the real clip, with Alon set in his stance, in real time. The dive plays in slow motion and freezes with a short volt flash on the frame where his glove meets the ball. The camera pushes in close on the glove and ball, and the logo figure locks onto Alon's body: ball on ball, glove on glove, boots on boots. Then the camera pulls back from the save into the logo. The footage dissolves, the swooshes and the AB1 GOALKEEPING wordmark appear, and the film ends on the exact dark-background logo (about 5 seconds).

- The logo artwork is never redrawn. `scripts/render-save-to-logo.py` splits it into its existing layers (figure, swooshes, wordmark) and only moves, scales and fades them.
- On the website the static logo is always in the page (for fast loading, search engines and visitors without JavaScript). The film plays once over it, muted, starting only when the logo is on screen. That matters on phones, where the logo sits below the headline. It then fades onto the identical logo, and a "Replay the save" button follows. If the browser blocks autoplay (for example iPhone Low Power Mode), or the visitor has reduced motion turned on, nothing plays by itself and a "Watch the save" button is shown instead.
- Files:
  - `public/media/animation/save-to-logo-hero.mp4` (1080×1018, about 5 s) and its poster.
  - `brand/animation/save-to-logo-square.mp4` (1080×1080) for Instagram and other social posts.
- The source clip (Alon's iPhone recording) is not stored in the repository. Keep the original to re-render.

## Color

| Token | Hex | Use |
| --- | --- | --- |
| `ink` | `#0B0D0F` | Primary black: page backgrounds, text on volt |
| `coal` | `#191C20` | Secondary charcoal: cards, panels |
| `line` | `#2C3137` | Borders and dividers |
| **`volt`** | **`#C4F200`** | Goalkeeper fluorescent yellow, **sampled from the logo** (dominant pixels #C4F000–#C4F400). It replaces the proposed `#C8FF00` so the site matches the jersey |
| `white` | `#FFFFFF` | Text on dark |
| `paper` | `#F5F7F7` | Off-white sections and logo plates |
| `mute` | `#A5ADB5` | Secondary text |

Contrast: white on ink is 19.5:1, volt on ink and ink on volt are 14.9:1, and mute on coal is 7.5:1, all above WCAG AA. Never put volt text on white (1.3:1).

## Typography

- **Display:** *Barlow Condensed* ExtraBold Italic, uppercase, tight leading (`.display`). It echoes the italic GOALKEEPING lettering.
- **Eyebrows / labels:** Barlow Condensed Bold, uppercase, wide tracking, in volt (`.eyebrow`).
- **Body:** *Inter*, regular/medium, 16–20 px, line-height 1.6–1.75.

Both are loaded through `next/font` (self-hosted at build time, no layout shift).

## Components and patterns

- **Buttons:** volt primary (slanted parallelogram) for the main action, such as BOOK A SESSION; white outline secondary.
- **Diagonal stripe texture** (`.stripe`) and soft volt glows on dark hero sections.
- **Cards:** coal background, 1px line border, 14 px radius. The featured card gets a volt border.
- **Verified badge:** small volt pill linking to the official source. Use it only for verified facts.
- **Motion:** restrained. Elements fade or slide 28 px on scroll (CSS scroll-driven), with a hero entrance and timeline panel transitions. All of it respects `prefers-reduced-motion`.

## Voice

Confident, direct, athletic; never exaggerated. State facts precisely ("2024 TSSAA Class AAA state runner-up", not "state champion contender"). Describe NISA Nation as a national amateur league and use "semi-pro" only as Alon's self-description, never "professional". Never invent quotes, testimonials, statistics or credentials.
