import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChromeBrowser, fromChromeGroup, fromChromeTab, REFRESH_DEBOUNCE_MS, REFRESH_MAX_WAIT_MS } from './chrome-browser';

const base = { index: 0, windowId: 1, active: false, pinned: false, highlighted: false, incognito: false, discarded: false, autoDiscardable: true, groupId: -1, selected: false, frozen: false } as unknown as chrome.tabs.Tab;

describe('fromChromeGroup', () => {
  it('keeps id, window, colour and fold; an unnamed group gets an empty title', () => {
    const g = { id: 3, windowId: 2, color: 'cyan', collapsed: true } as chrome.tabGroups.TabGroup;
    expect(fromChromeGroup(g)).toEqual({ id: 3, windowId: 2, title: '', color: 'cyan', collapsed: true });
  });
});

describe('fromChromeTab', () => {
  it('skips tabs without an id', () => {
    expect(fromChromeTab({ ...base }, 0)).toBeNull();
    expect(fromChromeTab({ ...base, id: -1 }, 0)).toBeNull();
  });

  it('fills the gaps Chrome leaves', () => {
    const tab = fromChromeTab({ ...base, id: 7, pendingUrl: 'https://a.test/', groupId: undefined } as unknown as chrome.tabs.Tab, 99);
    expect(tab).toMatchObject({ id: 7, url: 'https://a.test/', title: 'https://a.test/', audible: false, groupId: -1, lastAccessed: 99 });
    expect(tab?.favIconUrl).toBeUndefined();
  });

  it('keeps what Chrome reports', () => {
    const tab = fromChromeTab({ ...base, id: 3, url: 'https://b.test/', title: 'B', audible: true, pinned: true, groupId: 4, lastAccessed: 5, favIconUrl: 'x.png', splitViewId: 2 } as chrome.tabs.Tab, 99);
    expect(tab).toEqual({ id: 3, windowId: 1, index: 0, title: 'B', url: 'https://b.test/', favIconUrl: 'x.png', active: false, pinned: true, audible: true, muted: false, discarded: false, splitViewId: 2, groupId: 4, lastAccessed: 5 });
  });
});

describe('ChromeBrowser.subscribe', () => {
  /** A Chrome event the test can fire. */
  function event() {
    const listeners = new Set<(...args: unknown[]) => void>();
    return {
      addListener: (l: (...args: unknown[]) => void) => void listeners.add(l),
      removeListener: (l: (...args: unknown[]) => void) => void listeners.delete(l),
      fire: (...args: unknown[]) => listeners.forEach((l) => l(...args)),
      listeners,
    };
  }
  const events = (...names: string[]) => Object.fromEntries(names.map((n) => [n, event()]));
  const fake = () => ({
    tabs: events('onCreated', 'onRemoved', 'onUpdated', 'onMoved', 'onActivated', 'onAttached', 'onDetached', 'onReplaced'),
    windows: events('onFocusChanged'),
    tabGroups: events('onCreated', 'onUpdated', 'onRemoved', 'onMoved'),
  });
  let chrome: ReturnType<typeof fake>;
  const listener = vi.fn();
  let stop: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    listener.mockClear();
    vi.stubGlobal('chrome', (chrome = fake()));
    stop = new ChromeBrowser().subscribe(listener);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const updated = (change: object) => chrome.tabs.onUpdated!.fire(1, change, {});

  it('ignores tab changes the popup shows nothing of', () => {
    for (const change of [{ status: 'loading' }, { status: 'complete' }, { frozen: true }, { autoDiscardable: false }, { status: 'complete', frozen: false }]) updated(change);
    vi.advanceTimersByTime(REFRESH_MAX_WAIT_MS * 2);
    expect(listener).not.toHaveBeenCalled();
  });

  it.each([{ title: 'x' }, { favIconUrl: 'x' }, { url: 'x' }, { pinned: true }, { audible: true }, { mutedInfo: {} }, { discarded: true }, { groupId: 1 }, { splitViewId: 1 }, { status: 'loading', url: 'x' }, { somethingNew: 1 }])(
    'refreshes for %o',
    (change) => {
      updated(change);
      vi.advanceTimersByTime(REFRESH_DEBOUNCE_MS);
      expect(listener).toHaveBeenCalledTimes(1);
    },
  );

  it('refreshes once for a burst, for every other event too', () => {
    const all = [chrome.tabs, chrome.windows, chrome.tabGroups].flatMap((area) => Object.entries(area)).filter(([name, e]) => name !== 'onUpdated' || e !== chrome.tabs.onUpdated);
    expect(all).toHaveLength(12);
    for (const [, e] of all) e.fire();
    vi.advanceTimersByTime(REFRESH_DEBOUNCE_MS);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps refreshing under a stream of events that never goes quiet', () => {
    for (let t = 0; t < 2000; t += 100) {
      updated({ title: String(t) });
      vi.advanceTimersByTime(100);
    }
    expect(listener.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(listener.mock.calls.length).toBeLessThanOrEqual(4);
  });

  it('stops listening, and drops a refresh still waiting', () => {
    updated({ title: 'x' });
    stop();
    vi.advanceTimersByTime(REFRESH_MAX_WAIT_MS * 2);
    expect(listener).not.toHaveBeenCalled();
    for (const area of [chrome.tabs, chrome.windows, chrome.tabGroups]) for (const e of Object.values(area)) expect(e.listeners.size).toBe(0);
  });
});
