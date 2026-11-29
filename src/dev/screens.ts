import '../ui/tokens.css';
import '../ui/popup.css';
import '../ui/settings.css';
import './screens.css';
import './proto-themes.css';
import { CHOICES, DEFAULT_SETTINGS, readSettings, type Settings } from '../core/settings';
import { mountApp, type App } from '../ui/app';
import { h } from '../ui/dom';
import { mountSettings } from '../ui/settings-page';
import { applyTheme, resolveTheme, THEME_INFO } from '../ui/theme';
import { attachSpin, icosahedron, paintPixels, type PixelLines } from '../ui/icosahedron';
import { logoSvg } from '../ui/logo-svg';
import { FakeBrowser } from './fake-browser';
import { FIXTURES, type Fixture } from './fixtures';
import { MemorySettings } from './memory-settings';
import { makeSnapshot } from './perf';
import { initialUi } from '../ui/state';
// Not src/manifest.json: the dev server serves that path as the raw file, so importing it fails.
import pkg from '../../package.json';

/** `?big=2000`: only one popup, over that many generated tabs (timing in real Chrome). */
const big = Number(new URLSearchParams(location.search).get('big')) || 0;
const shown: Fixture[] = big > 0 ? [{ name: `${big} generated tabs (perf)`, state: { snapshot: makeSnapshot(big), ui: initialUi() } }] : FIXTURES;

const startSettings: Settings = readSettings({ ...DEFAULT_SETTINGS, theme: new URLSearchParams(location.search).get('theme') ?? DEFAULT_SETTINGS.theme });
/** One settings store for the whole gallery: its theme is the gallery's theme. */
const settings = new MemorySettings(startSettings);

const settingsFrame = h('div', { class: 'slot settings-frame' });
const showSettings = () => settingsFrame.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** Each fixture is a live popup over its own in-memory browser. */
function mountFixture(slot: HTMLElement, fixture: Fixture): App {
  const browser = fixture.state.snapshot ? new FakeBrowser(fixture.state.snapshot, showSettings) : null;
  return mountApp(slot, browser, fixture.state);
}


/** Prototype themes (gallery only, see proto-themes.css): `?proto=holo` wears one over every screen. */
const PROTOS = { holo: 'Holo', blueprint: 'Blueprint', glacier: 'Glacier', 'missing-link-day': 'Missing Link · day', 'missing-link-night': 'Missing Link · night' } as const;
/** Gallery tabs that force a day-and-night theme into one look (its data-variant). */
const VARIANT_OF: Partial<Record<string, { theme: string; variant: 'day' | 'night' }>> = {
  'missing-link-day': { theme: 'missing-link', variant: 'day' },
  'missing-link-night': { theme: 'missing-link', variant: 'night' },
};

type Proto = keyof typeof PROTOS;
const isProto = (v: string | null): v is Proto => v !== null && v in PROTOS;
const fromUrl = new URLSearchParams(location.search).get('proto');
let proto: Proto | null = isProto(fromUrl) ? fromUrl : null;
let currentTheme: Settings['theme'] = startSettings.theme;
let currentLook: Settings['themeLook'] = startSettings.themeLook;
/**
 * Every theme, and the prototypes after them, as a row of tabs: click to wear one
 * (saved like the settings picker), hover to preview it without leaving the current one.
 */
