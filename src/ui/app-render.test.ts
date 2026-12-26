// @vitest-environment happy-dom
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FakeBrowser } from '../dev/fake-browser';
import { GROUPED, SNAPSHOT } from '../dev/fixtures';
import type { Action } from './actions';
import { CLOSE_ANIMATION_MS, mountApp, type App } from './app';
import { deriveModel } from './derive';
import { renderPopup } from './popup';
import { tabRow } from './rows';
import { initialUi, type AppState, type UiState } from './state';
import { navOrder, update } from './update';

// Counts rows built, so a test can tell whether a change drew the list.
vi.mock('./rows', async (original) => {
  const real = await original<typeof import('./rows')>();
  return { ...real, tabRow: vi.fn(real.tabRow) };
});
const rowsBuilt = () => vi.mocked(tabRow).mock.calls.length;

let app: App | undefined;
afterEach(() => {
  app?.destroy();
  document.body.replaceChildren();
});

const start = (ui: Partial<UiState> = {}): AppState => ({ snapshot: SNAPSHOT, ui: initialUi({ searchFocused: false, ...ui }) });

function mount(ui: Partial<UiState> = {}, browser: FakeBrowser | null = null, state = start(ui)) {
  const container = document.createElement('div');
  document.body.append(container);
  app = mountApp(container, browser, state);
  vi.mocked(tabRow).mockClear();
  return container;
}

/**
 * The popup without what the runtime adds (ids that link the cursor, the logo its
 * controller draws), and with classes in one order: a patched row ends with `is-cursor`.
 */
function plain(popup: Element): Element {
  const copy = popup.cloneNode(true) as Element;
  copy.querySelector('.brand-logo')?.replaceChildren();
  for (const el of [copy, ...copy.querySelectorAll('*')]) for (const name of ['id', 'aria-activedescendant', 'aria-controls']) el.removeAttribute(name);
  for (const el of [copy, ...copy.querySelectorAll('[class]')]) el.setAttribute('class', [...el.classList].sort().join(' '));
  return copy;
}

