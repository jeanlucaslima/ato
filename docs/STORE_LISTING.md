# Chrome Web Store Listing

The text for ATO's Chrome Web Store listing. Edit it here first, then paste each field into the Developer Dashboard.

The name and the short summary are not dashboard fields: the store reads them from `name` and `description` in `src/manifest.json`, so they change only with a new build. Keep the two blocks below identical to the manifest.

## Name (max 75 chars; from the manifest's `name`)

```
ATO - Advanced Tab Organizer
```

## Short summary (max 132 chars; from the manifest's `description`; shown in search results)

```
Close duplicate tabs safely, see every window at a glance, and find any tab fast. Keyboard-first. No tracking, nothing collected.
```

## Detailed description

```
Same page open in five tabs? ATO closes the extra copies and leaves the tabs you care about alone. It also maps every window and finds any tab as fast as you can type, all from one keyboard-first popup. No tracking. Nothing collected.

Open it with Cmd+U (Mac) or Ctrl+U (Windows/Linux), or click the toolbar icon. The badge keeps count of your duplicates.

━━━ CLOSE DUPLICATES, NOT YOUR WORK ━━━
• One bar shows how many extra copies are open. "Close N" clears them. "Review" shows each page with its copies, which one stays, and why.
• Cleanup never closes the tab you're on in each window, a tab playing sound, or a tab in a split view. Pinned tabs and grouped tabs are protected too, unless you turn that off in settings.
• No silent leftovers. When a close leaves tabs open, ATO tells you why: "Closed 5 tabs · kept the current tab, 1 playing, 2 pinned".
• Disagree with a pick? Flip any copy between keep and close. Close one page's copies, or all of them at once.
• You decide what "the same page" means: match the whole URL, or ignore the #hash, the ?query, or both.
• Changed your mind? Undo brings everything back, however many tabs you closed.
• Right-click any tab to close its duplicates, or the other tabs from its site.

━━━ SEE EVERYTHING, MOVE ANYTHING ━━━
• Tabs: every tab, sorted by recency, title, site, or number of copies.
• Sites: each site with its tabs. Close, unload, or move a whole site to its own window.
• Windows: a map of each window's tab strip, tab groups included. Merge a window into this one, focus it, or close it.
• Now playing: the tabs making sound, with mute.
• Unload tabs you're not using to free memory without closing them. They stay in the tab strip.

━━━ HANDS ON THE KEYBOARD ━━━
• The popup opens with search already focused. Type to search titles and URLs across every window, then arrows and Enter to jump.
• While you're typing, letter keys type. So Cmd+D (Ctrl+D) reviews duplicates, and Cmd+Delete (Ctrl+Backspace) closes the highlighted tab or all the results.
• With search empty, press ↓ to step into the list, where single keys do the work: Delete closes, U unloads, S switches views, X selects several, Cmd+Z (Ctrl+Z) undoes.
• Press ? to see every shortcut.

━━━ MAKE IT YOURS ━━━
Fourteen themes, in light, dark, and true black.

• Missing Link turns your tab list into a pixel adventure: a grassy overworld by day, a torch-lit stone dungeon by night, with 8-bit sprites drawn for ATO and a settings page that opens like a title screen. Follow your OS, or lock it to Day or Night. Reduced motion turns its animation off.
• Thirteen more, from quiet to loud: Graphite, Daylight, Paper, Onyx, Cyber, Neon, Poster, Riso, Nebula, Ember, Lagoon, Sakura, Dune.
• Or leave it on System (the default), which follows your OS: Daylight in light mode, Graphite in dark.

You choose which copy to keep, what counts as the same page, what's protected, which view opens first, and what the badge shows. Settings from earlier versions carry over.

━━━ PRIVATE BY DESIGN ━━━
• No analytics, no tracking, no backend.
• ATO reads your tabs inside your browser. It never collects, sends, or sells your data.
• Favicons are shown from the addresses Chrome provides; your browser loads them the same way it does for the tab strip.
• Settings sync through your own Chrome account, if you have sync on.
• Your last close is kept for Undo in session storage, which Chrome clears when the browser closes.
• Open source. Read every line: https://github.com/jeanlucaslima/ato

Requires Chrome 157 or newer. Change the shortcut any time at chrome://extensions/shortcuts.
```

## What's new in 3.3.1

