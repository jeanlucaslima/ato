# Releasing

The chores before, during and after a release, in order. Written after 3.3.0 was tagged 21 minutes after Missing Link landed, before its checklist pass: what a few minutes of real use then found (a heart that slid, arrows that promised scrolling, a button label that vanished on hover, a logo that read as a nugget) would have been caught by the steps below.

**Who decides.** A release happens only when the owner says "release" for this version. A plan that ends in "release" is not a go. Until then, work stays local on `main` or a branch: no push, no tag, no GitHub release. The Chrome Web Store upload is always the owner's.

**Dogfood before the store.** A version reaches the Chrome Web Store only after the owner has used that exact build as their own ATO for a while. The GitHub release comes first and is the build to live with; the store upload follows once it has held up in daily use. Anything found meanwhile ships as the next patch, and the store gets that one instead.

## What kind of release

| | Patch (3.3.1) | Minor (3.4.0) | Major (4.0.0) |
| --- | --- | --- | --- |
| **What it is** | Fixes only, nothing new to see | Anything new a user can see: a feature, a theme, a setting | Anything an existing user has to accept or lose: a new permission or permission warning, a higher minimum Chrome, a stored setting removed or renamed, a feature removed |
| 1. Freeze | ✓ | ✓ | ✓, and a longer soak (a few days of real use) |
| 2. Review as a user | What the fixes touch | Everything new, plus the [theme checklist](theme-checklist.md) for a new or changed theme | Everything |
| 3. Checks | ✓ | ✓ | ✓, plus [the upgrade test](#upgrade-test) |
| 4. Words and pictures | Release notes | Notes, README, store listing, screenshots, last `isNew` | All of minor, plus [the major-release items](#major-releases) |
| 5. Version commit | ✓ | ✓ | ✓ |
| 6. Ship | ✓ | ✓ | ✓, and expect a longer store review |
| 7. After | ✓ | ✓ | ✓, and watch the reviews and issues for a week |

A release that adds a permission is major for users even if the code change is small: Chrome turns the extension off on update until each user approves it.

## 1. Freeze

- Pick the commit that is the release. Everything after it waits for the next version.
- Stop adding features. The last stretch before a release is for checking and fixing, not for one more thing (3.3.0's tag was followed by four features between 12:45 and 12:59).
- **The gate:** the review below is done in a separate sitting from the last feature, at least the next day for a minor or major release, and recorded: say in the version commit's body or the release notes what was walked and where (gallery, real extension, which looks). No record, no release.

## 2. Review it as a user

In the gallery (`npm run dev`), for everything the release touches:

- Every fixture that shows the change, in every theme it affects. For a theme: every fixture in every look, against [the theme checklist](theme-checklist.md).
- The keyboard: the cursor on every kind of row, Enter, Delete, `?`, Escape.
- Hover on everything inside a highlighted row.
- Reduced motion on (System Settings → Accessibility → Display → Reduce motion), and walk it again.
- Copy: does each label say what happens, in words a user knows? ("This window" on a settings page in a tab was ambiguous.)
- Hints: every arrow, badge and blink promises something. Make sure it happens.

Then in the real extension, because the gallery isn't Chrome:

- `npm run build`, reload "ATO 3 (dev)" in `chrome://extensions`.
- The popup at its real size with your real tabs; the settings page in a tab; the right-click menu; a close and its undo; the badge.
- Any setting the release adds, changed and read back after reopening.
- A day with it if the change is big. Most of what 3.3.0 missed showed up in minutes of real use.

## 3. Checks

Each must exit 0; check the exit codes, a pipe can hide a failure.

```bash
npx tsc --noEmit
npm test
npm run perf          # when derive, update, the planner or a theme's effects changed
npm run build:store   # the store manifest builds
```

### Upgrade test

For a release that changes settings, permissions or storage (always for a major one): load the previous release's build, set non-default values for every setting, then load the new build over it (same extension, "Update" in `chrome://extensions`) and check each value survived, and that a permission prompt, if any, says what the notes say.

## 4. The words and pictures

- **Release notes**: `docs/release-notes/<version>.md`. A one-line summary, then sections by area, written for users (what changed for them, not how), and the "Installing" section. Copy the shape of the last one.
- **README**: features, the theme count, screenshots and their alt text. Retake a screenshot when what it shows changed (`docs/screenshots/themes.png` predates Missing Link).
- **Store listing** (`docs/STORE_LISTING.md`): the description's counts and "what's new" lines, the store images, the justification of any new permission, and its "Assets checklist", reset for this version.
- **Privacy policy** (`PRIVACY.md`, the canonical copy; the copy on the website must match), if what ATO reads or stores changed.
- **`isNew`**: remove the flag from the last release's new theme (`THEME_INFO` in `src/ui/theme.ts`), and move the tests that check it (see [Creating a theme, step 4](creating-themes.md#4-register-it)).
- **Docs that record decisions**: `docs/v3-status.md` when scope or a decision changed; `docs/architecture.md` when how things fit together changed; the theme guide and checklist when a theme taught something.

## Major releases

On top of everything above:

- **New permissions.** Chrome disables ATO on update until each user approves the new warning; some never do. Before adding one, check it against the "no host permissions" rule in `AGENTS.md`. Then: its justification in `docs/STORE_LISTING.md`, a line in the store description and the release notes saying what it's for and that Chrome will ask, as 3.1.1 did for `tabGroups` ("Updating from 1.9.1" in its notes, the "Permission note" in the listing).
- **A higher minimum Chrome.** Users on an older Chrome silently stay on the old version, with no message. Change `minimum_chrome_version` in `src/manifest.json` and every place that states it: `README.md`, `docs/STORE_LISTING.md`, `AGENTS.md`, the "Installing" section of the notes.
- **Settings migration.** `readSettings` (`src/core/settings.ts`) silently resets any value it doesn't know to its default, so a renamed or removed value is lost unless mapped:
  - a renamed theme id gets an entry in `THEME_ALIASES`;
  - a renamed or removed key gets a mapping in `readSettings`, and a test;
  - 2.x settings (`fromLegacy`, `LEGACY_KEYS`) keep importing, or are retired on purpose and said so in the notes.
  
  Settings sync across machines (`chrome.storage.sync`): an older ATO on another machine reads the new value, doesn't know it, falls back to the default and can write that back. Prefer adding values over changing what old ones mean. Run [the upgrade test](#upgrade-test).
- **The store.** Review takes longer, especially with new permissions. There is no rollback: a bad release is fixed by a higher version. Revisit the five 1280×800 screenshots, the single-purpose statement and the data-usage disclosure. Record which version is live in the store (`docs/v3-status.md`).
- **Removed features**: say so in the notes, with what to use instead.

## 5. The version commit

One commit, `chore: <version>`, with:

- the version in `src/manifest.json` and `package.json` (and `package-lock.json`, which `npm install` updates);
- the release notes;
- in its body, the review record from step 1.

## 6. Ship (only on the owner's word)

1. The working tree is clean and at the release commit (`git status` shows nothing): `npm run zip` builds whatever is on disk, not the commit.
2. `main` fast-forwards to the release commit and is pushed. No PR.
3. Tag `v<version>` on that commit and push the tag.
4. `npm run zip` → `ato-v<version>.zip` (the store build: "ATO", ⌘U). It leaves the store build in `dist/`; run `npm run build` afterwards, or the dev copy loaded from `dist/` becomes "ATO" on reload.
5. A GitHub release for the tag, titled `ATO <version>`, with the release notes as its body and the zip attached. It can wait as a draft; publishing it is part of the release.
6. The owner uploads the zip to the Chrome Web Store and checks the listing text and images there.

**A pushed tag never moves**, with one exception. If something is found after the tag is pushed, the fix ships as the next patch version. The exception is a version that was never published anywhere: its GitHub release is still a draft with no downloads, and it was never uploaded to the store. The owner may re-cut it: move the tag to the new release commit, force-push the tag, rebuild the zip and replace the draft's asset and notes. 3.3.0 was re-cut this way on 2026-11-29, after it had been tagged before Missing Link was finished.

## 7. After

- Dogfood it (see "Who decides") before the store upload. Check the shipped build, not the dev copy: unzip `ato-v<version>.zip` into a folder and load that folder unpacked (it is named "ATO" with ⌘U, like the store copy, so disable the store copy while you try it), or update from the store when it's approved.
- Note anything the release taught here or in the theme checklist.
- Start the next version's notes as fixes land, so step 4 is a review, not a rewrite.