describe('drawing only what changed', () => {
  const ids = GROUPED.tabs.map((t) => t.id);
  const action: fc.Arbitrary<(s: AppState) => Action> = fc.oneof(
    fc.constantFrom<Action>(
      { type: 'effectFailed', message: 'x' },
      { type: 'searchFocus', focused: true },
      { type: 'searchFocus', focused: false },
      { type: 'toggleHelp' },
      { type: 'toggleSelectMode' },
      { type: 'toggleView' },
      { type: 'cycleSort' },
      { type: 'cycleScope' },
      { type: 'openReview' },
      { type: 'closeReview' },
      { type: 'closeDuplicates' },
      { type: 'query', text: 'c' },
      { type: 'clearQuery' },
      { type: 'moveCursor', delta: 1 },
      { type: 'moveCursor', delta: -1 },
      { type: 'extendSelection', delta: 1 },
      { type: 'toggleWindow', windowId: 2 },
      { type: 'snapshot', snapshot: SNAPSHOT },
      { type: 'snapshot', snapshot: GROUPED },
    ).map((a) => () => a),
    fc.constantFrom(...ids).map((tabId) => () => ({ type: 'toggleSelected', tabId }) as Action),
    fc.constantFrom(...ids).map((tabId) => () => ({ type: 'closeTab', tabId }) as Action),
    fc.constant((s: AppState): Action => ({ type: 'dismissToast', id: s.ui.toast?.id ?? 0 })),
    fc.nat().map((n) => (s: AppState): Action => {
      const order = navOrder(deriveModel(s));
      return { type: 'setCursor', key: order[n % Math.max(1, order.length)] };
    }),
  );

  it('leaves the page a render from scratch would, after any actions', () => {
    fc.assert(
      fc.property(fc.array(action, { minLength: 1, maxLength: 12 }), (steps) => {
        // One starting state for both: only states that share their parts share a screen,
        // and it is the shared screen that lets the app skip the list.
        let state = start();
        const container = mount({}, null, state);
        for (const step of steps) {
          const a = step(state);
          app!.dispatch(a);
          [state] = update(state, a);
        }
        const same = plain(container.firstElementChild!).isEqualNode(plain(renderPopup(deriveModel(state))));
        app!.destroy();
        container.remove();
        return same;
      }),
      { numRuns: 40 },
    );
  });

  it.each<[string, Partial<UiState>]>([['tabs', {}], ['sites', { view: 'sites' }], ['windows', { view: 'windows' }], ['Select mode', { selection: new Set([SNAPSHOT.tabs[0]!.id]) }], ['search', {}]])('builds no row for a toast, focus or the help panel (%s)', (name, ui) => {
    const container = mount(ui);
    if (name === 'search') app!.dispatch({ type: 'query', text: 'c' });
    vi.mocked(tabRow).mockClear();
    const list = container.querySelector('.list')!;
    const before = list.outerHTML;
    app!.dispatch({ type: 'effectFailed', message: 'It failed' });
    expect(container.querySelector('.toast')?.textContent).toContain('It failed');
    app!.dispatch({ type: 'dismissToast', id: 1 });
    expect(container.querySelector('.toast')).toBeNull();
    app!.dispatch({ type: 'searchFocus', focused: true });
    app!.dispatch({ type: 'searchFocus', focused: false });
    app!.dispatch({ type: 'toggleHelp' });
    app!.dispatch({ type: 'toggleHelp' });
    expect(rowsBuilt()).toBe(0);
    expect(container.querySelector('.list')).toBe(list);
    expect(list.outerHTML).toBe(before);
  });

  it('builds no row when the cursor moves in Select mode, and leaves what is selected alone', () => {
    const [a, b] = SNAPSHOT.tabs;
    const container = mount({ selection: new Set([a!.id]) });
    const row = (id: number) => container.querySelector(`[data-key="tab:${id}"]`)!;
    app!.dispatch({ type: 'setCursor', key: `tab:${a!.id}` });
    app!.dispatch({ type: 'setCursor', key: `tab:${b!.id}` });
    expect(rowsBuilt()).toBe(0);
    expect(row(b!.id).classList.contains('is-cursor')).toBe(true);
    expect(row(a!.id).classList.contains('is-cursor')).toBe(false);
    expect(row(a!.id).getAttribute('aria-selected')).toBe('true');
    expect(row(b!.id).getAttribute('aria-selected')).toBe('false');
  });

  it('in a search made from Select mode, marks the result the cursor is on and no other', () => {
    const container = mount({ selection: new Set([SNAPSHOT.tabs[0]!.id]) });
    app!.dispatch({ type: 'query', text: 'c' });
    app!.dispatch({ type: 'moveCursor', delta: 1 });
    expect([...container.querySelectorAll('.list [aria-selected="true"]')]).toEqual([container.querySelector('.is-cursor')]);
  });

  it('draws the checkboxes when Select mode starts, and takes them away when it ends', () => {
    const container = mount();
    app!.dispatch({ type: 'toggleSelectMode' });
    expect(container.querySelectorAll('.row .check')).toHaveLength(SNAPSHOT.tabs.length);
    app!.dispatch({ type: 'exitSelect' });
    expect(container.querySelectorAll('.row .check')).toHaveLength(0);
  });

  it('gives the cursor id to one row at a time', () => {
    const container = mount();
    for (const t of SNAPSHOT.tabs.slice(0, 3)) app!.dispatch({ type: 'setCursor', key: `tab:${t.id}` });
    const id = container.querySelector('.popup')!.getAttribute('aria-activedescendant');
    expect([...container.querySelectorAll(`[id="${id}"]`)]).toEqual([container.querySelector('.is-cursor')]);
  });

  /** Chrome's tab events reach the popup in batches, after the close has already answered. */
  class LateBrowser extends FakeBrowser {
    override subscribe(): () => void {
      return () => {};
    }
  }

  it.each([['at once', FakeBrowser], ['late', LateBrowser]])('draws the list twice for one close (its row leaving, then gone), its row never back in between; events arrive %s', async (_when, Browser) => {
    const container = mount({}, new Browser(SNAPSHOT));
    const n = SNAPSHOT.tabs.length;
    const id = SNAPSHOT.tabs.find((t) => !t.active)!.id;
    let back = false;
    const watch = new MutationObserver(() => {
      const row = container.querySelector(`[data-key="tab:${id}"]`);
      if (row && !row.classList.contains('is-closing')) back = true;
    });
    watch.observe(container, { subtree: true, childList: true, attributes: true });
    app!.dispatch({ type: 'closeTab', tabId: id });
    expect(rowsBuilt()).toBe(n);
    await new Promise((r) => setTimeout(r, CLOSE_ANIMATION_MS + 50));
    expect(container.querySelector(`[data-key="tab:${id}"]`)).toBeNull();
    expect(container.querySelector('.toast')?.textContent).toContain('Closed 1 tab');
    expect(rowsBuilt()).toBe(n + n - 1);
    expect(back).toBe(false);
    watch.disconnect();
  });
});