The store has no per-version field. Use this for the GitHub release body, and paste it into the detailed description above "Open source:" for a release or two, so users updating from 3.2.0 see what changed — the new theme especially. The plainer canonical notes are in [`release-notes/3.3.1.md`](release-notes/3.3.1.md); this is the punchier store cut.

```
WHAT'S NEW IN 3.3.1
A fourteenth theme, and a faster, tidier ATO underneath it.

New theme: Missing Link
• A pixel adventure for your tabs: a grassy overworld by day, a torch-lit stone dungeon by night.
• 8-bit sprites drawn for ATO, and a settings page that opens like a title screen.
• Day or night, your call: choose System, Day or Night to follow your OS or lock one look.
• Prefer things still? Reduced motion turns its animation off.

Every theme, polished
• The keyboard cursor on the duplicates bar now shows in every theme. It used to vanish in Cyber and Riso.
• The shortcuts panel reads as two clean columns.
• The settings icon is a real gear.

Faster
• The popup opens quicker.
• Typing, the keyboard cursor, hover and scrolling stay smooth with thousands of tabs.

Fixed
• High-contrast mode (Windows forced colours) shows the keyboard cursor, row frames and controls again.
• "Show all themes" now opens for a theme with day and night looks.
• Closing a site no longer makes the list jump, and removing a row no longer nudges its neighbours.
• Typing in search no longer replays the list's slide-in.
```

## New in ATO 3

The store has no field for this, and it is the first store release of ATO 3: the people reading it are on 1.9.1. Paste it into the detailed description, above "Open source:". Take it out once most users have updated, a release or two later.

```
━━━━━━━━━━━━━━━━━━━━
NEW IN ATO 3
━━━━━━━━━━━━━━━━━━━━

ATO 3 is a ground-up rewrite of ATO 1.9.

• Review before you close: each page with its copies, which one stays, and why. Flip any copy between keep and close.
• Sites and Windows views: close, unload or move a whole site; merge, focus or close a window.
• Undo brings back any number of closed tabs.
• Unload tabs to free memory without closing them.
• A key for everything, and search across every window as you type.
• Right-click a tab to close its duplicates, or the other tabs from its site.
• Fourteen themes, plus System, the default, which follows your OS.
• Your settings carry over. Tabs in a group are now protected by default; you can change that in settings.

One new permission: when ATO updates, Chrome turns it off until you approve "View and manage your tab groups". ATO uses it to show your tab groups in the Windows view and to keep a group together when you merge windows.
```

## Screenshot captions

The store shows screenshots without captions, so these are the text to set into
each 1280×800 image, in order. The store takes up to five; the five in
`docs/screenshots/store/` follow this table.

| # | Shows | Caption |
| --- | --- | --- |
| 1 | Tabs with the duplicates bar, Daylight (`daylight-tabs.png`) | **Close duplicate tabs, safely.** See how many duplicates are open, and close them in one go. The tab you’re on, playing and pinned tabs stay. |
| 2 | Duplicate review, Daylight (`review.png`) | **Review before you close.** Which copy stays, which close, and why. Flip any copy, then close the rest. |
| 3 | Windows, Paper, beside Sites, Nebula (`windows.png`, `sites.png`) | **Every window at a glance.** Every window as a map of its tabs. Merge, focus or close a window, or a whole site. |
| 4 | Search with matches highlighted, Graphite (the gallery's Search screen) | **Find any tab.** Type to find any tab in any window, matches highlighted. Everything has a key. |
| 5 | The theme picker (`themes.png`) | **Fourteen themes.** Light, dark and true black, or follow your system. |

Alt text for the repo's own shots in `docs/screenshots/`:

- `cyber-tabs.png`: ATO in the Cyber theme: search, the duplicates bar, Now playing and the tab list, on a neon grid.
- `riso-tabs.png`: The tab list in Riso: two fluorescent inks a touch off register, on grained paper.
- `graphite-tabs.png`: The tab list in Graphite, the dark half of System.
- `daylight-tabs.png`: The tab list in Daylight, the light half of System: the current tab, copies and audio each have their own mark.
- `review.png`: Duplicate review in Daylight: each page with its copies, keep or close on each, and the reason a copy stays.
- `sites.png`: Sites view in Nebula: a site opened to show its tabs, with Unload, Move and Close for the whole site.
- `windows.png`: Windows view in Paper: each window with a dot map of its tab strip, tab groups outlined, and Focus, Merge and Close.
- `themes.png`: The settings page's theme picker: System and the fourteen themes, each as a miniature popup in its own colours.

## Supporting dashboard fields

- **Category:** Functionality & UI
- **Language:** English

### Single purpose (required)

```
ATO helps users find and close duplicate browser tabs, and search, sort and manage their open tabs and windows, from one popup.
```

### Remote code use (required)

Select **"No, I am not using remote code."** All JavaScript is bundled in the
package; nothing is fetched or evaluated at runtime. Favicons loaded from
`tab.favIconUrl` are images, not code.

### Permission justifications

`tabGroups` and `contextMenus` were added in the ATO 3 store release (live since 3.2.0). 3.3.1 adds no permission, so the dashboard asks for nothing new; the justifications below already stand on the listing.

| Permission | Justification |
| --- | --- |
| `tabs` | Read tab titles and URLs (including local `file://` pages) to detect duplicates, search tabs and list them by site and window; close, move, mute and unload tabs on request. |
| `storage` | Save the user's settings (theme, matching, badge options, protections) in sync storage. Keep a record of the last close (the closed tabs' URLs and titles) in session storage, so Undo still works after the popup closes. Chrome clears that record when the browser closes. |
| `sessions` | Restore closed tabs for Undo. |
| `tabGroups` | Read tab group names, colours and collapsed state to draw groups in the Windows view, and move a whole group when the user merges one window into another. ATO does not create, rename or recolour groups. |
| `contextMenus` | Add "Close duplicates of this tab" and "Close other tabs from this site" to the tab right-click menu. |

