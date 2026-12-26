# Group by site (`publicSuffix`)

Plan for [#85](https://github.com/jeanlucaslima/ato/issues/85): group tabs by their **registrable domain** so `mail.google.com`, `docs.google.com` and `www.google.com` fall under one `google.com`, using `chrome.publicSuffix.getDomain()` (Chrome 153+). Background: [v3-chrome-features-plan.md](v3-chrome-features-plan.md) step 5 and [chrome-150-plus-features.md](chrome-150-plus-features.md).

## 0. The blocker — read before building

`publicSuffix` is a **new permission**, and it is **unverified whether it shows an install warning**.

- If it **does** warn: adding it is a **major release** — Chrome turns ATO off on update until each user approves the new warning (see [releasing.md](releasing.md), "Major releases"), and some users never do.
- If it **does not** warn: this can ride a normal **minor** release.

**Do this first, before any UI work:** add `"publicSuffix"` to a throwaway build's `permissions`, load it unpacked in `chrome://extensions`, and read whether a warning appears on install and on update. Record the answer in this file. Everything below assumes it is acceptable.

## 1. How "site" works today

- `domainOf(url)` strips a leading `www.` only — `mail.google.com` and `docs.google.com` stay separate (`src/core/tabs.ts:7`).
- `siteOf(tab)` memoises `domainOf` per tab in a `WeakMap` (`src/core/tabs.ts:19`) — every keystroke asks every tab for its site, so this stays cheap.
- Callers:
  - **Sites view** grouping, `siteGroups` (`src/ui/derive.ts:80`); sort and `siteCount` (`derive.ts`).
  - **Site filter** when a site is opened (`src/ui/update.ts:155`).
  - **Search** "site" field (`src/core/search.ts:131`).
  - **"Close other tabs from this site"** menu (`src/core/tab-menu.ts:19`, `src/ui/chrome-menu.ts:30`).
- **Duplicate detection is unaffected:** `duplicateKey` matches on the full URL, not `siteOf`.

## 2. Design principle — keep `core/` pure

`core/` must not call `chrome.*`. Inject the site resolver:

- Add a `siteKey(host: string) => string` seam. In the extension it wraps `publicSuffix.getDomain(host, { encoding: 'display' })`, resolved in a `ui/chrome-*.ts` adapter and threaded in through the model/snapshot path (same way other Chrome facts reach `derive`).
- In tests and the gallery, `siteKey` uses a small fixed suffix table (`com`, `co.uk`, `github.io`, …), so `core/` and `derive` stay testable with no Chrome.
- Keep the `WeakMap` memoisation pattern.

## 3. Two notions of "site" — choose deliberately

| Use | Best key | Why |
|---|---|---|
| **Sites view**, search | registrable domain (`google.com`) | Collapses `mail` / `docs` / `drive` into one site — the whole point. |
| **"Close other tabs from this site"** | host (`mail.google.com`) | Right-clicking `mail.` must **not** close `docs.`. |

**Recommendation:** the Sites view and search group by registrable domain; the close-by-site menu stays at the host level. Do **not** globally replace `siteOf` — keep `domainOf` (host) for the menu and add a registrable-domain resolver for grouping.

## 4. Sites view — one level or two

- **Option A — one level, by registrable domain.** Smallest change: `siteGroups` keys on the registrable domain. `mail` / `docs` / `drive` become one `google.com` group; expanding shows all their tabs. Lowest risk, ships fastest.
- **Option B — two levels (the step-5 vision).** `google.com → mail / docs / drive → tabs`. Nicer for busy domains, but `SiteGroup` gains sub-groups, `ui.expanded` keys two levels, and `update.ts`'s site filter must handle both. If a domain has a single subdomain, don't show the extra level.

**Recommendation: ship Option A first**, add Option B later if users ask. The rest of this plan is Option A.

## 5. Changes (Option A)

- `src/core/tabs.ts`: keep `domainOf`/`siteOf` (host) for the menu; add a registrable-domain path that takes an injected `siteKey`, memoised per tab like `siteOf`.
- `src/ui/derive.ts`: `siteGroups` (and the `siteCount` in the review/tabs summaries) group by the registrable-domain resolver instead of `siteOf`.
- `src/ui/update.ts:155`: the "tabs of the opened site" filter matches the same registrable-domain key.
- The resolver seam: a `ui/chrome-*.ts` wrapper around `publicSuffix.getDomain`; the gallery/tests pass the table-backed version.
- `src/core/tab-menu.ts` / `src/ui/chrome-menu.ts`: **unchanged** (stay host-scoped).
- `src/manifest.json`: add `"publicSuffix"` to `permissions`.

## 6. Tests

- **core:** `siteKey` with the fixed table — `google.com` from `mail`/`docs`/`www`; `bbc.co.uk` from `www.bbc.co.uk`; empty/invalid host → `''` (grouped as "Other").
- **derive:** subdomains of one registrable domain land in one Sites group; sorting and `siteCount` still hold.
- **menu (unchanged):** a property/unit test that "close other tabs from this site" stays host-scoped — right-clicking `mail.google.com` never selects `docs.google.com`.
- **gallery:** a fixture with several subdomains of one domain, plus a `co.uk` site.

## 7. Words and pictures (if it ships)

- Store listing: the Sites bullet already says "each site with its tabs" — add that subdomains of one site now group together. Justify `publicSuffix` in [STORE_LISTING.md](STORE_LISTING.md) permission table.
- If the permission warns: the major-release items — store description + release-notes line saying Chrome will ask, and the upgrade test.

## 8. Open questions

1. **Does `publicSuffix` show an install warning?** (§0 — gating.)
2. One-level (A) vs two-level (B) — ship A first? (Recommended yes.)
3. Should the menu *also* offer "Close all tabs from google.com" (registrable) as a second item, or stay host-only?
4. Search's "site" field: match registrable domain, host, or both?
5. `getDomain` `encoding`: `'display'` (readable IDNs) vs punycode — pick `'display'` for grouping labels.

## 9. Order

1. Verify the permission warning (§0); record it here.
2. Add the `siteKey` seam + the table-backed test resolver; core tests.
3. Switch `siteGroups` / site filter to the resolver (Option A); derive tests; a gallery fixture.
4. Add the `publicSuffix` permission + justification.
5. Bundle into the next minor or major release per §0.
