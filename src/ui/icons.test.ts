// @vitest-environment happy-dom
import { describe, expect, test, vi } from 'vitest';
import { icon, type IconName } from './icons';

const NAMES: IconName[] = [
  'search', 'gear', 'sliders', 'close', 'chevron', 'back', 'newWindow', 'check',
  'audio', 'muted', 'puzzle', 'pin', 'caretRight', 'caretDown',
];

/** The markup each icon had when it was parsed on every call (before #61). */
const EXPECTED_BODY: Record<IconName, string> = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"></circle><path d="m15.5 15.5 5 5"></path>',
  gear: '<path d="M10.08 4.85L10.35 2.14L13.65 2.14L13.92 4.85A7.4 7.4 0 0 1 15.70 5.59L17.81 3.86L20.14 6.19L18.41 8.30A7.4 7.4 0 0 1 19.15 10.08L21.86 10.35L21.86 13.65L19.15 13.92A7.4 7.4 0 0 1 18.41 15.70L20.14 17.81L17.81 20.14L15.70 18.41A7.4 7.4 0 0 1 13.92 19.15L13.65 21.86L10.35 21.86L10.08 19.15A7.4 7.4 0 0 1 8.30 18.41L6.19 20.14L3.86 17.81L5.59 15.70A7.4 7.4 0 0 1 4.85 13.92L2.14 13.65L2.14 10.35L4.85 10.08A7.4 7.4 0 0 1 5.59 8.30L3.86 6.19L6.19 3.86L8.30 5.59A7.4 7.4 0 0 1 10.08 4.85Z"></path><circle cx="12" cy="12" r="3"></circle>',
  sliders: '<path d="M3.5 7h9.5M17 7h3.5M3.5 12h3.5M11 12h9.5M3.5 17h11.5M19 17h1.5"></path><circle cx="15" cy="7" r="2"></circle><circle cx="9" cy="12" r="2"></circle><circle cx="17" cy="17" r="2"></circle>',
  close: '<path d="m2.5 2.5 7 7m0-7-7 7"></path>',
  chevron: '<path d="m3 4.5 3 3 3-3"></path>',
  back: '<path d="M7.5 2.5 4 6l3.5 3.5"></path>',
  newWindow: '<rect x="3.5" y="6.5" width="14" height="13" rx="2"></rect><path d="M3.5 10.5h14M14 3.5h6.5V10M20.5 3.5l-6 6"></path>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"></path>',
  audio: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"></path><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"></path>',
  muted: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"></path><path d="m16 9.5 5 5m0-5-5 5"></path>',
  puzzle: '<path d="M9 4.5a2 2 0 0 1 4 0V6h4v4h1.5a2 2 0 0 1 0 4H17v4.5H5V14h1.5a2 2 0 0 0 0-4H5V6h4z"></path>',
  pin: '<path d="M9 3h6l-1 6 4 3v2H6v-2l4-3zM12 14v7"></path>',
  caretRight: '<path d="M4 2l4 4-4 4z"></path>',
  caretDown: '<path d="M2 4h8l-4 4z"></path>',
};

/** Where `innerHTML` is defined for an SVG element in this DOM. */
function innerHTMLOwner(): object {
  let p: object | null = Object.getPrototypeOf(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
  while (p && !Object.getOwnPropertyDescriptor(p, 'innerHTML')) p = Object.getPrototypeOf(p);
  if (!p) throw new Error('no innerHTML');
  return p;
}

describe('icon', () => {
  test('each icon draws its markup, with the attributes in the same order as before', () => {
    for (const name of NAMES) {
      const svg = icon(name, 14);
      expect(svg.innerHTML).toBe(EXPECTED_BODY[name]);
      const names = [...svg.attributes].map((a) => a.name);
      expect(names.slice(0, 3)).toEqual(['width', 'height', 'viewBox']);
      expect(names.at(-1)).toBe('aria-hidden');
    }
  });

  test('size and label belong to each call', () => {
    const a = icon('close', 12);
    const b = icon('close', 18, 'Close tab');
    const c = icon('close', 12);
    expect(a.getAttribute('width')).toBe('12');
    expect(a.getAttribute('aria-hidden')).toBe('true');
    expect(a.hasAttribute('role')).toBe(false);
    expect(b.getAttribute('width')).toBe('18');
    expect(b.getAttribute('height')).toBe('18');
    expect(b.getAttribute('role')).toBe('img');
    expect(b.getAttribute('aria-label')).toBe('Close tab');
    expect(b.hasAttribute('aria-hidden')).toBe(false);
    expect(c.outerHTML).toBe(a.outerHTML);
  });

  test('every call returns a new node; changing one leaves the next alone', () => {
    const a = icon('gear', 18);
    const b = icon('gear', 18);
    expect(a).not.toBe(b);
    expect(a.isEqualNode(b)).toBe(true);
    expect(a.firstChild).not.toBe(b.firstChild);
    a.setAttribute('class', 'x');
    a.firstElementChild!.setAttribute('d', 'M0 0');
    a.append(document.createElementNS('http://www.w3.org/2000/svg', 'circle'));
    const c = icon('gear', 18);
    expect(c.isEqualNode(b)).toBe(true);
    expect(c.hasAttribute('class')).toBe(false);
  });

  test('parses each definition at most once per document', () => {
    const owner = innerHTMLOwner();
    const set = vi.spyOn(owner as { innerHTML: string }, 'innerHTML', 'set');
    try {
      for (let i = 0; i < 50; i++) for (const name of NAMES) icon(name, 12, i % 2 ? 'x' : undefined);
      expect(set.mock.calls.length).toBeLessThanOrEqual(NAMES.length);
    } finally {
      set.mockRestore();
    }
  });
});
