/**
 * View model for the popup: everything the UI needs to render, nothing more.
 * Rendering is a pure function of this model (see `renderPopup`). The live
 * popup derives it from browser state + UI state (see `derive.ts`).
 */

/** Half-open `[start, end)` character range to highlight. */
export type Range = readonly [start: number, end: number];

/** Stable key for whatever the keyboard cursor is on. */
export type ItemKey = `tab:${number}` | `site:${string}` | `copy:${number}` | `set:${string}` | `win:${number}` | 'dupes' | `play:${number}`;

/** Playing tabs that get a row in Now playing; the rest are counted. */
export const PLAYING_ROWS = 2;

export interface TabRow {
  id: number;
  title: string;
  /** Secondary line: the domain while browsing, the full URL in search results. */
  detail: string;
  domain: string;
  favIconUrl?: string;
  current?: boolean;
  pinned?: boolean;
  audible?: boolean;
  muted?: boolean;
  /** Discarded by the browser or by ATO; still in the tab strip. */
  unloaded?: boolean;
  /** Number of copies when this tab is part of a duplicate set (≥ 2). */
  copies?: number;
  /** Short relative time since last access, e.g. `"12m"`. */
  age?: string;
  /** Animating out; about to be closed. */
  closing?: boolean;
  titleMatches?: readonly Range[];
  detailMatches?: readonly Range[];
}

export interface SiteGroup {
  domain: string;
  favIconUrl?: string;
  tabs: TabRow[];
  expanded: boolean;
  /** Every tab in it is closing: the whole site folds away with them. */
  closing: boolean;
}

import type { GroupColor } from '../core/types';

/** One tab in a window's tab map: a dot, coloured by its site. */
export interface TabDot {
  id: number;
  domain: string;
  title: string;
  current?: boolean;
  /** An extra copy: what duplicate cleanup would close. */
  duplicate?: boolean;
  playing?: boolean;
  unloaded?: boolean;
  pinned?: boolean;
}

export interface GroupLabel {
  id: number;
  title: string;
  color: GroupColor;
  collapsed: boolean;
}

/** A stretch of a window's tab strip: one tab group, or the ungrouped tabs between groups. */
export interface WindowRun {
  group?: GroupLabel;
  dots: TabDot[];
  tabs: TabRow[];
}

export interface WindowGroup {
  id: number;
  /** "Window 1, 2…" in id order, as people count them. */
  n: number;
  /** The window the popup was opened from. */
  current: boolean;
  tabCount: number;
  siteCount: number;
  groupCount: number;
  /** Extra copies in this window: what cleanup would close here. */
  duplicates: number;
  /** Tabs its Close would close: unprotected and not already closing. */
  closable: number;
  /** Tabs its Close leaves open (current, playing, split, pinned/grouped per policy). */
  protectedCount: number;
  playing: boolean;
  /** Since its most recently used tab. */
  lastUsed: string;
  expanded: boolean;
  /** The tab strip in order. */
  runs: WindowRun[];
}

import type { DuplicatePolicy, KeepReason } from '../core/duplicates';

export type { KeepReason };

export type CopyVerdict =
  | { action: 'keep'; reason: KeepReason }
  | { action: 'close'; age: string };

export interface DuplicateCopy {
  tabId: number;
  /** The copy as a tab: its own title, favicon and marks (current, playing, pinned). */
  row: TabRow;
  /** Human location, e.g. `"Window 1 · tab 4"`. */
  location: string;
  verdict: CopyVerdict;
  /** Protected (current, playing, pinned, grouped): always kept, can't be flipped. */
  locked: boolean;
  /** Confirmed and animating out; the browser is closing it. */
  closing: boolean;
}

/** Copies of one page, drawn like a site: a header row, its copies under it. */
export interface DuplicateSet {
  /** The duplicate key (the shared URL). */
  key: string;
  title: string;
  domain: string;
  favIconUrl?: string;
  /** The address every copy shares, without the scheme: what makes them duplicates. */
  address: string;
  /** Which copy stays, e.g. `"Window 4 · tab 16"`, or how many when several do. */
  kept: string;
  /** Showing its copies. Small sets start open, big ones folded. */
  expanded: boolean;
  /** Every copy it closes is on its way out: the set folds away once they're gone. */
  resolving: boolean;
  size: number;
  /** Copies not yet confirmed that this set would close. */
  toClose: number;
  /** Every copy, in order (rendered inert while folded). */
  copies: DuplicateCopy[];
}

/** `contains`: substrings; `exact`: a quoted phrase, matched as whole words. */
export type SearchMode = 'contains' | 'exact';
export type { SearchField } from '../core/search';
import type { SearchField } from '../core/search';
export type TabSort = 'recent' | 'oldest' | 'title' | 'site' | 'copies';
export type SiteSort = 'most' | 'name' | 'recent';
export type Scope = 'all' | 'current';

export type Screen =
  | { kind: 'loading' }
  | { kind: 'tabs'; sort: TabSort; rows: TabRow[] }
  | { kind: 'sites'; sort: SiteSort; groups: SiteGroup[] }
  | { kind: 'windows'; windows: WindowGroup[] }
  | {
      kind: 'search';
      /** The view underneath: results take over its list element rather than replacing it. */
      view: 'tabs' | 'sites' | 'windows';
      query: string;
      /** A leading `url:` / `title:`, shown as a chip in the search field. */
      field: SearchField | null;
      /** What the search field holds: the query without the chip's prefix. */
      text: string;
      mode: SearchMode;
      /** The results drawn: the first `SEARCH_SHOWN` unless the user asked for all. */
      results: TabRow[];
      /** Every match, drawn or not; bulk actions act on all of them. */
      total: number;
      windowCount: number;
      /** `dupe:` only: extra copies among the results, what "Close" there closes (one of each stays). */
      extra?: number;
    }
  | { kind: 'review'; keep: DuplicatePolicy['keep']; protectGroups: boolean; sets: DuplicateSet[] };

export interface DuplicateSummary {
  /** Extra copies across all sets: what cleanup would close at most. */
  extra: number;
  sets: number;
}

export interface PopupModel {
  tabCount: number;
  siteCount: number;
  windowCount: number;
  /** Every window, whatever the scope (the Windows view shows them all). */
  windowTotal: number;
  duplicates: DuplicateSummary;
  scope: Scope;
  screen: Screen;
  searchFocused: boolean;
  helpOpen: boolean;
  cursor?: ItemKey;
  /** Present while in Select mode; holds the selected tab ids. */
  selection?: ReadonlySet<number>;
  toast?: { id: number; message: string; undo: boolean };
  /** Tabs making sound, in any window, most recent first. */
  playing: TabRow[];
}

export function loadingModel(): PopupModel {
  return {
    tabCount: 0,
    siteCount: 0,
    windowCount: 0,
    windowTotal: 0,
    duplicates: { extra: 0, sets: 0 },
    scope: 'all',
    screen: { kind: 'loading' },
    searchFocused: true,
    helpOpen: false,
    playing: [],
  };
}
