import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_POLICY } from '../core/duplicates';
import { searchTabs } from '../core/search';
import { GROUPED, PLAYING_DUPLICATE, SNAPSHOT, UNLOADED_DUPLICATE } from '../dev/fixtures';
import { computeModel, deriveModel, displayUrl } from './derive';
import type { ItemKey } from './model';
import { initialUi, type AppState } from './state';
import { navOrder, update } from './update';

// Counts searches, so a test can tell how often a keystroke derives.
vi.mock('../core/search', async (original) => {
  const real = await original<typeof import('../core/search')>();
  return { ...real, searchTabs: vi.fn(real.searchTabs) };
});

/** Popup states of every screen, over snapshots with duplicates, groups and playing tabs. */
const anyState: fc.Arbitrary<AppState> = fc
  .record({
    snapshot: fc.constantFrom(SNAPSHOT, GROUPED, PLAYING_DUPLICATE),
    view: fc.constantFrom('tabs' as const, 'sites' as const, 'windows' as const),
    scope: fc.constantFrom('all' as const, 'current' as const),
    query: fc.constantFrom('', '', 'c', 'url:git', 'dupe:', '"hacker news"', 'no such tab'),
    reviewOpen: fc.boolean(),
    searchFocused: fc.boolean(),
    selecting: fc.boolean(),
    closing: fc.boolean(),
    expanded: fc.boolean(),
    helpOpen: fc.boolean(),
    toast: fc.constantFrom(undefined, { id: 1, message: 'Closed 1 tab', undo: [SNAPSHOT.tabs[0]!] }, { id: 2, message: 'Moved' }),
  })
  .map(({ snapshot, selecting, closing, expanded, ...ui }) => ({
    snapshot,
    ui: initialUi({
      ...ui,
      selection: selecting ? new Set([snapshot.tabs[0]!.id]) : undefined,
      closing: new Set(closing ? [snapshot.tabs[1]!.id] : []),
      expanded: new Set(expanded ? ['news.ycombinator.com'] : []),
      openWindows: new Set(expanded ? [1, 2] : []),
    }),
  }));

const withCursor = (state: AppState, cursor: ItemKey | undefined): AppState => ({ ...state, ui: { ...state.ui, cursor } });

describe('deriveModel', () => {
  it('derives each state once: the same state gives the same model, a new state a new one', () => {
    const state = { snapshot: SNAPSHOT, ui: initialUi() };
    expect(deriveModel(state)).toBe(deriveModel(state));
    expect(deriveModel({ ...state })).not.toBe(deriveModel(state));
    expect(deriveModel({ ...state })).toEqual(deriveModel(state));
  });

  it('shows a loading screen before the first snapshot', () => {
    expect(deriveModel({ snapshot: null, ui: initialUi() }).screen.kind).toBe('loading');
  });

  it('summarises duplicates the way review will close them', () => {
    const model = deriveModel({ snapshot: SNAPSHOT, ui: initialUi() });
    expect(model.duplicates).toEqual({ extra: 4, sets: 3 });
    const review = deriveModel({ snapshot: SNAPSHOT, ui: initialUi({ reviewOpen: true }) }).screen;
    if (review.kind !== 'review') throw new Error('expected review');
    const closes = review.sets.flatMap((s) => s.copies).filter((c) => c.verdict.action === 'close');
    expect(closes).toHaveLength(4);
    const active = SNAPSHOT.tabs.filter((t) => t.active).map((t) => t.id);
    expect(closes.some((c) => active.includes(c.tabId))).toBe(false);
  });

  it('review labels the unloaded copy and explains why a loaded one stays', () => {
    const ui = initialUi({ reviewOpen: true, policy: { ...DEFAULT_POLICY, keep: 'loaded' } });
    const review = deriveModel({ snapshot: UNLOADED_DUPLICATE, ui }).screen;
    if (review.kind !== 'review') throw new Error('expected review');
    const copies = review.sets.find((s) => s.copies.some((c) => c.row.unloaded))!.copies;
    const unloaded = copies.find((c) => c.row.unloaded)!;
    expect(unloaded.location).toContain('unloaded');
    expect(unloaded.verdict.action).toBe('close');
    expect(copies.find((c) => c.verdict.action === 'keep')?.verdict).toEqual({ action: 'keep', reason: 'loaded' });
  });

  it('review keeps the copy that is playing and shows each copy as a tab, under the shared address', () => {
    const review = deriveModel({ snapshot: PLAYING_DUPLICATE, ui: initialUi({ reviewOpen: true }) }).screen;
    if (review.kind !== 'review') throw new Error('expected review');
    const set = review.sets.find((s) => s.address === 'youtube.com/watch?v=lofi');
    const playing = set?.copies.find((c) => c.row.audible);
    const silent = set?.copies.find((c) => !c.row.audible);
    expect(playing?.verdict).toEqual({ action: 'keep', reason: 'playing' });
    expect(playing?.locked).toBe(true);
    expect(silent?.verdict.action).toBe('close');
    expect(silent?.row.title).toBe('Lo-fi beats to code to');
  });

  it('tells apart every tab under a site, even exact copies', () => {
    const model = deriveModel({ snapshot: SNAPSHOT, ui: initialUi({ view: 'sites' }) });
    if (model.screen.kind !== 'sites') throw new Error('expected sites');
    for (const group of model.screen.groups) {
      const lines = group.tabs.map((t) => `${t.title}\n${t.detail}`);
      expect(new Set(lines).size).toBe(lines.length);
    }
    const hn = model.screen.groups.find((g) => g.domain === 'news.ycombinator.com')!;
    expect(hn.tabs.map((t) => t.detail)).toContain('/item?id=4242 · Window 1');
  });

  it('limits browsing to the focused window in current-window scope', () => {
    const model = deriveModel({ snapshot: SNAPSHOT, ui: initialUi({ scope: 'current' }) });
    expect(model.tabCount).toBe(SNAPSHOT.tabs.filter((t) => t.windowId === SNAPSHOT.focusedWindowId).length);
  });
});

