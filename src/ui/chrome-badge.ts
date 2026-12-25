/**
 * Keeps the toolbar badge true: one recount per burst of tab events, and only the
 * Chrome calls the answer needs. Lives as long as the worker; a wake starts afresh.
 */
import { badgeFor, type Badge } from '../core/badge';
import { DEFAULT_SETTINGS, type Settings } from '../core/settings';
import { fromChromeTab } from './chrome-tab';
import type { SettingsStore } from './settings-store';

/** Batch bursts of tab events (opening a window fires dozens) into one recount. */
export const BADGE_DEBOUNCE_MS = 300;

export interface BadgeKeeper {
  /** Recount soon. */
  schedule(): void;
}

export function keepBadge(store: Pick<SettingsStore, 'load' | 'subscribe'>): BadgeKeeper {
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Read once per wake; from then on changes are delivered. */
  let settings: Settings | undefined;
  /** What this worker last put on the toolbar; unknown after a wake, so the first recount writes. */
  let shown: Partial<Badge> = {};
  let recounts = 0;

  async function currentSettings(): Promise<Settings> {
    if (settings) return settings;
    const loaded = await store.load().catch(() => undefined);
    // A change delivered while loading is newer than what was read; a failed read is tried again next time.
    settings ??= loaded;
    return settings ?? DEFAULT_SETTINGS;
  }

  async function recount(): Promise<void> {
    const turn = ++recounts;
    const current = await currentSettings();
    // Off shows nothing, whatever is open.
    const tabs = current.badge === 'off' ? [] : await chrome.tabs.query({ windowType: 'normal' });
    // A later recount has started: it knows better.
    if (turn !== recounts) return;
    const now = Date.now();
    await write(badgeFor(tabs.flatMap((t) => fromChromeTab(t, now) ?? []), current));
  }

  async function write(badge: Badge): Promise<void> {
    const before = shown;
    shown = badge;
    const work: Promise<void>[] = [];
    if (before.text !== badge.text) work.push(chrome.action.setBadgeText({ text: badge.text }));
    if (before.color !== badge.color) work.push(chrome.action.setBadgeBackgroundColor({ color: badge.color }));
    if (before.color === undefined) work.push(chrome.action.setBadgeTextColor({ color: '#ffffff' }));
    try {
      await Promise.all(work);
    } catch {
      shown = {}; // unsure what is on the toolbar: write it all next time
    }
  }

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void recount(), BADGE_DEBOUNCE_MS);
  };
  store.subscribe((next) => {
    settings = next;
    schedule();
  });
  return { schedule };
}
