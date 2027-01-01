# ATO 3 architecture

Vanilla TypeScript, Vite and Vitest; no UI framework. Chrome owns the tabs; a pure core decides what may be closed; the popup is a state machine whose rendering is a pure function of a model.

## Layers

- **`core/`**: pure logic, no DOM, no Chrome. Types (`Tab`, `Snapshot`), duplicate planning and the safety rules (`duplicates.ts`), URL matching (`tabs.ts`), search, settings (defaults, validation, 2.x import), the badge, the tab-menu picks, the undo record (`close-record.ts`).
- **`ui/`**: the popup and the settings page.
  - `update(state, action) → [state, effects]` is the whole behaviour, pure.
  - `deriveModel` turns browser snapshot + UI state into a `PopupModel`; `renderPopup` draws it; `morph` patches the DOM in place (keyed, keeps focus and scroll).
  - `app.ts` turns DOM events into actions and runs effects against a `BrowserPort`: `ChromeBrowser` in the extension, `FakeBrowser` in the gallery and tests. Settings go through a `SettingsStore` the same way (`ChromeSettings` / `MemorySettings`).
  - `chrome-*.ts` are the only files in `ui/` that call `chrome.*`; the worker uses them too. `chrome.ts` is not one of them: it draws the popup's frame (search bar, duplicates bar, footers).
- **`popup/main.ts`, `options/main.ts`**: the entry points. Each loads the settings, applies the theme and mounts its page (`mountApp`, `mountSettings`). `options/main.ts` also calls `chrome.*` itself, for the version and whether ATO is pinned.
- **`background/worker.ts`**: the MV3 service worker. Toolbar badge, tab right-click menu, and every close and undo (see below), so they finish even if the popup closes.
- **`dev/`**: the gallery (`npm run dev`): every fixture is a live popup over a `FakeBrowser`, beside the settings page over `MemorySettings`. `?theme=` picks the theme; `?big=2000` shows one popup over that many generated tabs, for timing in Chrome. `npm run perf` (`scripts/perf.ts`, `dev/perf.ts`) times the pure paths in Node.

The popup's vocabulary:

| File | Holds |
| --- | --- |
| `ui/state.ts` | `AppState`: the browser snapshot plus `UiState`, what the popup remembers between renders |
| `ui/actions.ts` | `Action`, everything that can happen; `Effect`, what the runtime does about it |
| `ui/model.ts` | `PopupModel`, everything a render needs; `ItemKey`, how the cursor names a row |
| `ui/keys.ts` | `resolveKey`, key press to command; `KEY_HELP`, the `?` panel's text |

One interaction: DOM event → `Action` → `update` → new state, plus `Effect`s that `app.ts` runs against the `BrowserPort` (their results come back as actions) → `deriveModel` → `renderPopup` → `morph`. After every action the cursor is unset or on a visible item (`withValidCursor` in `update.ts`).

Tab events refresh an open popup (`ChromeBrowser.subscribe`): batched for 120 ms, at least every 500 ms while they keep coming, and not at all for changes it doesn't show (`status`, `frozen`, `autoDiscardable`). `app.ts` drops a reply older than the snapshot on screen, and one that shows the same browser (`sameBrowser`) draws nothing.

## Closing and undo

One path closes tabs, for the popup and the right-click menu alike: `closeTabs` in `ui/chrome-close.ts`, run in the worker (the popup asks with a message and runs it itself only if no worker answers).

The messages are `ato:close` and, for undo, `ato:restore`. The worker answers only ATO's own pages (`sender.id`). `readCloseRequest` refuses a malformed close and fills missing policy fields with the safe defaults: protect pinned and grouped tabs, match exactly. If the worker answers that a close failed, the popup reports it and doesn't try again itself.

