# ATO v3: status and decisions

_Last updated 2026-12-25 (3.3.0)._ What was decided for v3, how we work, what's built, and what's open. Read it with [AGENTS.md](../AGENTS.md), [the architecture](architecture.md) and [the Chrome features plan](v3-chrome-features-plan.md).

## Decisions

- **Ground-up rewrite (2026-11-12).** v3 replaces the 2.x code instead of patching it (that was the alternative to fixing #48/#49 and adding #50 "Unload" in place). It lives on the `v3` branch off `main`, keeping history and assets. Older rewrite branches (`v4-rebuild`, `v6`, `origin/ato-v3-rewrite`) exist but weren't chosen.
- **Stack:** vanilla TypeScript, Vite + Vitest, no UI framework.
- **Verification: "low effort, high quality".** A pure core (tabs + settings → what to close or unload) with explicit safety rules, checked by fast-check property tests from day one. TLA+ and Dafny/Lean were considered and not chosen. The rules, as they stand now, are in [the architecture](architecture.md#safety-rules).
- **Minimum Chrome 157** (`minimum_chrome_version`): every API in the plan exists, no fallbacks or feature detection.
- **Two builds.** `npm run build` is the unpacked dev copy ("ATO 3 (dev)", version_name `-dev`, ⇧⌘U) so it can sit beside the installed store build. `npm run build:store` / `npm run zip` keep the manifest as written ("ATO", ⌘U), because v3 will replace 2.x under the same store listing.
- **Release scope of v3.0 (decided 2026-11-20):** everything built so far, plus split-view protection (plan step 1), undo for any number of tabs (step 2), the duplicate-matching setting from 2.x, and carrying 2.x settings over. Grouping by registrable domain (`publicSuffix`, step 5) waits for a later release.
- **Chrome 158 (stable 2026-11-17)** adds nothing for extensions; the minimum stays 157.

## How we work

- **Small commits, one concern each**, every one passing `tsc` and the tests on its own, so changes can be rolled back individually. Check exit codes before committing: a piped `grep` once hid a failing `tsc`.
- **No claude.ai Artifacts.** Mockups and prototypes go in the repo as local HTML/CSS/TS, normally as screens or a section of the gallery (`npm run dev` → `/dev/screens.html`). Prototypes are removed once the real thing lands.
- **Keep the gallery working** with the in-memory fakes (`FakeBrowser`, `MemorySettings`) as features are added; every new state gets a fixture.
- **Anything that closes tabs** gets a fast-check property beside the existing safety rules, and a mutation check (remove the guard, see the property fail).
- **Performance:** run `npm run perf` after touching derive, update or the planner (budget and techniques under "Performance" in [the architecture](architecture.md#performance)).

## What's built

- **Popup:** Tabs, Sites and Windows views (S cycles); search with `url:`, `title:` and `dupe:` chips (first 150 results drawn, actions cover all); Select mode; Now playing card with mute; undo toast; `?` shortcuts panel.
- **Duplicates:** review works like Sites: each set is a header (page, which copy stays, its own "Close N") with its copies under it as tab rows; small sets start open, big ones folded; ←→ fold, ↵ goes to a copy, Space flips keep/close, ⌫ on a header closes that set's extras. Stays open after Close and ends on "No duplicates left". ↓ from search visits the duplicates bar (↵ opens review) and Now playing before the list. ⌘D opens review, ⌘D again closes all; playing, current, pinned and grouped copies protected.
- **Windows view:** each window with a map of its tab strip (a dot per tab, tab groups bracketed in their colour, collapsed groups as a pill); opened, its tabs under their groups; Focus, Merge into this window (whole groups move as groups), Close, Unload.
- **Moving tabs:** a site's tabs, search results or a selection to a new window (M).
- **Settings page:** thirteen themes (incl. Cyber; since 3.1 Daylight, System's light half, Onyx, true black, and Poster and Riso, the light themes with effects), the 3D logo, pinned status, badge preview; changes reach an open popup immediately; `system` theme follows the OS.
- **Service worker** (`src/background/worker.ts`): toolbar badge (duplicates the popup would close, or all tabs, in the chosen colour, live), the tab right-click menu (close duplicates of this tab, close other tabs from this site), and every close and undo (one path for popup and menu, see [architecture](architecture.md)).
- **Permissions:** `tabs`, `storage`, `sessions`, `tabGroups`, `contextMenus`.

## Confirmed in a real Chrome

The `dist/` dev build is in daily use (confirmed 2026-11-20): popup, settings, badge, right-click menu, moving and merging windows. The limit noted then (undo of many tabs stopping part-way when Chrome closed the popup) went away when undo moved into the service worker.

## 3.0.1: correctness and reliability

Branch `fix/3.0.1`, from an external review of 3.0.0 (findings, decisions and checks in [3.0.1-plan.md](3.0.1-plan.md)). Every close path changed here has a fast-check property and a mutation check, recorded in its commit.

Fixed:
- **Recheck before closing.** Bulk closes check protection again on Chrome's current state right before removing, so a tab that became current, started playing or joined a split view during the 180 ms animation stays. Toast and undo list only what really closed.
- **Close failures.** If Chrome refuses a close, no row stays mid-animation; the toast says so, tabs that did close keep their undo. Every other browser action toasts on failure too.
- **Undo restores each tab's own history.** Each closed tab is matched to its own `sessions` entry (URL, index at close, removal order, only entries from the close on), checked against what Chrome 158 records; restored last-closed first so positions come back exact.
- **Windows "Close N"** counts only what it will close, says protected tabs stay, and is hidden when nothing would close.
- **Quoted search** matches whole words, as the README always said (`"cat"` no longer finds "catalog"); highlights follow.
- **Privacy wording:** no analytics, tracking or backend; tabs never leave the browser; favicons are loaded by the browser from the addresses Chrome provides.
- **Navigation:** `deriveModel` is memoized per state (↓ derived up to three times). Measurements below.
- **Right-click closes get ATO's undo.** Popup and menu share one close path in the worker (recheck → remove → last-close record); the popup offers a menu close's undo for a minute after it.

Final verification (three edge cases from code review, each reproduced first, in tests and in Chrome 158):
- **Undo after tabs closed outside ATO.** Matching by URL, index and removal order counted from the newest entry took a same-URL tab closed later at the same index for one of ATO's (entries have no window). By content alone it is ambiguous, so the close path now pins each tab's session id in the undo record right after `tabs.remove`, while its entries are the newest; undo uses only those (a tab whose entry is gone is reopened by URL). If Chrome couldn't list sessions at close time, nothing is pinned and every tab is reopened by URL; the old matching is used only when there is no record for that close.
- **A restore Chrome refuses.** It used to skip the tab and still report success. Now it is reopened by URL; tabs that come back neither way are reported (`Restored.failed`), the toast says so and keeps Undo for them, and the stored record keeps just those tabs (so a menu close is offered again) until they are back.
- **The survivor disappears during the animation.** The recheck covered protection, not rule 2: with the planned survivor closed (or navigated away) mid-animation, every remaining copy was closed. Duplicate cleanup now asks the close path for `cleanup`, which keeps one copy (by `keep`, under the decision's match mode) of any page that would have none left on Chrome's current state. Closing a site, window, selection or results is unchanged: it closes everything asked.

Rejected:
- **"`ignoreHash` and `ignoreQuery` are swapped."** They aren't: `duplicateKey` reads "every mode but ignoreQuery clears the hash; every mode but ignoreHash clears the query", which is right, and `tabs.test.ts` pinned it. The suggested fix would have introduced the bug. 3.0.1 adds a comment and fast-check properties (with a mutation check: swapping the conditions fails them) instead of a change.

Left for 3.1: the render-path proposals below (frames over 16 ms when typing at 2,000 tabs).

## 3.0.1 measurements

Measured 2026-11-21 on Chrome 158 (macOS), the dev server's gallery in `?big=N` mode (one live popup over `perf.ts`'s generated tabs; unbundled dev modules, so a little slower than `dist/`), driven through the chrome-devtools MCP. "JS" is the synchronous handler (update, render, morph); "frame" adds the rendering work of the next frame (rAF to after paint). ↓: 60 presses (2 s held at ~30/s). Typing: `site1`, one key at a time.

| | 2,000 tabs, 1× | 2,000 tabs, 4× CPU | 5,000 tabs, 4× CPU |
| - | - | - | - |
| ↓ JS, median / p95 / max (ms) | 3.4 / 4.5 / 6.3 | 15.3 / 19.6 / 29.6 | 38.6 / 46.2 / 82.8 |
| ↓ frame, median / p95 / max (ms) | 7.6 / 11 / 21.4 | 67 / 83 / 88 | 92 / 110 / 144 |
| typing JS, median / max (ms) | 21.4 / 30.3 | 83 / 144 | 171 / 300 |
| typing frame, median / max (ms) | 28.4 / 39.3 | 116 / 196 | 182 / 349 |

Unthrottled at 2,000 tabs ↓ stays inside a frame (p95 11 ms), but typing doesn't: 28 ms median, and every throttled case is over 16 ms. Per the 3.0.1 plan this is recorded with its hot path and a proposal, not changed in 3.0.1.

Where a keystroke goes (typing `site` → `site1`, timed in the page with the app's own modules; ms, 1× / 4×): at 2,000 tabs update 7.6 / 32 (it derives twice: the query, then the state with the first result as cursor), renderPopup 2.9 / 12, morph 3.0 / 13, layout 1.9 / 8; at 5,000 update 17.9 / 80, the rest the same (search draws 150 rows). For ↓ the JS is small after memoization, but the tabs view at 2,000 tabs is 2,000 rows (~23,000 elements), and the next frame's style and paint cost 4 ms at 1× and ~50 ms at 4×.

`npm run perf` (Node, pure paths, before → after memoizing `deriveModel` per state): ↓ cursor + model for render 5.47 → 1.79 ms at 2,000 tabs, 13.9 → 4.60 at 5,000; typing + model for render 10.8 → 5.78 and 22.7 → 14.5.

**Chrome traces** (performance traces recorded through the chrome-devtools MCP at 4× CPU, ↓ held for 2 s at ~30/s and typing `site1` 150 ms apart; main-thread work per keystroke = the task that handled the key plus the style, layout, paint and commit work before the next key; ms):

| | keys | JS median / p95 / max | frame work median / p95 / max | longest task median |
| - | - | - | - | - |
| ↓, 2,000 tabs | 16 | 26 / 442 / 442 | 138 / 508 / 508 | 63 |
| typing, 2,000 tabs | 5 | 123 / 586 / 586 | 211 / 725 / 725 | 131 |
| ↓, 5,000 tabs | 10 | 44 / 974 / 974 | 230 / 1,086 / 1,086 | 125 |
| typing, 5,000 tabs | 5 | 182 / 1,383 / 1,383 | 255 / 1,493 / 1,493 | 182 |

Throttled, the main thread falls behind ↓'s key repeat (16 and 10 keys handled in 2 s, not 60). The max is the first key (a full render). **Hot path** (CPU profile self time inside the key tasks): `set innerHTML` comes first in all four traces (272 / 374 / 634 / 735 ms). It was `icon()` in `ui/icons.ts`: every icon of every row drawn parsed its SVG markup again (fixed, see item 0 below). Then `URL` parsing (74 to 217 ms, from `domainOf` on every tab in every derive), `removeChild`/`appendChild` and morph's `syncChildren`/`syncAttributes` (search swapping its 150 rows), and `scrollIntoView`. On ↓, `IntersectionObserverController::computeIntersections` (5–6.5 s across each trace, the `content-visibility: auto` bookkeeping for 2,000–5,000 rows) and paint dominate the frame side. The trace files are local only (`.perf-traces/`, excluded from git).

**Full renders** (#60, 2026-12-25). Chrome 159, headless, dev modules, `perf.ts`'s generated tabs, Tabs view; synchronous JS of one dispatch (update, render, morph), median of 11, ms, before → after:

| | 2,000 tabs, 1× | 2,000 tabs, 4× CPU | 5,000 tabs, 1× | 5,000 tabs, 4× CPU |
| - | - | - | - | - |
| toast shows | 21.6 → 1.4 | 96.9 → 4.1 | 52.0 → 1.5 | 215 → 6.1 |
| toast expires | 19.7 → 1.0 | 89.9 → 3.3 | 47.8 → 1.3 | 204 → 5.5 |
| search takes focus / loses it | 19.7 → 1.2 | 92.4 → 4.1 | 48.9 → 2.2 | 224 → 6.3 |
| help opens | 20.3 → 3.0 | 91.3 → 8.1 | 47.0 → 3.2 | 222 → 12.7 |
| Select mode, pointer over a row | 14.6 → 1.2 | 58.4 → 5.5 | 33.8 → 2.3 | 150 → 14.3 |
| Select mode, ↓ | 14.9 → 1.1 | 61.1 → 5.4 | 33.5 → 2.3 | 144 → 13.0 |
| one tab closed: toast and new list | 38.3 → 21.7 | 183 → 84.2 | 95.9 → 54.1 | 420 → 256 |

Single slow samples remain (a toast once took 20 ms at 2,000 tabs and 48 ms at 5,000). Still proportional to the list, and unchanged: a row's first closing render (20 ms at 2,000 tabs, 1×), a new snapshot (19), a selection toggle (16) and a sort (33). Those are what item 3 below, drawing only the visible rows, would cut.

Proposed for 3.1, in order of payoff (items 0 to 2 done, 3 not):
0. **Parse each icon once.** Done (#61): `icon()` parses each body once per document and appends a clone. Re-traced in Chrome on 2026-12-14 (4× CPU, profiler on, load of `?big=N`). At 2,000 tabs, self time in `icon` went from 749 to 29 ms and the first-render task from 2,235 to 1,489 ms. At 5,000, `icon` went from 1,752 to 57 ms and the task from 4,029 to 2,454 ms. Gallery screenshots in every theme are pixel-identical before and after. With the profiler off the parse costs much less: `icon('close')` ×2,000 went from 22.7 to 12.7 ms at 4× CPU (4.7 to 3.3 ms at 1×), and page-load long tasks moved within their noise. So the traces overstate this cost, and profiled numbers should be read as relative.
1. **Cursor-only states share the model.** Done (#62), with item 2; numbers below. The model depends on the cursor only through its top-level `cursor` field, so a state that differs from a derived one only in `ui.cursor` can reuse that model with the cursor swapped. Typing then derives once, ↓ not at all.
2. **Search derives only what it shows.** Done (#62): rows are built only for what a screen draws, the duplicate plan runs once per derive, and each tab's site is parsed once (`siteOf`). `npm run perf`, 2,000 / 5,000 tabs, before → after items 1 and 2: type a key 5.11 → 1.38 / 16.5 → 3.33 ms; ↓ cursor 1.67 → 0.09 / 4.67 → 0.13 ms; pointer over a row 1.58 → 0.02 / 4.37 → 0.06 ms. Node, pure paths only; the Chrome traces above were not repeated.
3. **Draw only the visible part of long lists.** Search already stops at 150; the tabs, sites and windows lists draw every row (`content-visibility` skips layout and paint off screen, not style or DOM size). This is the "drawing only visible rows past 5,000 tabs" item, now with numbers showing it matters from 2,000 on a slow machine.

**Opening the popup** (#67, 2026-12-25). Chrome 159, headless, built extension, `popup/index.html` opened as a page over real discarded tabs; median of 9 opens, 1× CPU, ms from the first request. S is the settings read, Q the tab query. Before → after reading them side by side:

| | 500 tabs | 2,000 tabs | 5,000 tabs |
| - | - | - | - |
| S | 0.3 → 9.4 | 12.3 → 37.6 | 0.9 → 1.6 |
| Q | 7.0 → 8.6 | 48.9 → 39.5 | 191.7 → 186.1 |
| tab list in the DOM | 24.6 → 24.8 | 105.6 → 87.6 | 344.9 → 326.5 |
| tab list painted | 42.2 → 38.8 | 161.4 → 143.8 | 710.1 → 466.2 |
| first paint of anything | 41.1 → 38.8 | 15.7 → 121.8 | 24.8 → 23.4 |
| opens that showed "Reading tabs…" | 9 → 1 of 9 | 9 → 4 of 9 | 9 → 5 of 9 |

The order of the two requests matters: asked for after the tabs, the settings wait behind their answer (S 240 ms and a blank popup for 490 ms at 5,000), so they are asked for first. At 2,000 tabs the answers often arrive together, and the popup then paints once, with the tabs, instead of painting a loading screen first. Not measured at 4× CPU.

3.0.1, checked in Chrome 158 with the built `dist/` loaded into a throwaway profile over CDP (2026-11-21): a window of a.html, b.html, a.html, a.html with the first one current; firing the real "Close duplicates of this tab" listener on the third tab closed only the fourth (the clicked tab and the current one stayed) and stored a menu record; opening the popup showed "Closed 1 duplicate (tab menu) · Undo"; Undo brought the tab back at index 3 and cleared the record. Also checked there: what `sessions.getRecentlyClosed` records for closed tabs (see [3.0.1-plan.md](3.0.1-plan.md), item 3).

Final verification, same setup (Chrome 158.0.8127.37, a fresh profile per run, 2026-11-21), each scenario on a build of the previous commit and on the fixed build:
- Undo after an unrelated close: a.html at index 1 in three windows with history lengths 2, 3, 4; ATO closed the first two, then the third was closed outside ATO. Before: Undo restored the length-3 tab and the unrelated length-4 one, and lost the length-2 tab. After: the length-2 tab is back in window 1 and the length-3 tab in window 2, and the unrelated tab stayed closed.
- Failed restore: `sessions.restore` of an unknown id rejects; `tabs.create` rejects `javascript:` URLs. A menu record of two tabs (one reopenable, one `javascript:`) undone through the worker replied `{ count 1, fresh 1, failed [the javascript: tab] }`, the record kept that tab, and the popup offered it ("Closed 2 tabs (tab menu) · Undo"), then said "Couldn’t restore 1 tab · Undo".
- Survivor gone: the popup's "Close 2" clicked and the survivor closed right after (inside the 180 ms). Before: no copy left. After: one copy left, "Closed 1 duplicate · kept 1 protected". Same for the menu's "Close duplicates of this tab" with the clicked tab closed before the recheck, and for a survivor navigated away. A non-cleanup close of three copies still closed all three.

Not tested in a browser: a `sessions.restore` rejecting for an entry that is really there (no way to make Chrome do that on demand; covered by unit tests with a fake). In the tiny window between reading sessions and restoring, a tab the user brought back with ⇧⌘T would be reopened by URL as well.

## Release status

Done for 3.0 (each with tests; the closing rules also with fast-check properties and mutation checks):
- split views are never broken: split tabs are kept by every close, and moving one half moves both;
- undo runs in the service worker, brings back any number of tabs (sessions for the last 25, the rest reopened in their window, position and group) and says how many came back without history;
- duplicate matching: whole URL, or ignoring `#hash`, `?query` or both;
- 2.x settings carried over on first run (`fromLegacy`), old keys left in place;
- README, CONTRIBUTING, CLAUDE.md, architecture, privacy policy and store listing rewritten for v3; new screenshots, and three 1280×800 store images.

3.0.0 was merged into `main` and tagged `v3.0.0`. 3.0.1 is on `fix/3.0.1`; merging, tagging and uploading it are the owner's call.

Later: `publicSuffix` grouping (plan step 5), the `browser.*` namespace, hold-⌥ ages, "by window" chips, drawing only visible rows past 5,000 tabs.

## Theme backlog

Moved from the theme checklist (2026-11-29), which now holds only checks.

### Missing Link: what's next

- **The small logo.** At 14 pixels (2px each) every style read as a gold nugget, not an icosahedron: too few faces, merged by three shades, and seam lines that looked like cracks. It is now 28 pixels in its 28px box (1px each) with `edges`, every front edge traced in the outline's dark brown, which reads as a die at every frame of the turn. The gallery's Logos section keeps the 14- and 28-pixel styles side by side, day and night. If it should look chunkier, the next step is a hand-drawn sprite sheet for a few angles, not a smaller grid.
- **The settings title relic** (44 pixels) is good; check it at other spin angles, the outline can thicken where two edges meet.
- **The toolbar icon** stays the real PNG; no theme changes it.
- No characters, names, catchphrases or logos from any game (the Triforce, a fairy that says "Hey, listen!"): the store risk was weighed and declined. The genre's vocabulary (pixels, dungeons, chests, hearts, keys, iris doors, text boxes) is fine.

### Blueprint: promotion

Blueprint is a prototype (`src/dev/proto-themes.css`); its promotion notes are there (the selected tab zooms like a game menu; light and dark following the OS, dark being the Prussian-blue sheet). Give it the same pass Missing Link got:

- Light and dark, both through every fixture, against the theme checklist.
- The zoom on the cursor row: check it never shifts text under the pointer, never overlaps the row above or below, and that it stops with reduced motion.
- Crop marks as the cursor: visible on every kind of row, including the duplicates bar and Now playing.
- Its ruler and dimension lines: never under text, never shifting layout.
- Its own icons where they help (a drafting tool for settings?), drawn in the theme's linework.
- A preview card that shows both light and dark, like System's: `dayNight: true` and `data-variant`, as above.
- Concretely: move the `BLUEPRINT` block out of `src/dev/proto-themes.css` into `src/ui/theme-blueprint.css`; write the dark sheet (Prussian blue, white and pale-cyan lines, a faint white grid) as the night variant; build the zoom as a transform on the cursor row (`scale: 1.03` with `transform-origin` at its left edge, so text under the pointer moves least), off with reduced motion, and check it at 2,000 tabs (`npm run perf` and scrolling in the real popup).

### Cyber: review

Cyber shipped before this checklist; give it the full pass:

- Its cursor on the duplicates bar was invisible until the outline fix; check every other kind of row, and hovers inside them.
- Glows and the grid: contrast of text over the glowing panels, and whether the glow still reads with the dimmer grid.
- Scanlines over the popup: do they cost frames when scrolling a long list?
- Its sliders icon: consistent weight with the rest of its linework.
- Motion: the pulsing dot and glows stop with reduced motion.
