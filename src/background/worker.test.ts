import { afterEach, describe, expect, it, vi } from 'vitest';
import { TABS } from '../dev/fixtures';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** Enough of `chrome` for the worker's top level; every event can be fired. */
function fakeChrome() {
  const event = () => {
    const listeners: ((...args: unknown[]) => void)[] = [];
    return { addListener: (l: (...args: unknown[]) => void) => void listeners.push(l), fire: (...args: unknown[]) => listeners.forEach((l) => l(...args)) };
  };
  const tabEvents = Object.fromEntries(['onCreated', 'onRemoved', 'onReplaced', 'onAttached', 'onDetached', 'onActivated', 'onUpdated'].map((n) => [n, event()]));
  return {
    tabs: { ...tabEvents, query: vi.fn(async () => TABS) } as Record<string, ReturnType<typeof event>> & { query: ReturnType<typeof vi.fn> },
    storage: { onChanged: event(), sync: { get: vi.fn(async () => ({})), set: async () => {} } },
    action: { setBadgeText: vi.fn(async () => {}), setBadgeBackgroundColor: vi.fn(async () => {}), setBadgeTextColor: vi.fn(async () => {}) },
    contextMenus: { onClicked: event(), removeAll: vi.fn(), create: vi.fn() },
    runtime: { id: 'ato', onMessage: event(), onInstalled: event(), onExtensionLoaded: event() },
  };
}

describe('a cold wake', () => {
  it.each(['a tab event', 'the extension loading', 'nothing else'])('counts the tabs and reads the settings once, woken by %s', async (cause) => {
    vi.useFakeTimers();
    const chrome = fakeChrome();
    vi.stubGlobal('chrome', chrome);
    await import('./worker');
    // The event that woke the worker is delivered once its listeners are there.
    if (cause === 'a tab event') chrome.tabs.onActivated!.fire({ tabId: 1, windowId: 1 });
    if (cause === 'the extension loading') chrome.runtime.onExtensionLoaded.fire();
    await vi.advanceTimersByTimeAsync(1000);
    expect(chrome.tabs.query).toHaveBeenCalledTimes(1);
    expect(chrome.storage.sync.get).toHaveBeenCalledTimes(1);
    expect(chrome.action.setBadgeText).toHaveBeenCalledTimes(1);
    expect(chrome.contextMenus.removeAll).toHaveBeenCalledTimes(cause === 'the extension loading' ? 1 : 0);
  });
});
