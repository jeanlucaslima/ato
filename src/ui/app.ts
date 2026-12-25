/**
 * Runtime: owns the state, turns DOM events into actions, runs effects against
 * the browser, and re-renders by morphing the DOM in place.
 */
import type { Action, Effect } from './actions';
import type { BrowserPort } from './browser';
import { drawBrandMark, MARK_START } from './chrome';
import { deriveModel, sameButCursor } from './derive';
import { attachHoverSpin } from './icosahedron';
import { resolveKey } from './keys';
import type { ItemKey } from './model';
import type { Opening } from './opening';
import { keptReason } from '../core/duplicates';
import { joinField, splitField } from '../core/search';
import { sameBrowser } from '../core/snapshot';
import type { Snapshot } from '../core/types';
import { failure, tallyKept, whyFailed } from './format';
import { morph } from './morph';
import { renderPopup } from './popup';
import type { AppState } from './state';
import { navOrder, update } from './update';

/** Keep in sync with the `row-out` animation in popup.css. */
export const CLOSE_ANIMATION_MS = 180;
export const TOAST_MS = 6000;

export interface App {
  dispatch(action: Action): void;
  destroy(): void;
}

export interface MountOptions {
  /** Focus the search field on mount (the real popup); off in the gallery. */
  autofocus?: boolean;
  /** A first read of the browser already under way (the real popup), used instead of starting one. */
  opening?: Opening;
}

let mounts = 0;

/**
 * The most frequent change, pointer moves and ↑↓, only moves the cursor: patch
 * the two rows (class and aria-selected, exactly what a full render would set)
 * instead of rebuilding the list. In Select mode a tab's aria-selected means
 * "selected", so the cursor leaves it alone (search results can't be selected, though). Anything else returns false for a full render.
 */
