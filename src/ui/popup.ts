import { brandBar, duplicateStrip, nowPlaying, hintFooter, searchBar, searchTips, selectionBar, toast, viewBar, type Hint } from './chrome';
import { h, type Child } from './dom';
import { helpPanel } from './help';
import { num, plural } from './format';
import type { PopupModel } from './model';
import { closeCount, reviewDone, reviewHeader, reviewPolicy, reviewSets } from './review';
import { siteGroup, tabRow } from './rows';
import { windowGroup } from './windows';

function hintsFor(m: PopupModel): Hint[] {
  // The popup opens in search, where plain ⌫ edits the text: show the key that closes from there.
  const del = m.searchFocused ? '⌘⌫' : '⌫';
  switch (m.screen.kind) {
    case 'loading':
      return [];
    case 'tabs':
      return [['↑↓', 'move'], ['↵', 'go'], [del, 'close'], ['U', 'unload'], ['X', 'select']];
    case 'sites':
      return [['←→', 'fold'], [del, 'close site'], ['U', 'unload site'], ['S', 'windows']];
    case 'windows':
      return [['←→', 'fold'], ['↵', 'focus'], ['M', 'merge'], [del, 'close'], ['S', 'tabs']];
    case 'search':
      return [['↑↓', 'move'], ['↵', 'go'], ['⌘⌫', 'close all'], ['Esc', 'clear']];
    case 'review':
      return m.screen.sets.length === 0 ? [['←', 'back']] : [['Space', 'keep/close'], [del, 'close'], ['⌘D', `close ${num(closeCount(m.screen.sets))}`], ['←', 'back']];
  }
}

/**
 * The scrolling list. Its key changes with the screen, so switching screens
 * swaps in a fresh element (and its enter animation) instead of morphing rows.
 * Search keeps the key of the view under it: typing and clearing morph the same
 * list, so no theme replays its screen entrance on a keystroke.
 * `same`: the one on the page is right as it is, so only a stand-in is drawn (see `morph`).
 */
function list(same: boolean, screen: string, attrs: Record<string, string>, children: () => Child[]): HTMLElement {
  const key = `list:${screen}`;
  return same ? h('div', { 'data-key': key, 'data-morph-same': '' }) : h('div', { class: 'list', 'data-key': key, ...attrs }, ...children());
}

/** Header + list for the active screen. */
function body(m: PopupModel, same: boolean): Child[] {
  const s = m.screen;
  const sel = m.selection;
  switch (s.kind) {
    case 'loading':
      return [viewBar(m), list(same, 'loading', { 'aria-busy': 'true' }, () => [h('p', { class: 'empty' }, 'Reading tabs…')])];
    case 'tabs':
      return [
        viewBar(m),
        list(
          same,
          'tabs',
          { role: 'listbox', 'aria-label': 'Tabs', 'aria-multiselectable': sel ? 'true' : 'false' },
          () => [
            s.rows.map((r) => tabRow(r, { cursor: m.cursor === `tab:${r.id}`, selected: sel ? sel.has(r.id) : undefined })),
            s.rows.length === 0 && h('p', { class: 'empty' }, 'No tabs in this window.'),
          ],
        ),
      ];
    case 'sites':
      return [viewBar(m), list(same, 'sites', { role: 'tree', 'aria-label': 'Sites', 'aria-multiselectable': sel ? 'true' : 'false' }, () => s.groups.map((g) => siteGroup(g, m.cursor, sel)))];
    case 'windows':
      return [viewBar(m), list(same, 'windows', { role: 'tree', 'aria-label': 'Windows', 'aria-multiselectable': sel ? 'true' : 'false' }, () => s.windows.map((w) => windowGroup(w, m.cursor, sel)))];
    case 'search': {
      const n = s.total;
      const hidden = s.total - s.results.length;
      return [
        searchTips(s.mode, s.field),
        h(
          'div',
          { class: 'head head--results' },
          h('h2', null, plural(n, 'match', 'matches'), n > 0 && h('span', null, ` · ${plural(s.windowCount, 'window')}`)),
          n > 0 && h('button', { class: 'btn', type: 'button', 'data-action': 'unload-results' }, `Unload ${num(n)}`),
          n > 0 && h('button', { class: 'btn', type: 'button', 'data-action': 'move-results', title: 'Gather into a new window (M)' }, 'Move'),
          n > 0 &&
            (s.extra === undefined
              ? h('button', { class: 'btn btn--danger', type: 'button', 'data-action': 'close-results' }, `Close ${num(n)}`)
              : h(
                  'button',
                  { class: 'btn btn--danger', type: 'button', 'data-action': 'close-results', disabled: s.extra === 0, title: 'Closes the extra copies; one of each stays' },
                  `Close ${plural(s.extra, 'extra', 'extras')}`,
                )),
        ),
        list(
          same,
          s.view,
          { role: 'listbox', 'aria-label': 'Search results' },
          () => [
            s.results.map((r) => tabRow(r, { cursor: m.cursor === `tab:${r.id}` })),
            n === 0 && s.field === 'dupe'
              ? h('p', { class: 'empty' }, s.text.trim() ? `No duplicated tabs match “${s.text.trim()}”.` : 'No duplicates. Every tab is open once.')
              : n === 0 && !s.text.trim()
              ? h('p', { class: 'empty' }, `Type to search ${s.field === 'title' ? 'tab titles' : 'URLs'}.`)
              : n === 0
              ? h('p', { class: 'empty' }, `No tabs match “${s.query}”.`)
              : hidden > 0
              ? h(
                  'p',
                  { class: 'note note--more' },
                  `+${plural(hidden, 'more match', 'more matches')} · keep typing to narrow, or `,
                  h('button', { class: 'btn btn--ghost', type: 'button', 'data-action': 'show-all-results' }, 'Show all'),
                )
              : h('p', { class: 'note' }, 'Search covers every window. ', h('kbd', { class: 'k k--box' }, 'Esc'), ' clears it and returns to where you were.'),
          ],
        ),
      ];
    }
    case 'review':
      return [
        s.sets.length > 0 && reviewPolicy(s),
        list(
          same,
          'review',
          { role: 'tree', 'aria-label': 'Duplicates: Space switches keep and close' },
          () => [reviewSets(s, m.cursor), s.sets.length === 0 && reviewDone()],
        ),
      ];
  }
}

/**
 * Render the whole popup for a model. Pure: same model, same DOM. `shown` is the model
 * the page shows now: when nothing its list draws has changed, a stand-in takes the
 * list's place and `morph` leaves the rows alone, so a toast costs a toast, not the list.
 */
export function renderPopup(m: PopupModel, shown?: PopupModel): HTMLElement {
  const same = shown !== undefined && shown.screen === m.screen && shown.cursor === m.cursor && shown.selection === m.selection;
  const { kind } = m.screen;
  return h(
    'div',
    { class: 'popup', tabindex: -1, 'data-screen': kind },
    brandBar(),
    m.screen.kind === 'review' ? reviewHeader(m.screen) : searchBar(m),
    kind !== 'review' && kind !== 'search' && duplicateStrip(m),
    (kind === 'tabs' || kind === 'sites' || kind === 'windows') && nowPlaying(m.playing, m.cursor),
    body(m, same),
    m.toast && toast(m.toast),
    m.helpOpen && helpPanel(),
    m.selection ? selectionBar(m.selection.size) : hintFooter(hintsFor(m)),
  );
}
