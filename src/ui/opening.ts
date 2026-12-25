/**
 * The popup's first look at the browser, started before the settings are read (the
 * snapshot needs none of them), so the two overlap instead of queueing.
 */
import type { Snapshot } from '../core/types';
import type { BrowserPort } from './browser';

export interface Opening {
  /** The first snapshot, still on its way or not. */
  snapshot: Promise<Snapshot>;
  /** That snapshot if it is already here, so the popup can open on it with no loading screen. */
  arrived(): Snapshot | null;
  /** Take over the browser's change events; one that came before anyone followed is passed on at once. */
  follow(listener: () => void): () => void;
}

/** Listen first, then read: whatever changes after the read is heard. */
export function startOpening(browser: BrowserPort): Opening {
  let listener: (() => void) | null = null;
  let missed = false;
  let here: Snapshot | null = null;
  const unsubscribe = browser.subscribe(() => {
    if (listener) listener();
    else missed = true;
  });
  const snapshot = browser.snapshot();
  snapshot.then(
    (s) => (here = s),
    () => undefined, // whoever mounts the popup handles it
  );
  return {
    snapshot,
    arrived: () => here,
    follow(next) {
      listener = next;
      if (missed) next();
      return unsubscribe;
    },
  };
}
