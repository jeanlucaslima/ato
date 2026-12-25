import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { GROUPED } from '../dev/fixtures';
import { sameBrowser } from './snapshot';
import type { Snapshot, Tab } from './types';

const copy = (s: Snapshot): Snapshot => ({ ...s, tabs: s.tabs.map((t) => ({ ...t })), groups: s.groups?.map((g) => ({ ...g })) });

describe('sameBrowser', () => {
  it('holds for a fresh read of an unchanged browser, whenever it was taken', () => {
    expect(sameBrowser(GROUPED, { ...copy(GROUPED), now: GROUPED.now + 60_000 })).toBe(true);
  });

  it('sees a change to any field of any tab', () => {
    const changes: Partial<Tab>[] = [
      { id: -5 }, { windowId: 99 }, { index: 99 }, { title: 'new' }, { url: 'https://new.test/' }, { favIconUrl: 'new.png' }, { active: 'x' as never }, { pinned: 'x' as never },
      { audible: 'x' as never }, { muted: 'x' as never }, { discarded: 'x' as never }, { splitViewId: 99 }, { groupId: 99 }, { lastAccessed: 1 },
    ];
    fc.assert(
      fc.property(fc.nat(GROUPED.tabs.length - 1), fc.constantFrom(...changes), (at, change) => {
        const next = copy(GROUPED);
        return !sameBrowser(GROUPED, { ...next, tabs: next.tabs.map((t, i) => (i === at ? { ...t, ...change } : t)) });
      }),
    );
  });

  it('sees tabs come, go and move, groups change, and the focus move to another window', () => {
    const [first, ...rest] = GROUPED.tabs;
    const [group, ...groups] = GROUPED.groups!;
    expect(sameBrowser(GROUPED, { ...GROUPED, tabs: rest })).toBe(false);
    expect(sameBrowser({ ...GROUPED, tabs: rest }, GROUPED)).toBe(false);
    expect(sameBrowser(GROUPED, { ...GROUPED, tabs: [...rest, first!] })).toBe(false);
    expect(sameBrowser(GROUPED, { ...GROUPED, groups })).toBe(false);
    expect(sameBrowser(GROUPED, { ...GROUPED, groups: [{ ...group!, title: 'Renamed' }, ...groups] })).toBe(false);
    expect(sameBrowser(GROUPED, { ...GROUPED, focusedWindowId: 99 })).toBe(false);
  });
});
