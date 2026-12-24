# Makhana Co. design system

Short reference for the static build and for the WordPress theme that follows it. Every page uses these tokens; nothing invents its own sizes.

## Logo

| Asset | File | Use |
|---|---|---|
| Mark alone | `assets/img/logo-mark.svg` | Favicon, cart icon, small UI, 24px and up |
| Lockup, dark | `assets/img/logo-lockup.svg` | Light backgrounds, header at large size |
| Lockup, white | `assets/img/logo-lockup-white.svg` | Footer and any dark surface |
| Favicon | `assets/img/favicon.svg`, `assets/img/favicon.ico` | Browser tab, bookmarks |

The mark is four makhana puffs in a cluster, one larger, one small and pale, in a single colour (`currentColor`), so it takes the colour of whatever it sits in: forest green on the page, cream on the dark footer. In the header it is drawn inline at 30px beside the wordmark; the wordmark is Poppins 600, letter-spacing 0.14em, uppercase. The lockup is the same mark with the wordmark beside it at 56px offset.

Clear space: at least the height of the small puff on every side. Never place the mark on a busy photograph without the cream circle behind it.

## Type

Two families plus one editorial accent.

- Headings and UI: **Poppins** 500/600/700.
- Body: **DM Sans** 400/500/700.
- Editorial (article pull quotes, the italic second line of a hero): **Cormorant Garamond** italic.

| Token | Size | Line height | Use |
|---|---|---|---|
| `--fs-display` | `clamp(2.6rem, 6.2vw, 4.6rem)` | 1.05 | Hero headline |
| `--fs-h1` | `clamp(2.1rem, 4.4vw, 3.2rem)` | 1.05 | Page title, product title |
| `--fs-h2` | `clamp(1.7rem, 3vw, 2.4rem)` | 1.18 | Section titles |
| `--fs-h3` | `1.18rem` | 1.25 | Card titles |
| `--fs-h4` | `1rem` | 1.3 | Small headings, labels |
| `--fs-body` | `1.02rem` | 1.65 | Paragraphs |
| `--fs-small` | `0.9rem` | 1.6 | Secondary text, table cells |
| `--fs-caption` | `0.78rem` | 1.45 | Labels, badges, meta |

Breakpoints: 980px (two columns collapse to one), 620px (mobile refinements). Nothing else.

## Spacing

`--sp-1` 4 · `--sp-2` 8 · `--sp-3` 12 · `--sp-4` 16 · `--sp-5` 24 · `--sp-6` 32 · `--sp-7` 48 · `--sp-8` 64.

Three rhythm tokens sit on top of the scale:

| Token | Value | Use |
|---|---|---|
| `--sec-y` | `clamp(28px, 3.4vw, 48px)` | Every `.sec` section, top and bottom |
| `--sec-y-tight` | `clamp(18px, 2.6vw, 32px)` | The lead section under a page header or breadcrumb |
| `--card-pad` | `clamp(16px, 2.2vw, 24px)` | Panels such as the specification and nutrition cards |

Rules: two adjacent sections sit 56–96px apart, one `--sec-y` each side. A section heading carries `--sp-4` above and below, so eyebrow, title and intro paragraph are evenly spaced. On the product page, blocks stack on `--sp-2`/`--sp-3` (label to value, heat, notes), `--sp-4` (title, price, buttons) and `--sp-5` (paragraph, facts list, tables). Table cells use `--sp-3`, and the last row of a table drops its rule so the panel closes cleanly. Grid gaps are 16–18px; panel gaps are `--sp-4`–`--sp-6`.

## Colour

| Token | Value | Use |
|---|---|---|
| `--page` | `#FBF4E8` | Page background |
| `--surface` | `#FFFCF6` | Cards, panels |
| `--ink` | `#17130F` | Text |
| `--ink-2` | `#5D5348` | Body text |
| `--ink-3` | `#8A7F72` | Meta, captions |
| `--green` | `#174C38` | Primary action, footer |
| `--green-deep` | `#0F3527` | Footer background |
| `--gold` | `#D6A64F` | Accents, bullets, stars |
| `--chilli` | `#D96B35` | Heat, "awaiting data" |
| `--yellow` | `#F7D64A` | Primary button |

Colour discipline: green and yellow carry actions, gold carries small accents, chilli appears only for heat and missing data. Nothing else is coloured.

## Buttons

- `.btn` — the base: 44px minimum height, 999px radius, 1px border, DM Sans 600, 0.92rem.
- `.btn--yellow` — primary action on cream.
- `.btn--sm` — 34px, for card footers.
- `.btn--line` — outline on dark surfaces.

Hover: darken the fill, no movement. Focus: 2px offset ring in `--green`.

## Forms

- Field height 44px, 10px radius, 1px `--line` border, white background.
- Labels: `--fs-caption`, uppercase, 0.1em tracking, `--ink-3`.
- Errors: `.err` under the field, chilli red, one line, plain language.
- Selects carry a custom caret; country and dial-code selects share one list (179 countries).

## Cards

- `.biz-card` — surface background, 1px border, 20px radius, 26px padding, kicker line, title, body, bullet list, hover lift of 3px with `--shadow-card`.
- `.rcard` — product card: tinted pouch, tag, title, note, heat, price and add button.
- `.j-card` — journal card: image, meta line, title, excerpt, arrow link.
- `.rev-shot` / `.rev-card` — review cards, same border and radius, image at the top.

## Badges and tags

- `.rcard-tag` — product tag (Best seller, New).
- `.sample-flag`, `.rev-sample` — sample-content labels, chilli tint, uppercase.
- `.awaiting` — missing data, chilli tint, uppercase, used wherever a real value has not been supplied.
- `.doc-state--pending` / `--ready` — certification state on the quality page.

## Data honesty

Any field without a supplied value renders as `Awaiting data` (`.awaiting`), never as a plausible number. This applies to nutrition, ingredients, allergens, shelf life, pack dimensions, case configuration and the FSSAI licence number on every product page, and to every certification on the quality page.