No host permissions are requested: the `tabs` permission alone exposes tab URLs,
and favicons load as plain `<img>` from `tab.favIconUrl`.

### Data usage disclosure

Select **"This item does not collect or use user data."** Then certify:
- Does **not** sell or transfer user data to third parties (outside approved use cases).
- Does **not** use or transfer data for purposes unrelated to the item's single purpose.
- Does **not** use or transfer data to determine creditworthiness or for lending.

All true: ATO has no analytics, tracking or backend, and it sends tab data nowhere. Favicons are loaded by the browser from the addresses Chrome provides, as on the tab strip. Settings are synced by Chrome through the user's own account, if sync is on.

### Privacy policy URL

```
https://www.jeanlucas.me/en/projects/ato/privacy
```

Portuguese: `https://www.jeanlucas.me/pt/projetos/ato/privacidade`. Canonical source: [`PRIVACY.md`](../PRIVACY.md) in this repo; the site's page (in the jeanlucas.me repo) must say the same, so update both together. The bare `jeanlucas.me` redirects to `www`, but `www` is the site's canonical host.

### Homepage and support URLs

- **Homepage:** `https://www.jeanlucas.me/en/projects/ato`
- **Support:** `https://github.com/jeanlucaslima/ato/issues`
- **Official URL:** empty (needs a Search Console–verified site).

## Assets checklist

For 3.3.1. The store is on **3.2.0** (uploaded 2026-11-29, ~9 users): ATO 3 first reached the store as 3.2.0, not 1.9.1, so this is an incremental update. Updating from 3.2.0 adds no new permission, so Chrome does not disable ATO for those users; only anyone still on 1.9.1 gets the `tabGroups` warning below.

- [x] Icon: 128×128 (`src/assets/icons/icon128.png`)
- [x] Manifest: `name`, `description` and `action.default_title` match this file; version 3.3.1 in `src/manifest.json` and `package.json`
- [x] Screenshots, 1280×800: `docs/screenshots/store/screenshot-1-1280x800.png` to `-5-`, in the order of [Screenshot captions](#screenshot-captions), each with its caption set into the image (unchanged this release)
- [ ] Small promo tile 440×280 (optional)
- [x] Package: `npm run zip` → `ato-v3.3.1.zip`
- [ ] Detailed description pasted above "Open source:". The live store still reads "Thirteen themes"; 3.3.1 updates it to the "Fourteen themes … Missing Link" copy above. The [New in ATO 3](#new-in-ato-3) block is already live from 3.2.0 — keep it while 1.9.1 users remain, or drop it (owner's call).
- [ ] Privacy policy at the URL above matches `PRIVACY.md` (unchanged this release)
- [ ] Permission note: only for anyone updating from 1.9.1 — `tabGroups` adds the warning "View and manage your tab groups", so Chrome turns ATO off until they approve it. Users already on 3.2.0 approved it when they updated to 3.x.
