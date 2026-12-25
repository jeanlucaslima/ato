/**
 * MV3 service worker: keeps the toolbar badge true (the duplicate count or all
 * tabs, in the chosen color, following the badge settings live) and runs the
 * tab right-click menu. Chrome stops the worker when idle; every wake runs this
 * file again, so listeners are registered at the top level, synchronously.
 */
import type { Tab } from '../core/types';
import { keepBadge } from '../ui/chrome-badge';
import { closeTabs, readCloseRequest, undoClose } from '../ui/chrome-close';
import { closeFromMenu, MENU } from '../ui/chrome-menu';
import { RESTORE_MESSAGE } from '../ui/chrome-restore';
import { ChromeSettings } from '../ui/chrome-settings';

const settings = new ChromeSettings();
const { schedule: recount } = keepBadge(settings);

/** Tab changes that can change the count: what's open, where, and what's protected. */
const COUNTED: readonly (keyof chrome.tabs.TabChangeInfo)[] = ['url', 'pinned', 'audible', 'groupId'];

chrome.tabs.onCreated.addListener(recount);
chrome.tabs.onRemoved.addListener(recount);
chrome.tabs.onReplaced.addListener(recount);
chrome.tabs.onAttached.addListener(recount);
chrome.tabs.onDetached.addListener(recount);
// Which tab is current decides which copy is kept, and so what counts.
chrome.tabs.onActivated.addListener(recount);
chrome.tabs.onUpdated.addListener((_id, change) => {
  if (COUNTED.some((key) => key in change)) recount();
});

// --- Closing and undo --------------------------------------------------------------

// The popup closes through the worker, the same path as the right-click menu.
// Only ATO's own pages may ask.
chrome.runtime.onMessage.addListener((message: unknown, sender, reply) => {
  const request = sender.id === chrome.runtime.id ? readCloseRequest(message) : null;
  if (!request) return false;
  void closeTabs(request.tabIds, request.policy, undefined, request.cleanup, request.focusedOnly).then(
    (result) => reply({ ok: true, ...result }),
    (error: unknown) => reply({ ok: false, error: String(error) }),
  );
  return true; // reply comes later
});

// The popup asks the worker to restore: Chrome may close the popup as tabs come
// back, and the worker keeps going.
chrome.runtime.onMessage.addListener((message: { type?: string; tabs?: Tab[]; closedAt?: number }, sender, reply) => {
  if (sender.id !== chrome.runtime.id || message?.type !== RESTORE_MESSAGE || !Array.isArray(message.tabs)) return false;
  const closedAt = typeof message.closedAt === 'number' ? message.closedAt : undefined;
  const tabs = message.tabs;
  void undoClose(tabs, closedAt).then(reply, () => reply({ count: 0, fresh: 0, failed: tabs }));
  return true; // reply comes later
});

// --- Tab right-click menu -------------------------------------------------------

/**
 * Menu items persist once created, so they're (re)made on install, update and
 * load; removeAll first, so a reload doesn't add them twice. `"tab"` (the tab
 * strip, Chrome 150+) isn't in @types/chrome yet, and `"all"` doesn't cover it.
 */
function createMenus(): void {
  chrome.contextMenus.removeAll(() => {
    const contexts = ['tab'] as unknown as [chrome.contextMenus.ContextType];
    for (const item of Object.values(MENU)) chrome.contextMenus.create({ id: item.id, title: item.title, contexts });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => void closeFromMenu(info.menuItemId, tab?.id, () => settings.load()));
chrome.runtime.onInstalled.addListener(createMenus);

// Install, update, browser start, enable, reload (Chrome 157+).
const runtime = chrome.runtime as typeof chrome.runtime & { onExtensionLoaded?: chrome.events.Event<() => void> };
runtime.onExtensionLoaded?.addListener(createMenus);

// Every wake counts once, whatever woke it: an event that also asks for a recount
// joins this one.
recount();
