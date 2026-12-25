// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Snapshot } from '../core/types';
import { FakeBrowser } from '../dev/fake-browser';
import { SNAPSHOT } from '../dev/fixtures';
import { mountApp, type App } from './app';
import { startOpening } from './opening';
import { initialUi } from './state';

/** A browser whose replies the test releases, noting what is asked of it and in which order. */
class SlowBrowser extends FakeBrowser {
  calls: string[] = [];
  replies: { resolve: (s: Snapshot) => void; reject: (e: Error) => void }[] = [];
  changed = () => {};
  unsubscribed = vi.fn();
  override snapshot(): Promise<Snapshot> {
    this.calls.push('snapshot');
    return new Promise((resolve, reject) => this.replies.push({ resolve, reject }));
  }
  override subscribe(listener: () => void): () => void {
    this.calls.push('subscribe');
    this.changed = listener;
    return this.unsubscribed;
  }
}

const settle = () => new Promise((r) => setTimeout(r, 0));
const titled = (title: string): Snapshot => ({ ...SNAPSHOT, tabs: SNAPSHOT.tabs.map((t, i) => (i === 0 ? { ...t, title } : t)) });

let app: App | undefined;
afterEach(() => {
  app?.destroy();
  document.body.replaceChildren();
});

function open(browser: SlowBrowser, opening: ReturnType<typeof startOpening>) {
  const container = document.createElement('div');
  document.body.append(container);
  app = mountApp(container, browser, { snapshot: opening.arrived(), ui: initialUi() }, { autofocus: true, opening });
  return { container, screen: () => container.querySelector<HTMLElement>('.popup')!.dataset.screen, title: () => container.querySelector(`[data-key="tab:${SNAPSHOT.tabs[0]!.id}"] .row-title`)?.textContent };
}

describe('opening the popup', () => {
  it('listens before it reads, and reads once', async () => {
    const browser = new SlowBrowser(SNAPSHOT);
    const opening = startOpening(browser);
    expect(browser.calls).toEqual(['subscribe', 'snapshot']);
    const { screen } = open(browser, opening);
    expect(screen()).toBe('loading');
    browser.replies[0]!.resolve(SNAPSHOT);
    await settle();
    expect(screen()).toBe('tabs');
    expect(browser.calls).toEqual(['subscribe', 'snapshot']);
  });

  it('opens straight on the tabs when they came before the settings, search focused', async () => {
    const browser = new SlowBrowser(SNAPSHOT);
    const opening = startOpening(browser);
    browser.replies[0]!.resolve(SNAPSHOT);
    await settle();
    const { screen, container } = open(browser, opening);
    expect(screen()).toBe('tabs');
    expect(document.activeElement).toBe(container.querySelector('input[name="q"]'));
    expect(browser.calls).toEqual(['subscribe', 'snapshot']);
  });

  it('loses no change made between the first read and the mount, whichever reply comes first', async () => {
    for (const order of [[0, 1], [1, 0]]) {
      const browser = new SlowBrowser(SNAPSHOT);
      const opening = startOpening(browser);
      browser.changed();
      const { title } = open(browser, opening);
      expect(browser.replies).toHaveLength(2);
      const answers = [titled('before'), titled('after')];
      for (const i of order) {
        browser.replies[i]!.resolve(answers[i]!);
        await settle();
      }
      expect(title()).toBe('after');
      app!.destroy();
    }
  });

  it('asks again when the first read fails, before or after the mount', async () => {
    for (const early of [true, false]) {
      const browser = new SlowBrowser(SNAPSHOT);
      const opening = startOpening(browser);
      if (early) browser.replies[0]!.reject(new Error('no'));
      await settle();
      const { screen } = open(browser, opening);
      if (!early) browser.replies[0]!.reject(new Error('no'));
      await settle();
      expect(screen()).toBe('loading');
      browser.replies[1]!.resolve(SNAPSHOT);
      await settle();
      expect(screen()).toBe('tabs');
      app!.destroy();
    }
  });

  it('stops listening when the popup goes', () => {
    const browser = new SlowBrowser(SNAPSHOT);
    open(browser, startOpening(browser));
    app!.destroy();
    expect(browser.unsubscribed).toHaveBeenCalledTimes(1);
  });
});
