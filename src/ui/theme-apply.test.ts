// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { applyTheme } from './theme';

describe('applyTheme', () => {
  it('keeps a day-and-night theme on the chosen look, and lets it follow the OS on auto', () => {
    const root = document.createElement('div');
    applyTheme('missing-link', root, 'day');
    expect(root.dataset).toMatchObject({ theme: 'missing-link', variant: 'day' });
    applyTheme('missing-link', root, 'night');
    expect(root.dataset.variant).toBe('night');
    applyTheme('missing-link', root, 'auto');
    expect(root.dataset.variant).toBeUndefined();
  });

  it('gives a theme with one look no variant, and leaves the variant alone without a look', () => {
    const root = document.createElement('div');
    applyTheme('missing-link', root, 'day');
    applyTheme('nebula', root, 'day');
    expect(root.dataset.variant).toBeUndefined();
    root.dataset.variant = 'night';
    applyTheme('missing-link', root);
    expect(root.dataset.variant).toBe('night');
  });
});
