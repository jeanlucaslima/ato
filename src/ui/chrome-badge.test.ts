import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { badgeFor } from '../core/badge';
import { DEFAULT_SETTINGS, type Settings } from '../core/settings';
import type { Tab } from '../core/types';
import { TABS } from '../dev/fixtures';
import { BADGE_DEBOUNCE_MS, keepBadge } from './chrome-badge';

/** Chrome's toolbar and tab list; `tabs` is what's open. */
function fakeChrome(tabs: readonly Tab[] = TABS) {
  const open = { tabs };
  const action = {
    setBadgeText: vi.fn(async (_: { text: string }) => {}),
    setBadgeBackgroundColor: vi.fn(async (_: { color: string }) => {}),
    setBadgeTextColor: vi.fn(async (_: { color: string }) => {}),
  };
  const query = vi.fn(async (): Promise<readonly Tab[]> => open.tabs);
  vi.stubGlobal('chrome', { action, tabs: { query } });
  const writes = () => Object.values(action).reduce((n, f) => n + f.mock.calls.length, 0);
  return { open, action, query, writes };
}

function fakeStore(settings: Settings = DEFAULT_SETTINGS) {
  let listener: (s: Settings) => void = () => {};
  return { load: vi.fn(async () => settings), subscribe: (l: typeof listener) => ((listener = l), () => {}), change: (s: Settings) => listener(s) };
}

const settle = () => vi.advanceTimersByTimeAsync(BADGE_DEBOUNCE_MS);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('keepBadge', () => {
  it('counts a burst once and shows what badgeFor says', async () => {
    const chrome = fakeChrome();
    const store = fakeStore();
    const badge = keepBadge(store);
    for (let i = 0; i < 5; i++) badge.schedule();
    await settle();
    const expected = badgeFor(TABS, DEFAULT_SETTINGS);
    expect(expected.text).not.toBe('');
    expect(chrome.query).toHaveBeenCalledTimes(1);
    expect(store.load).toHaveBeenCalledTimes(1);
    expect(chrome.action.setBadgeText.mock.calls).toEqual([[{ text: expected.text }]]);
    expect(chrome.action.setBadgeBackgroundColor.mock.calls).toEqual([[{ color: expected.color }]]);
  });

  it('writes nothing while the badge stays the same, and only the text when the count changes', async () => {
    const chrome = fakeChrome();
    const store = fakeStore();
    const badge = keepBadge(store);
    badge.schedule();
    await settle();
    const first = chrome.writes();
    badge.schedule();
    await settle();
    expect(chrome.query).toHaveBeenCalledTimes(2);
    expect(chrome.writes()).toBe(first);
    expect(store.load).toHaveBeenCalledTimes(1);
    chrome.open.tabs = [TABS[0]!];
    badge.schedule();
    await settle();
    expect(chrome.writes()).toBe(first + 1);
    expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ text: '' });
  });

  it('off: clears the badge once, then asks Chrome for nothing', async () => {
    const chrome = fakeChrome();
    const badge = keepBadge(fakeStore({ ...DEFAULT_SETTINGS, badge: 'off' }));
    badge.schedule();
    await settle();
    expect(chrome.action.setBadgeText.mock.calls).toEqual([[{ text: '' }]]);
    const first = chrome.writes();
    for (let i = 0; i < 3; i++) {
      badge.schedule();
      await settle();
    }
    expect(chrome.query).not.toHaveBeenCalled();
    expect(chrome.writes()).toBe(first);
  });

  it('follows the settings live, without reading them again', async () => {
    const chrome = fakeChrome();
    const store = fakeStore();
    keepBadge(store).schedule();
    await settle();
    store.change({ ...DEFAULT_SETTINGS, badge: 'all', badgeColor: '#2563eb' as Settings['badgeColor'] });
    await settle();
    expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ text: String(TABS.length) });
    expect(chrome.action.setBadgeBackgroundColor).toHaveBeenLastCalledWith({ color: '#2563eb' });
    store.change({ ...DEFAULT_SETTINGS, badge: 'off' });
    await settle();
    expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ text: '' });
    expect(store.load).toHaveBeenCalledTimes(1);
  });

  it('a change that arrives while the settings are being read wins over what was read', async () => {
    const chrome = fakeChrome();
    let reply = (_: Settings) => {};
    const store = { ...fakeStore(), load: () => new Promise<Settings>((resolve) => (reply = resolve)) };
    let change = (_: Settings) => {};
    store.subscribe = (l) => ((change = l), () => {});
    keepBadge(store).schedule();
    await settle();
    change({ ...DEFAULT_SETTINGS, badge: 'all' });
    reply(DEFAULT_SETTINGS);
    await settle();
    expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ text: String(TABS.length) });
  });

  it('a slow count never overwrites a newer one', async () => {
    const chrome = fakeChrome();
    const replies: ((tabs: readonly Tab[]) => void)[] = [];
    chrome.query.mockImplementation(() => new Promise((resolve) => replies.push(resolve)));
    const badge = keepBadge(fakeStore({ ...DEFAULT_SETTINGS, badge: 'all' }));
    badge.schedule();
    await settle();
    badge.schedule();
    await settle();
    replies[1]!(TABS.slice(0, 2));
    replies[0]!(TABS);
    await settle();
    expect(chrome.action.setBadgeText.mock.calls).toEqual([[{ text: '2' }]]);
  });

  it('writes everything again after Chrome refused a write', async () => {
    const chrome = fakeChrome();
    chrome.action.setBadgeText.mockRejectedValueOnce(new Error('no'));
    const badge = keepBadge(fakeStore());
    badge.schedule();
    await settle();
    badge.schedule();
    await settle();
    expect(chrome.writes()).toBe(6);
  });
});