1. **Recheck.** Chrome's tabs (and, for a close other than cleanup, the focused window) are read fresh and `stillClosable` (`core/duplicates.ts`) applies protection again to bulk and menu closes, so a tab that became current, started playing or joined a split view since the decision (the popup's 180 ms row animation, or the menu's click) stays open. Duplicate cleanup also keeps one copy of any page that would otherwise have none left (its planned survivor was closed or navigated away meanwhile). Closing a site, window or selection closes everything asked that isn't protected. A single tab the user closes (`policy: null`) is only checked to still exist: it closes even if it is current, pinned or playing.
2. **Remove**, and report what really closed; the popup's toast and undo list exactly those.
3. **Remember** the close as the last close record `{ tabs, closedAt, message, source, sessions }` in `chrome.storage.session` (key `ato:lastClose`): it survives the worker being stopped, not a browser restart. Each close replaces the one before. `sessions` maps each tab to its `chrome.sessions` entry, read right after the removal while those entries are still the newest.

**Undo** (`undoClose` → `restoreTabs` in `ui/chrome-restore.ts`) restores each tab from its pinned session entry, last-closed first so each lands at the index it closed from. Pinning matters because closed-tab entries carry only a URL and an index (Chrome 158 reports `windowId` 0), so after other tabs close a same-URL entry can't be told apart. Without pinned entries (no record for that close), entries are matched by URL, index at close and removal order. Tabs Chrome no longer remembers (it keeps the last 25), and tabs it refuses to restore, are reopened by URL in their window, position and group. Tabs that come back neither way are reported; the record keeps just those (so they can be tried again) and is cleared once everything is back, so a close is never undone twice.

**Undo for a right-click close.** The menu has nowhere to show a button, so the popup offers it: opened within a minute (`UNDO_OFFER_MS`) of a menu close that hasn't been undone, it shows that close's undo toast ("Closed 3 duplicates (tab menu) · Undo"). Chosen over a notification (needs the `notifications` permission, and outlives the moment) and over nothing (⇧⌘T brings tabs back one at a time). Popup closes aren't offered again: their toast already had the Undo.

## Safety rules

Checked as fast-check properties (`core/duplicates.test.ts`, `core/tab-menu.test.ts`, `core/close-record.test.ts`, `ui/update.test.ts`, `ui/close-recheck.test.ts`, `ui/chrome-menu.test.ts`, `ui/chrome-close.test.ts`, `ui/chrome-restore.test.ts`), each with a mutation check (remove the guard, watch the property fail):

Rules 1, 2, 3 and 6 are about bulk and menu closes. A single close the user picked closes that tab.

1. The active tab of any window is never closed by duplicate cleanup or by either tab menu item. The popup's other bulk closes (search results, a site, a selection, a window: `focusedOnly`) never close the tab being looked at, the active tab of the focused window; the active tabs of other windows close like any tab. If Chrome can't say which window is focused, every window's active tab stays.
2. A tab playing audio is never closed.
3. A tab in a split view is never closed; moving one half moves both.
4. Every duplicate set keeps at least one tab: whatever the user flips in review, and on Chrome's state when the close runs.
5. Only real duplicates (same key under the chosen matching) are closed.
6. Protected tabs (pinned, grouped, per settings) are never closed by bulk actions.
7. The tab menu never closes the tab that was right-clicked.
8. Every bulk or menu close rechecks protection on Chrome's current state right before removing. A single close rechecks only that the tab is still there.
9. Undo brings every closed tab back at most once, from its own session entry while Chrome remembers it, otherwise reopened by URL; tabs it can't bring back are reported, never counted as restored.

## Performance

