# Theme checklist

What a theme must pass before it ships. How to build one: [Creating a theme](creating-themes.md). Learned from Poster's fixes and Missing Link's build (2026-11-28): a palette alone is not a theme, and most bugs were in states nobody looked at, or in one theme rule quietly replacing a shared one.

Tick every box in every look the theme has (a day-and-night theme: System with the OS light, System with the OS dark, forced Day, forced Night). Record the pass in the version commit or the release notes before the release (see [Releasing](releasing.md)).

## Every state, not just the list

Walk every gallery fixture in the theme. If the theme styles a state the gallery has no fixture for, add the fixture first (`src/dev/fixtures.ts`): Missing Link needed "Review · all cleared" before its open chest could be checked.

- [ ] **The cursor on every kind of row** is unmistakable, and still visible with colour removed (squint, or a greyscale screenshot): tab, site, a tab inside a site, window and its tab map, Now playing, Review set and copy, the duplicates bar. Not just a different border colour.
- [ ] **The cursor and hover fill the whole row**, and the theme's cursor decoration (a pointer, an icon) never covers the row's own content (Missing Link's pointer once sat on Now playing's bars).
- [ ] **Hover on everything inside a highlighted row**: `×`, buttons, mute. A theme that inverts rows must re-colour every child, or text goes white on white (Poster). Every button keeps its label on hover (Missing Link's red Close went cream).
- [ ] **Anything that reacts to the pointer reacts to the keyboard too**: what changes on `:hover` also changes on `.is-cursor` or `:focus-visible` (Missing Link's chest first opened for the mouse only).
- [ ] **Review**: sets, copies, verdicts, the policy note, and "all cleared".
- [ ] **Select mode, search** with each chip and with no matches, **the toast** (short and three-line), **the shortcuts panel** scrolled to the bottom.
- [ ] **The settings page**: every group and control, the title, the backdrop (the real page, not only the gallery's frame).
- [ ] **The picker card**, chosen and not, beside the others; for a day-and-night theme, its System · Day · Night options.
- [ ] **Hints are true**: every arrow, blink or badge promises something that happens (Missing Link's "more" arrow sat on boxes that didn't scroll).

## One theme rule must not cancel a shared one

- [ ] **State is never hidden by the theme's own shadows.** Shared state uses `outline`, which themes leave alone. A theme `box-shadow` on the duplicates bar once replaced its cursor ring (Cyber, Riso). If the theme draws state with `box-shadow`, it draws every state.
- [ ] **No generic theme rule beats a specific shared one.** Check `.btn:hover`-style rules against `.btn--solid-danger`, and opaque shared rules against the theme's cursor (Poster's open Review set header).
- [ ] **A rule written for one item doesn't reach another.** Missing Link's all-clear heart inherited the chest's sliding sprite sheet.

Quick check in the gallery: toggle `is-cursor` on one element of each kind and compare computed styles; if nothing changes, the cursor is invisible.

## Shape is consistent

- [ ] **Hard-edged themes are square everywhere**, pseudo-elements included: `[data-theme='<id>'] *, [data-theme='<id>'] *::before, [data-theme='<id>'] *::after { border-radius: 0 !important; }`. (Pseudo-elements are not allowed inside `:where()`; a `:where(*, *::before)` rule drops them, and the settings switch's knob stayed round.) Soft themes have no stray square boxes.
- [ ] **Boxed items and their highlighted rows agree**: no white rim around an inverted row.
- [ ] **Spacing is even**: margins to the popup's sides are equal once shadows are counted; gaps between boxes are one value.

## Contrast and accessibility

- [ ] **Text contrast measured** on its real background, translucent fills composited: at least 4.5:1 for small text, 3:1 for large. Check highlighted rows and hovers too. Chrome DevTools shows the ratio in the colour picker of any `color` value.
- [ ] **Forced colours** (Windows high contrast; in DevTools: Rendering → Emulate CSS media feature `forced-colors: active`): the cursor and focus still show. Forced colours remove backgrounds and box-shadows, so a cursor drawn only with them disappears. The `@media (forced-colors: active)` blocks at the end of `popup.css` and `settings.css` put back the cursor, frames, switch and chosen choice for every theme; check anything the theme adds beyond those.
- [ ] **A theme's colours never carry meaning alone**: a sprite or tint adds to the words, it doesn't replace them.

## Motion

- [ ] **Decorative only**: the app's state never waits on it.
- [ ] **Reduced motion walked**: with `prefers-reduced-motion` on, every fixture, the door between screens, the settings intro, and picking the theme on the settings page. Nothing moves, nothing is left half-drawn.
- [ ] **One motion at a time**: a theme's screen transition replaces the app's entrance effects, and every part of a screen that moves together moves the same way (Missing Link's rows faded in under a stepped slide, and Review's header kept the app's slide beside the theme's list).
- [ ] **Loops mean something**: nothing loops just to move.

## Switching

- [ ] **Switch to the theme and away again** with the popup and the settings page open: nothing of it stays behind (Missing Link's pixel logo once outlived the theme), and nothing of the previous theme stays on it.

## Rules

- [ ] **Nothing from the network**: fonts bundled with `@fontsource` (OFL), sprites inline. DevTools' Network panel shows no request when the theme loads.
- [ ] **Original art only**: no characters, names, logos or catchphrases from any game or brand.
- [ ] **The toolbar icon is untouched**: it is the real PNG in every theme.

## Performance

- [ ] **Scrolling, typing and opening stay smooth at scale.** `npm run perf` covers the pure code, not CSS, so measure the theme in the browser: the gallery's "Tabs · thousands of duplicates (6,000 tabs)" and "Duplicate review · thousands of duplicates" fixtures, or `/dev/screens.html?big=2000` (one popup over 2,000 generated tabs). Record a DevTools Performance trace while scrolling the list and typing in search: no long frames from the theme's backgrounds, filters or animations. Then the same in the real popup.

## Shipping

- [ ] **Registered and counted**: see [Creating a theme, step 4](creating-themes.md#4-register-it): `THEMES`, `THEME_INFO`, the tests, and every doc that names or counts themes.
- [ ] **The last release's `isNew`** removed if this theme is the new one.
- [ ] **Screenshots**: `docs/screenshots/themes.png` and the store's theme image show it.
- [ ] **Checked in the real extension** (`npm run build`, reload in `chrome://extensions`), at the popup's real size.