function moveCursorOnly(prev: AppState, next: AppState, root: HTMLElement): boolean {
  if (prev.snapshot !== next.snapshot || prev.ui.cursor === next.ui.cursor) return false;
  if (!sameButCursor(prev.ui, next.ui)) return false;
  const find = (key: string | undefined) => (key ? root.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`) : null);
  const from = find(prev.ui.cursor);
  const to = find(next.ui.cursor);
  if ((prev.ui.cursor && !from) || (next.ui.cursor && !to)) return false;
  for (const [el, on] of [[from, false], [to, true]] as const) {
    if (!el) continue;
    el.classList.toggle('is-cursor', on);
    const meansSelected = next.ui.selection !== undefined && !next.ui.query.trim() && el.dataset.key?.startsWith('tab:');
    if (el.hasAttribute('aria-selected') && !meansSelected) el.setAttribute('aria-selected', String(on));
  }
  return true;
}

export function mountApp(container: HTMLElement, browser: BrowserPort | null, initial: AppState, options: MountOptions = {}): App {
  let state = initial;
  let root: HTMLElement | null = null;
  const idPrefix = `ato${++mounts}`;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const later = (ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  /** What the DOM shows now; lets a cursor-only change skip the full render. */
  let shown: AppState | null = null;

  function render(): void {
    if (root && shown && moveCursorOnly(shown, state, root)) {
      shown = state;
      afterRender(root);
      return;
    }
    const next = renderPopup(deriveModel(state), root && shown ? deriveModel(shown) : undefined);
    shown = state;
    if (!root) {
      root = next;
      container.replaceChildren(root);
    } else {
      morph(root, next);
    }
    afterRender(root);
  }

  /** The header logo turns while the pointer is over it; its controller is started once per logo element. */
  let logo: { el: HTMLElement; stop: () => void } | null = null;

  function afterRender(root: HTMLElement): void {
    const mark = root.querySelector<HTMLElement>('.brand-logo');
    if (mark && mark !== logo?.el) {
      logo?.stop();
      let angle = MARK_START;
      const stopSpin = attachHoverSpin(mark, (deg) => drawBrandMark(mark, (angle = deg)), MARK_START);
      // A theme change (settings changed while open, the gallery's tabs) swaps the pixel
      // logo and the vector one: redraw, or the last theme's drawing stays.
      const themeWatch = new MutationObserver(() => drawBrandMark(mark, angle));
      themeWatch.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['data-theme', 'data-variant'] });
      logo = { el: mark, stop: () => (stopSpin(), themeWatch.disconnect()) };
    }
    // A render can remove the focused element (review replaces the search field):
    // keep focus in the popup, or keys stop reaching it.
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected) root.focus();
    // The shortcuts panel takes the keyboard: focus moves into it (off the search field
    // behind it), so the arrows and Page keys scroll it.
    const help = state.ui.helpOpen ? root.querySelector<HTMLElement>('.help-panel') : null;
    if (help && !help.contains(document.activeElement)) help.focus({ preventScroll: true });
    const cursor = state.ui.cursor ? root.querySelector<HTMLElement>(`[data-key="${CSS.escape(state.ui.cursor)}"]`) : null;
    if (cursor) cursor.scrollIntoView({ block: 'nearest' });
    linkActiveDescendant(root, cursor);
  }

  /**
   * Focus stays in the search field (or on the popup) while the cursor moves, so
   * point assistive tech at the cursor item. IDs are per-mount: several popups can
   * share a page (the gallery).
   */
  let linked: HTMLElement | null = null;
  function linkActiveDescendant(popup: HTMLElement, cursor: HTMLElement | null): void {
    // The row the cursor left gives the id up: with two of them, the older one would be announced.
    if (linked !== cursor) linked?.removeAttribute('id');
    linked = cursor;
    const list = popup.querySelector<HTMLElement>('.list');
    if (list) list.id = `${idPrefix}-list`;
    if (cursor) cursor.id = `${idPrefix}-cursor`;
    for (const el of [popup, popup.querySelector('input[name="q"]')]) {
      if (!el) continue;
      if (cursor) el.setAttribute('aria-activedescendant', cursor.id);
      else el.removeAttribute('aria-activedescendant');
      if (el !== popup && list) el.setAttribute('aria-controls', list.id);
    }
  }

  function dispatch(...actions: Action[]): void {
    // Several actions that belong together are drawn once, in their final state.
    let next = state;
    const effects: Effect[] = [];
    for (const action of actions) {
      const [after, more] = update(next, action);
      next = after;
      effects.push(...more);
    }
    const door = next.ui.reviewOpen !== state.ui.reviewOpen && wantsDoor();
    state = next;
    // Entering or leaving Review is going through a door in a theme that sets --screen-door:
    // the state is already updated; only the paint waits for the browser's snapshot of the old screen.
    if (door) document.startViewTransition!(() => render());
    else render();
    for (const effect of effects) run(effect);
  }

  /** The theme asks for a door transition between screens, the browser can do one, and motion is welcome. */
  function wantsDoor(): boolean {
    if (typeof document.startViewTransition !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const popup = container.querySelector('.popup');
    return popup !== null && getComputedStyle(popup).getPropertyValue('--screen-door').trim() === 'iris';
  }

  /** Browser work that can fail: a rejection becomes a toast, never a stuck state. */
  function attempt(work: Promise<unknown>, message: string): void {
    work.catch((error: unknown) => dispatch({ type: 'effectFailed', message: failure(message, whyFailed(error)) }));
  }

  /** Browser reads started so far, and the latest one shown. */
  let reads = 0;
  let shownRead = 0;

  interface Reading {
    turn: number;
    snapshot: Snapshot;
  }

  async function read(port: BrowserPort): Promise<Reading> {
    const turn = ++reads;
    return { turn, snapshot: await port.snapshot() };
  }

  /**
   * Replies can come back out of order: one asked for before the snapshot on screen
   * is dropped. One that shows the same browser changes nothing, so nothing is drawn.
   */
  function news({ turn, snapshot }: Reading): Action[] {
    if (turn < shownRead) return [];
    shownRead = turn;
    return !state.snapshot || !sameBrowser(state.snapshot, snapshot) ? [{ type: 'snapshot', snapshot }] : [];
  }

  function show(reading: Reading): void {
    const actions = news(reading);
    if (actions.length > 0) dispatch(...actions);
  }

  /** Close for real, then report what closed; on failure, what is gone anyway. */
  async function close(effect: Extract<Effect, { kind: 'close' }>): Promise<void> {
    const port = browser!;
    const asked = state.snapshot?.tabs.filter((t) => effect.tabIds.includes(t.id)) ?? [];
    const at = Date.now();
    try {
      const { closed, kept, closedAt } = await port.close(effect.tabIds, effect.policy, effect.cleanup, effect.focusedOnly);
      // Why each tab stayed: protected when the user acted (`skipped`), or by the recheck.
      const policy = effect.policy;
      const rechecked = policy ? kept.map((t) => keptReason(t, policy, effect.focusedOnly)) : [];
      // The list without them comes with the news: drawn apart, their rows would show again in between.
      const fresh = closed.length > 0 ? await read(port).catch(() => null) : null;
      dispatch({ type: 'closed', tabs: closed, requested: effect.tabIds, noun: effect.noun, kept: tallyKept(rechecked, effect.skipped), at: closedAt ?? at }, ...(fresh ? news(fresh) : []));
    } catch (error: unknown) {
      // tabs.remove can reject after closing some: those still get their undo.
      const fresh = await read(port).catch(() => null);
      const open = new Set(fresh ? fresh.snapshot.tabs.map((t) => t.id) : effect.tabIds);
      dispatch({ type: 'closeFailed', tabs: asked.filter((t) => !open.has(t.id)), requested: effect.tabIds, noun: effect.noun, at, why: whyFailed(error) }, ...(fresh ? news(fresh) : []));
    }
  }

  function run(effect: Effect): void {
    if (!browser) return;
    switch (effect.kind) {
      case 'close':
        // Let the rows animate out, then close for real.
        later(CLOSE_ANIMATION_MS, () => void close(effect));
        return;
      case 'restore':
        browser.restore(effect.tabs, effect.closedAt).then(
          ({ count, fresh, failed }) => dispatch({ type: 'restored', count, fresh, failed, closedAt: effect.closedAt }),
          (error: unknown) => dispatch({ type: 'effectFailed', message: failure('Couldn’t restore tabs', whyFailed(error)) }),
        );
        return;
      case 'activate':
        attempt(browser.activate(effect.tabId), 'Couldn’t switch to that tab');
        return;
      case 'discard':
        attempt(browser.discard(effect.tabIds), 'Couldn’t unload tabs');
        return;
      case 'move':
        attempt(browser.moveToNewWindow(effect.tabIds), 'Couldn’t move tabs');
        return;
      case 'moveTo':
        attempt(browser.moveToWindow(effect.tabIds, effect.windowId), 'Couldn’t move tabs');
        return;
      case 'focusWindow':
        attempt(browser.focusWindow(effect.windowId), 'Couldn’t switch to that window');
        return;
      case 'expireToast':
        later(TOAST_MS, () => dispatch({ type: 'dismissToast', id: effect.id }));
        return;
      case 'openSettings':
        attempt(browser.openSettings(), 'Couldn’t open settings');
        return;
      case 'mute':
        attempt(browser.setMuted(effect.tabId, effect.muted), 'Couldn’t change the sound');
        return;
    }
  }

  const refresh = () => {
    if (browser) void read(browser).then(show);
  };
  const { opening } = options;
  const unsubscribe = opening ? opening.follow(refresh) : browser?.subscribe(refresh);

  render();
  // The opening read came before any made here, so it is turn 0: a newer one wins. If it failed, ask again.
  if (!state.snapshot && opening) void opening.snapshot.then((snapshot) => show({ turn: 0, snapshot }), refresh);
  else if (!state.snapshot) refresh();
  // A right-click close in the last minute gets its undo here.
  browser?.pendingUndo().then(
    (offer) => offer && dispatch({ type: 'offerUndo', ...offer }),
    () => undefined,
  );
  if (options.autofocus) searchInput()?.focus();
  // The focus ring reflects real focus, not whatever the initial state claimed.
  const focused = document.activeElement !== null && document.activeElement === searchInput();
  if (state.ui.searchFocused !== focused) dispatch({ type: 'searchFocus', focused });

  function searchInput(): HTMLInputElement | null {
    return root?.querySelector<HTMLInputElement>('input[name="q"]') ?? null;
  }

  // --- DOM events -----------------------------------------------------------

  const actionFor = (el: HTMLElement, event: MouseEvent | Event): Action | null => {
    const id = Number(el.dataset.id);
    const domain = el.dataset.domain ?? '';
    switch (el.dataset.action) {
      case 'activate': {
        const e = event as MouseEvent;
        if (state.ui.selection || e.metaKey || e.ctrlKey) {
          if (!state.ui.selection) dispatch({ type: 'toggleSelectMode' });
          return { type: 'toggleSelected', tabId: id, range: e.shiftKey };
        }
        return { type: 'activate', tabId: id };
      }
      case 'close':
        return { type: 'closeTab', tabId: id };
      case 'toggle-site':
        return { type: 'toggleSite', domain };
      case 'close-site':
        return { type: 'closeSite', domain };
      case 'unload-site':
        return { type: 'unloadSite', domain };
      case 'move-site':
        return { type: 'moveSite', domain };
      case 'show-all-results':
        return { type: 'showAllResults' };
      case 'move-results':
        return { type: 'moveResults' };
      case 'open-review':
        return { type: 'openReview' };
      case 'close-duplicates':
        return { type: 'closeDuplicates' };
      case 'close-review':
        return { type: 'closeReview' };
      case 'confirm-review':
        return { type: 'confirmReview' };
      case 'flip':
        return { type: 'flip', tabId: id };
      case 'toggle-set':
        return { type: 'toggleSet', key: el.dataset.set ?? '' };
      case 'close-set':
        return { type: 'closeSet', key: el.dataset.set ?? '' };
      case 'view':
        return { type: 'setView', view: el.dataset.view === 'sites' || el.dataset.view === 'windows' ? el.dataset.view : 'tabs' };
      case 'toggle-window':
        return { type: 'toggleWindow', windowId: Number(el.dataset.window) };
      case 'focus-window':
        return { type: 'focusWindow', windowId: Number(el.dataset.window) };
      case 'merge-window':
        return { type: 'mergeWindow', windowId: Number(el.dataset.window) };
      case 'close-window':
        return { type: 'closeWindow', windowId: Number(el.dataset.window) };
      case 'cycle-sort':
        return { type: 'cycleSort' };
      case 'cycle-scope':
        return { type: 'cycleScope' };
      case 'clear-query':
        return { type: 'clearQuery' };
      case 'clear-field':
        return { type: 'clearField' };
      case 'close-results':
        return { type: 'closeResults' };
      case 'unload-results':
        return { type: 'unloadResults' };
      case 'undo':
        return { type: 'undo' };
      case 'settings':
        return { type: 'openSettings' };
      case 'toggle-mute':
        return { type: 'toggleMute', tabId: id };
      case 'toggle-help':
        return { type: 'toggleHelp' };
      case 'close-selected':
        return { type: 'closeSelected' };
      case 'unload-selected':
        return { type: 'unloadSelected' };
      case 'move-selected':
        return { type: 'moveSelected' };
      case 'exit-select':
        return { type: 'exitSelect' };
      case 'toggle-row':
        return { type: 'toggleSelected', tabId: id, range: (event as MouseEvent).shiftKey };
      default:
        return null;
    }
  };

  const onClick = (event: MouseEvent) => {
    // A click on the dimmed backdrop around the shortcuts panel closes it.
    if ((event.target as HTMLElement).classList.contains('help')) return dispatch({ type: 'toggleHelp' });
    const el = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!el || !container.contains(el)) return;
    const action = actionFor(el, event);
    if (action) dispatch(action);
    if (el.dataset.action === 'clear-query' || el.dataset.action === 'clear-field') searchInput()?.focus();
  };

  const onInput = (event: Event) => {
    const el = event.target as HTMLInputElement;
    if (el.name !== 'q') return;
    // The field holds the text after the chip; the query is chip + text.
    dispatch({ type: 'query', text: joinField(splitField(state.ui.query).field, el.value) });
    syncSearchText(el);
  };

  /**
   * Typing `url:` turns it into a chip: take the prefix out of the field.
   * (morph leaves a focused field alone, so this is done here.)
   */
  function syncSearchText(el: HTMLInputElement): void {
    const { rest } = splitField(state.ui.query);
    if (el.value === rest) return;
    const cut = el.value.length - rest.length;
    const caret = Math.max(0, (el.selectionStart ?? el.value.length) - cut);
    el.value = rest;
    el.setSelectionRange(caret, caret);
  }

  const onFocus = (event: FocusEvent) => {
    const inSearch = (event.target as HTMLElement).matches?.('input[name="q"]');
    if (event.type === 'focusin' && inSearch) dispatch({ type: 'searchFocus', focused: true });
    if (event.type === 'focusout' && inSearch) dispatch({ type: 'searchFocus', focused: false });
  };

  const onKeydown = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    const typing = (event.target as HTMLElement).matches?.('input[name="q"]') ?? false;
    const { ui } = state;
    const command = resolveKey(event, {
      typing,
      hasQuery: ui.query.length > 0,
      selecting: ui.selection !== undefined,
      reviewOpen: ui.reviewOpen,
      helpOpen: ui.helpOpen,
      hasCursor: ui.cursor !== undefined,
      fieldChip: splitField(ui.query).field !== null,
      caretAtStart: typing && (event.target as HTMLInputElement).selectionStart === 0 && (event.target as HTMLInputElement).selectionEnd === 0,
      // Only ↑ needs it, and it costs a derive, so it is worked out for ↑ alone.
      atTop: event.key === 'ArrowUp' && (ui.cursor === undefined || navOrder(deriveModel(state))[0] === ui.cursor),
    });
    if (!command) return;
    event.preventDefault();
    switch (command.kind) {
      case 'action':
        if (command.leaveSearch) root?.focus();
        return dispatch(command.action);
      case 'blurSearch':
        return root?.focus();
      case 'focusSearch': {
        const input = searchInput();
        if (!input) return;
        input.focus();
        // Up from the list: drop the cursor, so ↓ comes back to the first item.
        if (command.fromList) dispatch({ type: 'setCursor' });
        if (command.text) {
          input.value += command.text;
          dispatch({ type: 'query', text: joinField(splitField(state.ui.query).field, input.value) });
          syncSearchText(input);
        }
      }
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    // Mouse users get the cursor where they point, so keys act on what they see.
    const el = (event.target as HTMLElement).closest<HTMLElement>('[data-key]');
    const key = el?.dataset.key as ItemKey | undefined;
    if (key && key !== state.ui.cursor && /^((tab|site|copy|set|win|play):|dupes$)/.test(key)) dispatch({ type: 'setCursor', key });
  };

  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  container.addEventListener('focusin', onFocus);
  container.addEventListener('focusout', onFocus);
  container.addEventListener('keydown', onKeydown);
  container.addEventListener('pointermove', onPointerMove);

  return {
    dispatch,
    destroy() {
      unsubscribe?.();
      logo?.stop();
      for (const id of timers) clearTimeout(id);
      container.removeEventListener('click', onClick);
      container.removeEventListener('input', onInput);
      container.removeEventListener('focusin', onFocus);
      container.removeEventListener('focusout', onFocus);
      container.removeEventListener('keydown', onKeydown);
      container.removeEventListener('pointermove', onPointerMove);
    },
  };
}
