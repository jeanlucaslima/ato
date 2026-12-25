import '../ui/tokens.css';
import '../ui/popup.css';
import { DEFAULT_SETTINGS, policyOf } from '../core/settings';
import { mountApp } from '../ui/app';
import { ChromeBrowser } from '../ui/chrome-browser';
import { ChromeSettings } from '../ui/chrome-settings';
import { startOpening } from '../ui/opening';
import { initialUi } from '../ui/state';
import { applyTheme, followSystemTheme } from '../ui/theme';

async function main(): Promise<void> {
  // Tabs and settings are read side by side. Settings still hold the first paint: they
  // carry the theme, the view and the scope.
  const browser = new ChromeBrowser();
  const opening = startOpening(browser);
  const store = new ChromeSettings();
  const settings = await store.load().catch(() => DEFAULT_SETTINGS);
  let look = { theme: settings.theme, themeLook: settings.themeLook };
  applyTheme(look.theme, undefined, look.themeLook);
  followSystemTheme(() => look);
  const ui = initialUi({ view: settings.view, scope: settings.scope, policy: policyOf(settings) });
  const root = document.getElementById('app') ?? document.body;
  const app = mountApp(root, browser, { snapshot: opening.arrived(), ui }, { autofocus: true, opening });
  // Changes made on the settings page while the popup is open apply at once.
  // View and scope are only where the popup starts, so they wait for the next open.
  store.subscribe((next) => {
    look = { theme: next.theme, themeLook: next.themeLook };
    applyTheme(look.theme, undefined, look.themeLook);
    app.dispatch({ type: 'policy', policy: policyOf(next) });
  });
}

void main();
