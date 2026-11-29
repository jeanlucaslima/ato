# Releasing

The chores before, during and after a release, in order. Written after 3.3.0 was tagged 21 minutes after Missing Link landed, before its checklist pass: what a few minutes of real use then found (a heart that slid, arrows that promised scrolling, a button label that vanished on hover, a logo that read as a nugget) would have been caught by the steps below.

**Who decides.** A release happens only when the owner says "release" for this version. A plan that ends in "release" is not a go. Until then, work stays local on `main` or a branch: no push, no tag, no GitHub release. The Chrome Web Store upload is always the owner's.

## 1. Freeze

- Pick the commit that is the release. Everything after it waits for the next version.
- Stop adding features. The last stretch before a release is for checking and fixing, not for one more thing (after 3.3.0's tag, four features followed in fifteen minutes).
- Leave time between the last feature and the release: a review the same hour misses what the next morning finds.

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

## 4. The words and pictures

- **Release notes**: `docs/release-notes/<version>.md`. A one-line summary, then sections by area, written for users (what changed for them, not how), and the "Installing" section. Copy the shape of the last one.
- **README**: features, the theme count, screenshots and their alt text. Retake a screenshot when what it shows changed (`docs/screenshots/themes.png` predates Missing Link).
- **Store listing** (`docs/STORE_LISTING.md`): the description's counts and "what's new" lines, the store images, and the justification of any new permission.
- **Privacy policy**, if what ATO reads or stores changed.
- **`isNew`**: remove the flag from the last release's new theme (`THEME_INFO` in `src/ui/theme.ts`), and the tests that count it.
- **Docs that record decisions**: `docs/v3-status.md` when scope or a decision changed; `docs/architecture.md` when how things fit together changed; the theme guide and checklist when a theme taught something.

## 5. The version commit

One commit, `chore: <version>`, with:

- the version in `src/manifest.json` and `package.json` (and `package-lock.json`, which `npm install` updates);
- the release notes.

Semantic versions: a patch (3.3.1) for fixes only, a minor (3.4.0) for anything new a user can see.

## 6. Ship (only on the owner's word)

1. `main` fast-forwards to the release commit and is pushed. No PR.
2. Tag `v<version>` on that commit and push the tag.
3. `npm run zip` → `ato-v<version>.zip` (the store build: "ATO", ⌘U).
4. A GitHub release for the tag, titled `ATO <version>`, with the release notes as its body and the zip attached. It can wait as a draft; publishing it is part of the release.
5. The owner uploads the zip to the Chrome Web Store and checks the listing text and images there.

## 7. After

- Install the zip as an unpacked extension once, or update from the store when it's approved, and open it: the shipped thing works, not just the dev copy.
- Note anything the release taught here or in the theme checklist.
- Start the next version's notes as fixes land, so step 4 is a review, not a rewrite.
