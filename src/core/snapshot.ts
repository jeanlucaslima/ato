/** Comparing browser snapshots. */
import type { Snapshot } from './types';

/** Same fields with the same values, one level deep. */
function sameFields<T extends object>(a: T, b: T): boolean {
  const keys = Object.keys(a) as (keyof T)[];
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && a[key] === b[key]);
}

function sameList<T extends object>(a: readonly T[] = [], b: readonly T[] = []): boolean {
  return a.length === b.length && a.every((item, i) => sameFields(item, b[i]!));
}

/**
 * Do two snapshots show the same browser? Everything counts but `now`, which is
 * new every time: a list redrawn only for that would show the same tabs, with ages
 * at most a little older.
 */
export function sameBrowser(a: Snapshot, b: Snapshot): boolean {
  return a.focusedWindowId === b.focusedWindowId && sameList(a.tabs, b.tabs) && sameList(a.groups, b.groups);
}
