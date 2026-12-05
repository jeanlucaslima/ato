# Creating a theme

How to build an ATO theme, from a palette to a whole world, with Missing Link as the worked example. Before shipping, also hold the theme to [the checklist](theme-checklist.md): this guide covers how to build one, the checklist covers what to check before it ships.

A theme is CSS scoped to `[data-theme='<id>']`, plus one entry in two TypeScript tables. Nothing else in the app knows about it. The popup, the settings page, the picker's preview cards and the gallery all wear a theme by putting `data-theme` on an element, so every rule must work on any element that carries the attribute, not only on `:root`.

## Contents

1. [Three sizes of theme](#three-sizes-of-theme)
1. [The short path: a palette-only theme](#the-short-path-a-palette-only-theme)
1. [Words used here](#words-used-here)
2. [Start in the gallery](#1-start-in-the-gallery)
3. [The palette](#2-the-palette)
4. [Light, dark, or both](#3-light-dark-or-both)
5. [Register it](#4-register-it)
6. [Its picker card](#5-its-picker-card)
7. [Shape, frames and type](#6-shape-frames-and-type)
8. [Sprites and the theme's own tokens](#7-sprites-and-the-themes-own-tokens)
9. [Where to hook in](#8-where-to-hook-in)
10. [The cursor and every state](#9-the-cursor-and-every-state)
11. [Items that do a job](#10-items-that-do-a-job)
12. [Motion](#11-motion)
13. [Screen transitions: the door](#12-screen-transitions-the-door)
14. [The settings page](#13-the-settings-page)
15. [An intro](#14-an-intro)
16. [A pixel logo](#15-a-pixel-logo)
17. [Rules every theme keeps](#16-rules-every-theme-keeps)
18. [Check it, ship it](#17-check-it-ship-it)
19. [Missing Link, section by section](#missing-link-section-by-section)
20. [Lessons from Missing Link](#lessons-from-missing-link)

## Three sizes of theme

| Size | What it is | Where it lives | Examples |
| --- | --- | --- | --- |
| Palette | The 24 colour tokens, nothing else | a block in `src/ui/themes.css` (Graphite and Paper in `tokens.css`) | Nebula, Ember, Lagoon, Sakura, Dune, Onyx |
| Palette and effects | Tokens plus a few rules: shadows, borders, a glow | its own `src/ui/theme-<id>.css` | Daylight, Riso, Poster, Cyber |
| A world | Its own shapes, type, sprites, motion, transitions, title screen, logo | its own file, often several hundred lines | Missing Link (about 630 lines) |

Start small. A palette is a complete theme. Steps 1–5 and 17 apply to every theme; steps 6–15 are for themes with effects or a world, and each is optional.

## The short path: a palette-only theme

1. Copy a palette block whole (Ember's, in `src/ui/themes.css`) into `src/dev/proto-themes.css`, rename it `[data-theme='<id>']`, add `<id>` to `PROTOS` in `src/dev/screens.ts`, and change the colours while watching the gallery (step 1).
2. Set every one of the 24 tokens and `color-scheme`, and measure contrast (step 2).
3. Move the block into `src/ui/themes.css`, remove it from `proto-themes.css` and `PROTOS`, and register it: `THEMES`, `THEME_INFO`, the tests, and every doc that names or counts themes (step 4).
4. Check it against [the checklist](theme-checklist.md) and in the real extension (step 17).

## Words used here

| Word | Means |
| --- | --- |
| Token | A colour or value the whole app reads, such as `--canvas` (step 2) |
| Look, variant | A day-and-night theme's day or night version; `data-variant` on the element forces one (step 3) |
| Cursor | The row the keyboard is on (`.is-cursor`), not the mouse pointer |
| Strip | The duplicates bar (`.strip`) |
| Fixture | One popup state in the gallery (`src/dev/fixtures.ts`) |
| Door | A screen transition run with the View Transitions API (step 12) |
| Relic | Missing Link's name for the logo drawn in pixels (step 15) |
| `--s-*` | Missing Link's sprites, one SVG each |
| `--q-*` | Missing Link's world tokens, switched per look (from its prototype name, Quest) |
| `--ml-*` | Missing Link's other values: its font, gold, dialog colour, door frames |
| `lajo` | Missing Link's tiled fill of small squares, behind the cursor and the duplicates bar |

## 1. Start in the gallery

`npm run dev` opens `/dev/screens.html`: every fixture is a live popup, with the settings page beside them.

- Write the prototype in `src/dev/proto-themes.css`, scoped to `[data-theme='<id>']`. Nothing there ships.
- Add a tab for it to `PROTOS` in `src/dev/screens.ts`; `?proto=<id>` wears it over every screen.
- Leave settings alone until the theme is chosen for release. Holo, Blueprint and Glacier wait in the gallery this way; Riso, Poster and Missing Link started there.
- If the theme styles a state the gallery has no fixture for, add one to `src/dev/fixtures.ts` first (rules require a fixture for every popup state anyway). Missing Link needed "Review · all cleared" before its open chest could be checked.

Where the CSS ends up: a palette-only theme moves to a block in `src/ui/themes.css`; anything more moves to its own `src/ui/theme-<id>.css`. Either way, delete the prototype block and its `PROTOS` entry when it moves (step 4).

## 2. The palette

Every theme sets all of these, in this order (the order in `tokens.css`), and `color-scheme` (`light` or `dark`), so native controls and scrollbars match:

| Token | Used for |
| --- | --- |
| `--canvas` | The page and popup background |
| `--surface` | Boxes on the canvas: search, groups, cards, buttons |
| `--raised` | A step above surface: hovers, the chosen segment, switches |
| `--line`, `--line-soft` | Borders and dividers, strong and faint |
| `--ink`, `--ink-2`, `--ink-3` | Text: primary, secondary, tertiary (meta, hints) |
| `--key` | Key caps (`kbd`) |
| `--focus`, `--focus-fill` | The cursor and keyboard focus: its line and its fill |
| `--match` | Search matches highlighted in titles |
| `--select-fill` | Rows in a selection |
| `--amber`, `--amber-fill`, `--amber-line` | The duplicates bar and other warnings |
| `--danger`, `--danger-ink`, `--danger-line`, `--danger-fill` | Closing: the red button, its text, its outline, a tinted row |
| `--ok`, `--ok-fill`, `--ok-line` | Clear and kept: "no duplicates", switches on, Saved |
| `--shadow` | Lifted things: menus, the toast, a hovered card |

`--sans`, `--mono` and `--r` (the corner radius) can be overridden too.

Measure contrast on the real background, translucent fills composited (Chrome DevTools shows the ratio in the colour picker of any `color` value): 4.5:1 for small text, 3:1 for large, and again on highlighted rows and hovers. `--ink-3` is the one most often too faint.

A palette-only theme is one block in `themes.css`:

```css
/* Ember — campfire, low and warm */
[data-theme='ember'] {
  color-scheme: dark;
  --canvas: #1c1613;
  --surface: #261e1a;
  /* … every token … */
  --shadow: 0 8px 24px rgb(10 4 0 / 0.5);
}
```

## 3. Light, dark, or both

A theme is light or dark through `color-scheme` and its palette. A theme with a day and a night look of its own (Missing Link: fields by day, dungeons by night) follows the OS and can be kept on either look. That takes three blocks, and every variant-dependent rule needs all three:

```css
/* Day: the default */
[data-theme='missing-link'] { color-scheme: light; --canvas: #f6f0dc; /* … */ }
/* Night, forced: the gallery's night tab, the picker card, "Always night" */
[data-theme='missing-link'][data-variant='night'] { color-scheme: dark; --canvas: #1b1a20; /* … */ }
/* Night, from the OS, unless the day look is forced */
@media (prefers-color-scheme: dark) {
  [data-theme='missing-link']:not([data-variant='day']) { color-scheme: dark; --canvas: #1b1a20; /* … */ }
}
```

To keep the night look in one place, put everything that changes between the looks into the theme's own tokens (`--q-band`, `--q-pointer`, `--page-bg`, …; see step 7). Then most rules read a token and need writing only once.

Turn it on with `dayNight: true` in `THEME_INFO` (step 4). From then on:

- `applyTheme` (`src/ui/theme.ts`) sets `data-variant="day" | "night"` from the `themeLook` setting, or removes it for "System".
- The chosen theme's card in the picker grows to offer **System · Day · Night** (`.theme-looks`, `src/ui/settings-page.ts`).
- Its preview card shows both looks, split diagonally.
- Add `<id>-day` and `<id>-night` to `PROTOS` and `VARIANT_OF` in `src/dev/screens.ts` for gallery tabs that force each look. They sit under "Prototypes" in the gallery even once the theme ships; that is where forced looks live.

Three things that catch people:

- **The night palette is written twice**, all 24 tokens in both night blocks (forced and from the OS). CSS can't share one block between a selector and a media query; only the theme's own tokens (step 7) save repetition in the rules after.
- **Every block sets every token.** A picker card (`.mini`) can sit in a page in the other look, and a token the block forgets is inherited from the page around it.
- **The look setting is shared.** `themeLook` (`auto`, `day`, `night` in `src/core/settings.ts`) is one setting for every day-and-night theme, shown as System · Day · Night in the chosen card.

## 4. Register it

1. Move the CSS out of `src/dev/proto-themes.css`: a palette-only theme to a block in `src/ui/themes.css`; anything more to `src/ui/theme-<id>.css`, `@import`ed at the top of `src/ui/themes.css`. Delete the prototype block and its `PROTOS` entry in `src/dev/screens.ts`.
2. Add the id to `THEMES` in `src/core/settings.ts`. That makes it a valid setting and adds it to the picker.
3. Add an entry to `THEME_INFO` in `src/ui/theme.ts`:

```ts
'missing-link': { name: 'Missing Link', tagline: 'Fields by day, dungeons by night', isNew: true, dayNight: true },
```

- `name` and `tagline` are what the picker shows. Keep the tagline to a few words, about the feeling, not the colours.
- `isNew` lists it first in the picker with a New badge. Remove it the release after.
- `dayNight`: see step 3.

4. Update the tests. They check more than a count:
   - `src/ui/settings-page.test.ts` ("offers every theme…") expects the number of cards (System plus every theme), the first card to be the one with `isNew`, and exactly one New badge.
   - `src/ui/theme.test.ts` ("lists what is new first…") expects the `isNew` theme first in `pickerOrder`.

   So a new theme marked `isNew` breaks them unless the last new theme's flag is removed in the same change, and those assertions move to the new one.
5. Update every place that names or counts themes:
   - `README.md`: the "… themes" heading, the prose that lists them, and `docs/screenshots/themes.png` with its alt text.
   - `docs/STORE_LISTING.md`: the description's theme list and count, the short "what you get" line, the store image of the picker and its caption.
   - `docs/architecture.md`: the settings table's `theme` row.
   - The release notes for the version that ships it.

## 5. Its picker card

Each card is a tiny popup (`.mini`) wearing the theme: a search field, the duplicates strip with its dot, three rows, one under the cursor. Tokens alone colour it. Give it the theme's signature at that size, scoped to `.mini[data-theme='<id>']`:

```css
.mini[data-theme='missing-link'] { padding-top: 12px; background: var(--s-grass) 0 0 / 8px 8px repeat-x, var(--canvas); }
.mini[data-theme='missing-link'][data-variant='night'] { background: var(--s-stone) 0 0 / 8px 8px repeat-x, var(--canvas); }
.mini[data-theme='missing-link'] .mini-dot { width: 6px; height: 5px; background: var(--s-chest) 0 0 / 6px 5px; }
```

The card in the picker is the first thing people see of a theme. Check it beside the others, chosen and not.

## 6. Shape, frames and type

**Corners.** A hard-edged theme is square everywhere, pseudo-elements included: list `*::before` and `*::after` beside `*`. (Don't wrap them in `:where()`: pseudo-elements aren't allowed there, and the rule drops them.)

```css
[data-theme='missing-link'] *, [data-theme='missing-link'] *::before, [data-theme='missing-link'] *::after { border-radius: 0 !important; }
```

**Frames.** Missing Link draws its frames with `box-shadow` rather than `border`: four offset shadows make a 2px frame with the corner pixel missing, the notched look of a pixel box, and they take no layout space.

```css
--q-notch: 0 -2px 0 0 var(--q-frame), 0 2px 0 0 var(--q-frame), -2px 0 0 0 var(--q-frame), 2px 0 0 0 var(--q-frame);
```

The app marks state with `outline` (the cursor on the duplicates bar, focus), which themes leave alone. A theme that sets `box-shadow` on a stateful element must draw the state itself (step 9).

**Type.** A theme can bring a face, bundled, never loaded from the network: add the `@fontsource` package and `@import` it at the top of the theme file (`@import '@fontsource/vt323/latin-400.css';`). OFL fonts only. Use it for labels and headings, where it carries the mood, and keep tab titles in the app's face so they stay easy to read: Missing Link sets VT323 on the brand, the view bar, headings, counts and keys, never on titles or URLs. A pixel face is small for its size, so labels go up a step (VT323 at 17px sits beside Manrope at 12.5px).

## 7. Sprites and the theme's own tokens

**Sprites** are inline SVG in custom properties, each defined once on the theme and drawn with `background`:

```css
[data-theme='missing-link'] {
  --s-heart: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 7 7' shape-rendering='crispEdges'><path fill='%23e0413a' d='M1 0h2v1h-2z…'/></svg>");
}
[data-theme='missing-link'] .meta .cur::before { content: ''; width: 10px; height: 10px; background: var(--s-heart) 0 0 / 10px 10px; }
```

- `shape-rendering='crispEdges'` and one `M x y h1 v1 h-1 z` rectangle per pixel (or per run), one `<path>` per colour. Write `#` as `%23`.
- Draw them from a grid of characters with a few lines of script rather than by hand; it is how the heart's beat frames were made, and redrawing one is then a matter of editing the grid.
- Show them at whole multiples of their grid (a 7×7 heart at 14px), or the pixels come out uneven.
- Animation frames go side by side in one sheet (the chest: closed, opening, open; the heart: normal, beating), and `background-position` steps between them.
- Everything is original. The genre's vocabulary is fine (pixels, chests, hearts, keys, doors, text boxes); nothing from a real game: no characters, names, logos or catchphrases.

**The theme's own tokens.** Name the parts of the world once and switch them per look, so rules don't repeat. Missing Link's `--q-*` tokens are the header's scenery (`--q-band`), the footer strip (`--q-foot`), the cursor's tile fill and pointer (`--q-lajo`, `--q-pointer`), the frame colour (`--q-frame`), the torches (`--q-torch`, `none` by day), and the page backdrop (`--page-bg`): one value by day, another in the night blocks.

## 8. Where to hook in

The structure is the same in every theme; themes only restyle it. These are the classes worth knowing (all of them are in `src/ui/popup.css` and `src/ui/settings.css`).

**Popup**

| Area | Classes |
| --- | --- |
| Header | `.brand`, `.brand-logo`, `.brand-name`, `.brand-tag`, `.settings-btn` (and `.brand::before/::after`, free for scenery) |
| Search | `.search`, `.search-tips`, `.chip`, `.field-chip` |
| Duplicates bar | `.strip`, `.strip--clean`, `.strip--idle`, `.dot`, `.strip.is-cursor` |
| Now playing | `.playing`, `.play-row`, `.play-go`, `.play-mute`, `.eq` |
| View bar | `.seg`, `.seg-thumb`, `.seg button[data-view]` |
| Lists | `.list`, `.row`, `.site`, `.site-row`, `.win`, `.win-row`, `.win-map`, `.tab-group`; `.is-cursor`, `.is-asleep`, `.is-muted` |
| Review | `.head--review`, `.set`, `.set-row`, `.copy`, `.verdict--*`, `.policy`, `.done`, `.done-mark` |
| Buttons and keys | `.btn`, `.btn--danger`, `.btn--solid-danger`, `.btn--ghost`, `.icon-btn`, `.k`, `.k--box` |
| Footer and panels | `.foot`, `.foot-help`, `.toast`, `.help-panel`, `.help-section` |

**Settings page**

| Area | Classes |
| --- | --- |
| Title | `.settings-head`, `.settings-title`, `.settings-name` (the full name, hidden unless a theme shows it), `.ico`, `.version`, `.saved` |
| Sections | `.settings h2`, `.section-note`, `.group`, `.setting`, `.setting-title`, `.setting-note` |
| Controls | `.choice`, `.choice-opt`, `.switch`, `.swatch`, `.match-example` |
| Theme picker | `.theme-grid`, `.theme-card`, `.theme-pick`, `.theme-preview`, `.mini`, `.theme-name`, `.theme-tag`, `.theme-new`, `.theme-looks`, `.theme-more` |
| Toolbar preview | `.toolbar-mock`, `.tb-slot`, `.tb-badge` |

The page itself: `:root[data-theme='<id>'] body`. A theme with a backdrop sets `--page-bg` and paints `body { background: var(--page-bg) }`; the gallery's settings frame paints `--page-bg` too, so it matches the real page.

## 9. The cursor and every state

The cursor (`.is-cursor`) is how the keyboard moves through the popup, so it must be unmistakable on every kind of row: tab, site, a tab inside a site, window and its tab map, Now playing, a Review set and copy, and the duplicates bar. Missing Link gives every cursor row the same three things: a pointer sprite at the left, a tiled fill, and a 2px frame in `--focus`.

```css
[data-theme='missing-link'] :is(.row, .site-row, .set-row, .play-row).is-cursor {
  background: var(--q-pointer) 3px center / 8px 10px no-repeat, var(--q-lajo) 0 0 / 8px 8px, var(--focus-fill);
  box-shadow: inset 0 0 0 2px var(--focus);
}
```

Then check everything inside a highlighted row: the `×`, buttons, mute. A generic rule can quietly beat a specific one. Missing Link's `.btn:hover` turned the red Close button cream, and its white label disappeared, until it got its own hover rule:

```css
[data-theme='missing-link'] .btn--solid-danger:hover:not(:disabled) { background: var(--danger); filter: brightness(1.08); }
```

The cursor and hover fill the whole row, and a theme's decoration never covers the row's own content: Missing Link's pointer sprite once sat on Now playing's bars, and hover tinted only the "go" half of the row.

To find an invisible cursor quickly, in the gallery: toggle `is-cursor` on one element of each kind and compare computed styles. If nothing changes, the cursor is invisible.

## 10. Items that do a job

A theme can give the app's markers its own objects, as long as each one says the same thing as the plain one:

| Marker | Missing Link |
| --- | --- |
| Duplicates bar's dot | A chest that opens, in three frames, when you reach the bar, and closes when you leave |
| All clear | A heart that beats in a loop while you're on the bar |
| The tab you're on | A small heart beside "Current" |
| Shortcuts | A key |
| Settings | A shield in place of the gear |
| Windows view | A map |
| Review cleared | The open chest, with sparkles |

Each is a pseudo-element with a sprite, and its own state rules. Anything that reacts to the pointer reacts to the keyboard too: what changes on `:hover` also changes on `.is-cursor` (the chest first opened only for the mouse). Two more lessons: an item that shares a rule with another must not inherit its motion (the heart got the chest's sliding sheet and shifted instead of beating), and a hint must be true (a "there's more" arrow belongs only where there is more to scroll; Missing Link shows it on the shortcuts panel with `@container scroll-state(scrollable: bottom)`, and nowhere else).

## 11. Motion

- Decorative only. The app's state never waits on an animation; the page works underneath from the start.
- `prefers-reduced-motion` turns it off. `tokens.css` already stops every transition and animation; a theme's own rules that use `!important` or start motion another way (a view transition, a looping sprite) need their own `@media (prefers-reduced-motion: reduce)` block.
- One motion at a time. A theme's screen change replaces the app's entrance effects instead of playing over them: Missing Link turns off the rows' fade-in so the list's slide is the only motion (its first version blinked). And every part of a screen that moves together moves the same way: Review's header and policy note kept the app's slide beside the theme's list, and came apart.
- Pace fits the world. Missing Link moves like an 8-bit game: `steps()`, about 8 frames a second, big steps, unhurried intros. A smooth theme eases instead.
- Loops only where they mean something: torches flicker, the heart beats while you're on it, the cursor's corners blink. Nothing loops just to move.

## 12. Screen transitions: the door

A theme can play a transition when the popup enters or leaves Review, and when it is picked on the settings page.

1. Set `--screen-door: iris` on the theme. `app.ts` and `options/main.ts` check it, and that the browser supports view transitions and motion is welcome. `iris` is the only value the code reads; it means "run a view transition", and the theme's CSS decides what it looks like.
2. Name what changes: `[data-theme='<id>'] .popup:is(:focus, :focus-within) { view-transition-name: ato-screen; }` (the popup in focus, so the gallery's other popups stay still).
3. Animate `::view-transition-old(ato-screen)` and `::view-transition-new(ato-screen)`. For the settings page, the root transitions while `:root.is-door` is set: animate `::view-transition-old/new(root)` under `.is-door`, and turn the root's default cross-fade off otherwise.

View-transition pseudo-elements hang off the document, not the themed element, so these rules are global. Missing Link's are written as bare `::view-transition-*(ato-screen)` and `:root.is-door::view-transition-*`: a second theme with a door would play Missing Link's frames until both are keyed to their theme, as `:root[data-theme='<id>']::view-transition-old(ato-screen)` and `:root[data-theme='<id>'].is-door::view-transition-old(root)`. Key yours that way.

Missing Link's door closes the old screen into a dot and opens the new one, as stepped pixel circles: 13 mask frames (`--ml-t0…12` for the tall popup, `--ml-w0…12` for the wide page), each an SVG of whole-pixel runs, stepped through by keyframes. The black between them is the image pair's background.

## 13. The settings page

The page is a long scroll of sections, so a theme shows up here in a few big pieces:

- **The backdrop**: `--page-bg` (step 8).
- **The title**: `.settings-head` can become a scene. Missing Link's is a game title screen: a stepped sky with clouds or a moon, mountains, a treeline, the relic (step 15), ATO in red pixel letters with the full name beside it (`.settings-name`, hidden in other themes), and the version as a small tag.
- **Groups as the theme's boxes**: Missing Link's `.group`, toast and shortcuts panel are dialog boxes: navy, a gold double frame, corner studs. Inside, the tokens are re-pointed (`--ink`, `--surface`, `--focus`, …) so every control reads on navy without restyling each one. That is the way to put a dark box on a light page, or the reverse.
- **The picker**: the cards (`.theme-card`), the chosen card's looks (`.theme-looks`), and the "Show all themes" button (`.theme-more`). Missing Link makes cards item slots with blinking corner brackets, and the button and the looks small dialog boxes.

## 14. An intro

The settings page can open with an intro. `options/main.ts` sets `data-intro` on `<html>` when the page opens, for six seconds, and removes it on any click or key, which skips to the finished title. Style the intro under `:is([data-intro] *)`:

```css
[data-theme='missing-link'] .settings-head .ico:is([data-intro] *) { animation: ml-relic 0.375s steps(3) 3s both; }
```

Missing Link's: sixteen browser tabs drift in from every side and gather into the relic; the dark opens as an iris (the door's frames) onto the scene; the name drops in, the full name slides in, the version pops last. About five seconds, sprites on pseudo-elements of `.settings-head`.

It never plays when the theme is picked: that is the door's job. Replay it in the gallery with "Replay intro".

`data-intro` is set on every open, in every theme, whatever the motion setting. `tokens.css` stops animations under reduced motion, but anything static styled under `[data-intro]` (a dark cover, sprites waiting to fly in) would stay on screen for six seconds. Hide it in your own `@media (prefers-reduced-motion: reduce)` block, as Missing Link does for its cover and tabs.

## 15. A pixel logo

Setting `--ico-pixels` on `.brand-logo` (the popup's 28px logo) or `.settings-head .ico` (the settings title) swaps the vector icosahedron for a pixel drawing (`pixelIcosahedron` in `src/ui/icosahedron.ts`), still turning on hover or drag:

| Property | What it does |
| --- | --- |
| `--ico-pixels` | The grid size, pixels across |
| `--ico-px-1`, `-2`, `-3` | Face shades, most to least lit |
| `--ico-px-edge` | The outline (and every edge with `edges`) |
| `--ico-px-lines` | `edges` (every front edge; the default from 24 pixels), `silhouette` (outline only; the default below), `facets` (outline, and edges between faces in the inner colour), `seams` (only edges between faces of one shade) |
| `--ico-px-inner` | The inner edge colour for `facets` and `seams` |
| `--ico-px-step` | Degrees per frame of the turn (12 by default) |

The grid must divide the box evenly: 28 or 14 in the popup's 28px box, 44 in the settings title. Below about 24 pixels it stops reading as an icosahedron: Missing Link's popup logo at 14 pixels looked like a gold nugget in every style, and at 28 with `edges` it reads as a die at every frame. The gallery's Logos section compares the grids and styles side by side, day and night.

## 16. Rules every theme keeps

- Scope everything to `[data-theme='<id>']`, and `.mini[data-theme='<id>']` for the card. View-transition rules are the one place that can't be scoped to an element: key them to `:root[data-theme='<id>']` (step 12).
- Don't fight state: shared state uses `outline`; if the theme uses `box-shadow`, it redraws the state (step 9).
- Text stays text: themes add pseudo-elements and backgrounds, never content that carries meaning only in an image. Anything a sprite says, the app already says in words.
- Nothing from the network: fonts bundled, sprites inline. No host permissions.
- Original art only; no game's characters, names or logos.
- Survives forced colours (Windows high contrast). Forced colours remove backgrounds and box-shadows, so a cursor or focus drawn only with them disappears. The `forced-colors` blocks at the end of `popup.css` and `settings.css` redraw the shared cursor, frames and controls with system colours for every theme; anything new the theme draws with only a fill or a shadow needs an `outline` or a border. Test with DevTools → Rendering → Emulate CSS media feature `forced-colors: active`.
- The toolbar icon stays the real PNG in every theme; themes don't change it.
- Fast: backgrounds, filters and transitions must not make scrolling, typing or opening the popup lag at 2,000 tabs (how to measure: step 17).

## 17. Check it, ship it

1. Walk every gallery fixture in each look, against [the checklist](theme-checklist.md): every cursor, every hover inside a highlighted row, Review and its cleared state, select mode, search with chips, the toast, the shortcuts panel scrolled, the settings page and the picker.
2. Measure contrast where it's doubtful, and emulate forced colours.
3. Turn on reduced motion and walk it again, door and intro included.
4. Switch to the theme and away again with the popup and the settings page open: nothing of it stays behind (Missing Link's pixel logo once outlived it).
5. Measure performance in the browser. `npm run perf` times the pure code, not CSS. Open the gallery's "Tabs · thousands of duplicates (6,000 tabs)" fixture, or `/dev/screens.html?big=2000` (one popup over 2,000 generated tabs), record a DevTools Performance trace while scrolling the list and typing in search, and look for long frames from the theme's backgrounds, filters or animations.
6. `npx tsc --noEmit`, `npm test`.
7. `npm run build`, reload the dev copy in `chrome://extensions`, and use it for real: the popup at its real size, the settings page in a tab, the door, the intro.
8. README, store listing, screenshots and theme count (step 4); a line in the release notes.
9. The release after: remove `isNew`.

## Missing Link, section by section

`src/ui/theme-missing-link.css`, in order, as a map for reading it:

| Section | What it does |
| --- | --- |
| Header comment | The idea in one paragraph: what the world is, what each item stands for, the checklist it was held to |
| Palettes | Day, forced night, OS night: the 24 tokens and the `--q-*` world tokens |
| Pixel shapes | Square corners everywhere; every sprite as a `--s-*` property; the notched frame `--q-notch`; the font |
| Frames and buttons | Search, Now playing, toast, groups and cards in notched frames; the duplicates bar in gold tiles, its cursor a double frame with the pointer; buttons, keys, the view bar |
| Type | VT323 on labels, a step larger |
| Scenery | Grass and trees (day) or stone and torches (night) under the header; water or stone along the footer |
| The cursor | Pointer, tiled fill and frame on every kind of row |
| Items that do a job | Chest, heart, key, shield, map, the logo's sparkle, the cleared chest |
| Stepped motion | The list's screen slide, the door's mask frames and keyframes, stepped toast and panel |
| The picker's preview card | Grass or stone, notched search and strip, a chest dot |
| Dialog boxes | Navy text boxes with gold frames and studs, tokens re-pointed inside, the scroll arrow on the shortcuts panel only |
| The settings page | Backdrop, headings, controls, switches, cards as item slots, the looks and "Show all themes" boxes |
| Title screen | Sky, mountains, the relic, ATO and the full name, the version tag |
| Intro | Tabs gathering into the relic, the iris, the title assembling |

## Lessons from Missing Link

What went wrong while building it, each now a rule in the step named, and a box in [the checklist](theme-checklist.md):

| What happened | Rule |
| --- | --- |
| A theme `box-shadow` hid the duplicates bar's cursor (Cyber, Riso); a generic hover hid the red button's label | Step 9 |
| The pointer sprite covered Now playing's bars; hover tinted half a row | Step 9 |
| The chest opened for the mouse, not the keyboard | Step 10 |
| The heart inherited the chest's sliding sheet | Step 10 |
| "More" arrows on boxes that didn't scroll | Step 10 |
| Rows faded in under a stepped slide; Review's header slid apart from its list | Step 11 |
| A stepped whole-screen slide read as flashing | Step 11 |
| "Review · all cleared" had no fixture until the theme needed one | Step 1 |
| The gallery's settings frame was flat while the real page had the field | Step 8 (`--page-bg`) |
| The pixel logo outlived the theme when switching | Step 17 |
| The 14-pixel logo read as a nugget | Step 15 |
| Gold on cream was unreadable; the looks in a day card took the navy box | Step 13 |
| Square corners missed pseudo-elements inside `:where()` | Step 6 |
| The day/night choice lived in its own box before moving into the card | Step 3 |
| The theme shipped 21 minutes after it landed, before its checklist pass | [Releasing](releasing.md) |