Budget: interactions within a frame at 2,000 tabs (`npm run perf` times the pure paths; measurements in [v3-status.md](v3-status.md#301-measurements)). What keeps it there: `deriveModel` is memoized per state, and states that differ only in the cursor share a model; `morph` skips unchanged keyed elements; a cursor-only change (hover, ↑↓) patches two rows instead of rendering (`app.ts`); a change to the frame alone (a toast, focus, the help panel) shares the last model's `screen`, and `renderPopup` puts a stand-in (`data-morph-same`) where the list is, so no row is built; search draws the first 150 results; list rows use `content-visibility`.

The budget is a target, not a guarantee. In the last full set of Chrome timings (3.0.1, Chrome 158, before later speed-ups), ↓ met it at 2,000 tabs on a fast machine (7.6 ms median), typing didn't (28 ms), and nothing did with the CPU slowed 4×. The pure paths fit it at every size `npm run perf` covers. Newer measurements are in v3-status.md, each with its date.

## Chrome

Minimum Chrome 157 (`minimum_chrome_version`), so no feature detection: `splitViewId` (140), the `"tab"` context menu (150), `runtime.onExtensionLoaded` (157). Permissions: `tabs`, `storage`, `sessions`, `tabGroups`, `contextMenus`; no host permissions.

## Service worker

Chrome stops the worker when it is idle, and every wake runs `worker.ts` again, so its listeners are registered at the top level.

- **Badge** (`ui/chrome-badge.ts`): a recount 300 ms after the last change that can alter the count: a tab opened, closed, replaced, attached, detached or made current, or its URL, pinned, audible or group state changed; also a settings change and each wake. Only what differs from the badge on the toolbar is written.
- **Tab menu**: Chrome keeps menu items, so they are removed and made again on `onInstalled` and `onExtensionLoaded`.
- **Closes and undo**: see above.

## Themes, fonts and the logo

`applyTheme` (`ui/theme.ts`) puts `data-theme` on the page, and `data-variant` when a day-and-night theme is held on one look; the CSS does the rest. `resolveTheme` turns `system` into Daylight or Graphite, and `followSystemTheme` applies it again when the OS switches. How to add one: [creating-themes.md](creating-themes.md).

A theme's CSS can also ask the code for something through custom properties: `--screen-door: iris` for a door between screens (review in `app.ts`, picking the theme in `options/main.ts`), and `--ico-pixels` for the 8-bit logo.

The logo is a 3D icosahedron: geometry, turning and pixel drawing in `ui/icosahedron.ts`, the flat SVG in `ui/logo-svg.ts`. In the popup it is marked `data-morph-keep`, so a render leaves it to the code that turns it. A `MutationObserver` on `data-theme` and `data-variant` redraws it when the theme changes.

Fonts come from `@fontsource` packages and ship with the extension: Manrope (`tokens.css`) and, for Missing Link, VT323 (`theme-missing-link.css`). The files in `src/assets/fonts/` are not used and don't ship.

## Settings

The settings page is `mountSettings` (`ui/settings-page.ts`); it saves each change at once. An open popup takes the theme and the duplicate rules live. `view` and `scope` are where the popup starts, so they apply the next time it opens.

Everything ATO stores:

| Where | Key | What |
| --- | --- | --- |
| `chrome.storage.sync` | `settings` | the settings below |
| `chrome.storage.sync` | 2.x's flat keys (`LEGACY_KEYS`) | read until `settings` exists, never written |
| `chrome.storage.session` | `ato:lastClose` | the last close, for undo |

`chrome.storage.sync`, one key, `settings`. Defined in `core/settings.ts` (`Settings`, `DEFAULT_SETTINGS`, `CHOICES`); `readSettings` validates whatever is stored, field by field. On first run after 2.x, its flat keys are carried over once (`fromLegacy`) and left in place.

| Key | Values (default first) | Used by |
| --- | --- | --- |
| `keep` | `oldest`, `newest`, `loaded` | planner and close recheck: which unprotected copy stays. Loaded keeps the oldest loaded copy, or the oldest if all are unloaded. |
| `match` | `exact`, `ignoreHash`, `ignoreQuery`, `ignoreBoth` | `duplicateKey`: what counts as the same page |
| `protectPinned` | `true`, `false` | planner, bulk closes |
| `protectGroups` | `true`, `false` | planner, bulk closes |
| `view` | `tabs`, `sites`, `windows` | where the popup opens |
| `scope` | `all`, `current` | which windows the popup starts on (search always covers all) |
| `theme` | `system` or one of the themes in `THEMES` | popup, settings page |
| `themeLook` | `auto`, `day`, `night` | a day-and-night theme's look (`data-variant`) |
| `badge` | `duplicates`, `all`, `off` | worker |
| `badgeColor` | `#dc2626` … (`BADGE_COLORS`) | worker |