const themeTab = (label: string, value: string, title: string) => h('button', { class: 'theme-tab', type: 'button', 'data-theme-tab': value, title }, label);
const themeTabs = h(
  'nav',
  { class: 'theme-tabs', 'aria-label': 'Theme' },
  CHOICES.theme.map((t) => themeTab(THEME_INFO[t].name, t, THEME_INFO[t].tagline)),
  h('span', { class: 'theme-tabs-sep' }, 'Prototypes'),
  (Object.keys(PROTOS) as Proto[]).map((p) => themeTab(PROTOS[p], `proto:${p}`, 'Prototype, gallery only')),
);
const tabValue = (el: EventTarget | null) => (el as HTMLElement | null)?.closest<HTMLElement>('[data-theme-tab]')?.dataset.themeTab;
themeTabs.addEventListener('click', async (e) => {
  const value = tabValue(e.target);
  if (!value) return;
  if (value.startsWith('proto:')) {
    proto = value.slice(6) as Proto;
    applyProto();
    return;
  }
  proto = null;
  await settings.save({ ...(await settings.load()), theme: value as Settings['theme'] });
});
themeTabs.addEventListener('mouseover', (e) => {
  const value = tabValue(e.target);
  if (!value) return;
  const forced = value.startsWith('proto:') ? VARIANT_OF[value.slice(6)] : undefined;
  document.documentElement.dataset.theme = forced ? forced.theme : value.startsWith('proto:') ? value.slice(6) : resolveTheme(value as Settings['theme']);
  if (forced) document.documentElement.dataset.variant = forced.variant;
  else delete document.documentElement.dataset.variant;
});
themeTabs.addEventListener('mouseleave', () => applyProto());
function applyProto(): void {
  const root = document.documentElement;
  applyTheme(currentTheme, root, currentLook);
  const forced = proto ? VARIANT_OF[proto] : undefined;
  if (forced) {
    root.dataset.theme = forced.theme;
    root.dataset.variant = forced.variant;
  } else if (proto) root.dataset.theme = proto;
  const active = proto ? `proto:${proto}` : currentTheme;
  for (const tab of themeTabs.querySelectorAll<HTMLElement>('[data-theme-tab]')) tab.setAttribute('aria-pressed', String(tab.dataset.themeTab === active));
  const params = new URLSearchParams(location.search);
  if (proto) params.set('proto', proto);
  else params.delete('proto');
  history.replaceState(null, '', params.size ? `?${params}` : location.pathname);
}

function onSettings(s: Settings): void {
  currentTheme = s.theme;
  currentLook = s.themeLook;
  applyTheme(s.theme, undefined, s.themeLook);
  const params = new URLSearchParams(location.search);
  if (s.theme === DEFAULT_SETTINGS.theme) params.delete('theme');
  else params.set('theme', s.theme);
  history.replaceState(null, '', params.size ? `?${params}` : location.pathname);
  applyProto();
}

const figures = shown.map((fixture, i) => {
  const slot = h('div', { class: 'slot' });
  let app = mountFixture(slot, fixture);
  const reset = h('button', { class: 'btn btn--ghost', type: 'button', title: 'Back to the starting state' }, 'Reset');
  reset.addEventListener('click', () => {
    app.destroy();
    app = mountFixture(slot, fixture);
  });
  return h('figure', null, h('figcaption', null, h('span', null, `${i + 1} · ${fixture.name}`), reset), slot);
});


/** Every logo in one place: the spinning 3D one at its sizes, and the static marks and app icons. */
function logoTile(label: string, art: Node): HTMLElement {
  return h('figure', { class: 'logo-tile' }, h('div', { class: 'logo-art' }, art), h('figcaption', null, label));
}
function staticLogo(svg: string): Node {
  // Our own generated SVG string (logoSvg), not user data.
  const t = document.createElement('template');
  t.innerHTML = svg;
  return t.content;
}
/** Speed of every spinning logo here: the buttons above them. */
let logoRate = 1;
const rate = () => logoRate;
const speeds = [0.1, 0.5, 1, 2, 10];
const speedBar = h('div', { class: 'theme-tabs logo-speed', role: 'group', 'aria-label': 'Spin speed' }, speeds.map((v) => h('button', { class: 'theme-tab', type: 'button', 'data-speed': String(v), 'aria-pressed': String(v === 1) }, `${v}×`)));
speedBar.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-speed]');
  if (!b) return;
  logoRate = Number(b.dataset.speed);
  for (const x of speedBar.querySelectorAll('[data-speed]')) x.setAttribute('aria-pressed', String(x === b));
});
/** Corner cut sizes to compare (share of an edge); the middle one is the default. */
const spinning = [0.03, 0.07, 0.09].map((chamfer) => {
  const stage = icosahedron(72, chamfer);
  attachSpin(stage, false, rate);
  return logoTile(`3D, corners cut ${Math.round(chamfer * 100)}%${chamfer === 0.09 ? ' (chosen)' : ''}`, stage);
});
const small = icosahedron(44);
attachSpin(small, false, rate);
spinning.push(logoTile('3D, radius 44', small));
/**
 * App icon angle picker: drag to turn (sideways: spin, up/down: pitch), the
 * slider leans the axis. Shows the angles to pick from, at every icon size.
 */