describe('sharing a model between states', () => {
  it('gives what deriving from scratch gives, for any state and cursor', () => {
    fc.assert(
      fc.property(anyState, fc.array(fc.nat(), { minLength: 1, maxLength: 4 }), (state, picks) => {
        const order = navOrder(deriveModel(state));
        for (const pick of picks) {
          const moved = withCursor(state, order.length ? order[pick % order.length] : undefined);
          expect(deriveModel(moved)).toEqual(computeModel(moved));
        }
      }),
    );
  });

  it('is right after a change to any one field, shared or not', () => {
    fc.assert(
      // One field at a time: a wholly different state would never be mistaken for the last one.
      fc.property(anyState, anyState, (a, b) => {
        for (const key of Object.keys(b.ui) as (keyof AppState['ui'])[]) {
          const next: AppState = { snapshot: a.snapshot, ui: { ...a.ui, [key]: b.ui[key] } };
          deriveModel({ ...a });
          expect(deriveModel(next)).toEqual(computeModel(next));
        }
      }),
    );
  });

  it('shares the screen when only the frame changes: a toast, the help panel, focus, the selection', () => {
    const ui = initialUi();
    const { screen } = deriveModel({ snapshot: SNAPSHOT, ui });
    for (const change of [{ toast: { id: 1, message: 'x' } }, { helpOpen: true }, { searchFocused: false }, { selection: new Set([1]) }]) {
      expect(deriveModel({ snapshot: SNAPSHOT, ui: { ...ui, ...change } }).screen).toBe(screen);
    }
    expect(deriveModel({ snapshot: SNAPSHOT, ui: { ...ui, closing: new Set([1]) } }).screen).not.toBe(screen);
  });

  it('derives nothing for hover and ↑↓', () => {
    const state: AppState = { snapshot: SNAPSHOT, ui: initialUi() };
    const { screen } = deriveModel(state);
    const [down] = update(state, { type: 'moveCursor', delta: 1 });
    const [hovered] = update(down, { type: 'setCursor', key: `tab:${SNAPSHOT.tabs[2]!.id}` });
    expect(hovered.ui.cursor).not.toBe(down.ui.cursor);
    expect(deriveModel(down).screen).toBe(screen);
    expect(deriveModel(hovered).screen).toBe(screen);
  });

  it('derives once per key typed, the render included', () => {
    const state: AppState = { snapshot: SNAPSHOT, ui: initialUi() };
    deriveModel(state);
    vi.mocked(searchTabs).mockClear();
    const [typed] = update(state, { type: 'query', text: 'c' });
    deriveModel(typed);
    expect(typed.ui.cursor).toBeDefined();
    expect(searchTabs).toHaveBeenCalledTimes(1);
  });
});

describe('displayUrl', () => {
  it('drops the scheme and shifts highlight ranges', () => {
    expect(displayUrl('https://www.a.test/x', [[12, 18]])).toEqual({ text: 'a.test/x', ranges: [[0, 6]] });
  });
});