/** The chosen app icon pose (scripts/generate-logo.ts). */
const ICON_POSE = { spin: 17, pitch: -18, lean: -41 };
const angle = { ...ICON_POSE };
const pickerArt = h('div', { class: 'angle-art', title: 'Drag to turn' });
const pickerSizes = h('div', { class: 'angle-sizes' });
const readout = h('code', { class: 'angle-readout' });
const leanInput = h('input', { type: 'range', min: '-60', max: '60', step: '1', value: String(angle.lean), 'aria-label': 'Lean' }) as HTMLInputElement;
function renderAngle(): void {
  const at = { spin: Math.round(angle.spin), pitch: Math.round(angle.pitch), lean: Math.round(angle.lean) };
  pickerArt.replaceChildren(staticLogo(logoSvg({ size: 256, ...at })));
  pickerSizes.replaceChildren(...[128, 48, 32, 16].map((size) => logoTile(`${size}px`, staticLogo(logoSvg({ size, ...at })))));
  readout.textContent = `spin ${((at.spin % 360) + 360) % 360}° · pitch ${at.pitch}° · lean ${at.lean}°`;
}
let picking: { x: number; y: number } | null = null;
pickerArt.addEventListener('pointerdown', (e) => {
  picking = { x: e.clientX, y: e.clientY };
  pickerArt.setPointerCapture(e.pointerId);
});
pickerArt.addEventListener('pointermove', (e) => {
  if (!picking) return;
  angle.spin += (e.clientX - picking.x) * 0.5;
  angle.pitch = Math.max(-60, Math.min(60, angle.pitch - (e.clientY - picking.y) * 0.3));
  picking = { x: e.clientX, y: e.clientY };
  renderAngle();
});
const endPick = () => (picking = null);
pickerArt.addEventListener('pointerup', endPick);
pickerArt.addEventListener('pointercancel', endPick);
leanInput.addEventListener('input', () => {
  angle.lean = Number(leanInput.value);
  renderAngle();
});
const resetAngle = h('button', { class: 'theme-tab', type: 'button' }, 'Reset to chosen');
resetAngle.addEventListener('click', () => {
  Object.assign(angle, ICON_POSE);
  leanInput.value = String(angle.lean);
  renderAngle();
});
renderAngle();
const anglePicker = h(
  'div',
  { class: 'logo-row angle-picker' },
  pickerArt,
  h('div', { class: 'angle-side' }, h('h3', null, 'App icon angle'), h('p', null, 'Drag the icon: sideways turns it, up and down tilts it toward you. The slider leans the axis.'), readout, h('label', { class: 'angle-lean' }, 'Lean', leanInput), h('div', { class: 'theme-tabs logo-speed' }, resetAngle), pickerSizes),
);

/**
 * Missing Link's popup logo, shown at 28px. At 14 pixels (each 2px) every style read
 * as a gold nugget; at 28 (each 1px) the faces and edges read as an icosahedron.
 * The grids, line styles and inner-edge golds side by side, at half size, the
 * popup's size and 3×, on the day and night header, at a few frames of the turn.
 */
const PX_GOLDS = ['#ffe27a', '#e3a93a', '#a8701a', '#3a2208'];
const PX_INNER = { 'shade 3': '#a8701a', mid: '#c18a2c', deep: '#8a5a12' } as const;
const PX_ANGLES = [100, 112, 124, 136, 148];
const PX_VARIANTS: { label: string; n: 14 | 28; lines: PixelLines; inner: keyof typeof PX_INNER }[] = [
  { label: '14: silhouette', n: 14, lines: 'silhouette', inner: 'shade 3' },
  { label: '14: seams, deep (before)', n: 14, lines: 'seams', inner: 'deep' },
  { label: '14: facets, deep', n: 14, lines: 'facets', inner: 'deep' },
  { label: '28: edges (chosen)', n: 28, lines: 'edges', inner: 'deep' },
  { label: '28: facets, mid', n: 28, lines: 'facets', inner: 'mid' },
  { label: '28: facets, deep', n: 28, lines: 'facets', inner: 'deep' },
];
function pxSprite(n: number, lines: PixelLines, inner: string, deg: number, scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  paintPixels(c, n, deg, [...PX_GOLDS, inner], lines);
  c.style.cssText = `width:${14 * scale}px;height:${14 * scale}px;image-rendering:pixelated;display:block`;
  return c;
}
const pixelLogoLab = h(
  'div',
  { class: 'px-lab' },
  h('h3', null, 'Missing Link popup logo: 14 or 28 pixels in its 28px box'),
  ...(['#fffaea', '#232129'] as const).map((bg) =>
    h(
      'div',
      { class: 'px-lab-sheet', style: `background:${bg};color:${bg === '#232129' ? '#efe6cf' : '#2a2414'}` },
      PX_VARIANTS.map((v) =>
        h(
          'div',
          { class: 'px-lab-row' },
          h('span', { class: 'px-lab-label' }, v.label),
          pxSprite(v.n, v.lines, PX_INNER[v.inner], 100, 1),
          ...PX_ANGLES.map((deg) => pxSprite(v.n, v.lines, PX_INNER[v.inner], deg, 2)),
          pxSprite(v.n, v.lines, PX_INNER[v.inner], 112, 6),
        ),
      ),
    ),
  ),
);

const logosSection = h(
  'section',
  { class: 'gallery-logos' },
  h('h2', null, 'Logos'),
  speedBar,
  h('div', { class: 'logo-row' }, spinning),
  anglePicker,
  h(
    'div',
    { class: 'logo-row' },
    logoTile('Popup brand mark, 28px', staticLogo(logoSvg({ size: 28, spin: 100, pitch: -18, background: null, color: 'currentColor', weight: 2.4, dashes: 3, hiddenOpacity: 0.5 }))),
    logoTile('Toolbar badge preview, 18px', staticLogo(logoSvg({ size: 18, spin: 100, pitch: -18, background: null, color: 'currentColor', weight: 2.6, dashes: 2, hiddenOpacity: 0.5 }))),
    ...[128, 48, 32, 16].map((size) => logoTile(`App icon, ${size}px`, staticLogo(logoSvg({ size, ...ICON_POSE })))),
  ),
  pixelLogoLab,
);

const resetSettings = h('button', { class: 'btn btn--ghost', type: 'button', title: 'Back to the default settings' }, 'Reset');
/** The settings page's opening intro (a theme may have one: Missing Link), replayed on demand. */
const replayIntro = h('button', { class: 'btn btn--ghost', type: 'button', title: 'Play the intro the settings page shows when it opens' }, 'Replay intro');
let introTimer = 0;
function playIntro(): void {
  delete settingsFrame.dataset.intro;
  clearTimeout(introTimer);
  // Next frame, so the animations start over.
  requestAnimationFrame(() => {
    settingsFrame.dataset.intro = '';
    introTimer = window.setTimeout(() => delete settingsFrame.dataset.intro, 6000);
  });
}
replayIntro.addEventListener('click', playIntro);
/** Pinning happens in Chrome's own menu; here a button stands in for it. */
let pinned = true;
const pinButton = h('button', { class: 'btn btn--ghost', type: 'button', title: 'Pretend to pin or unpin ATO in Chrome' });
const syncPin = () => (pinButton.textContent = pinned ? 'Simulate: unpin ATO' : 'Simulate: pin ATO');
syncPin();
resetSettings.addEventListener('click', () => void settings.save(startSettings));

document.body.replaceChildren(
  h(
    'header',
    { class: 'gallery-head' },
    h('h1', null, 'ATO 3 — design gallery'),
    h('p', null, 'Popups, the settings page and the logos, all live. Click, type, or focus a popup and use the keyboard; the gear in any popup jumps to the settings page. Drag the 3D logos to spin them.'),
  ),
  themeTabs,
  h('main', { class: 'gallery' }, figures),
  h(
    'section',
    { class: 'gallery-settings' },
    h('figure', null, h('figcaption', null, h('span', null, 'Settings page (options page, opened in a tab)'), h('span', null, replayIntro, pinButton, resetSettings)), settingsFrame),
  ),
  logosSection,
);

void mountSettings(settingsFrame, settings, { version: `${pkg.version}-dev`, onChange: onSettings }).then((page) => {
  page.setPinned(pinned);
  pinButton.addEventListener('click', () => {
    pinned = !pinned;
    page.setPinned(pinned);
    syncPin();
  });
});
