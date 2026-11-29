/**
 * The README's search GIF (docs/screenshots/search.gif): the popup in Graphite, typing "chrome",
 * stepping down the results, then url:github turning into a chip. Recorded in real time from
 * /dev/reel.html via a CDP screencast, like story.mjs.
 * Args: frames dir. Writes frames plus list.txt (an ffmpeg concat list with each frame's real duration).
 * Needs the dev server on port 5199 and playwright-core; see README.md.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
const [dir = '/tmp/search'] = process.argv.slice(2);
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 560, height: 720 } });
await page.goto('http://localhost:5199/dev/reel.html?theme=graphite', { waitUntil: 'networkidle' });
await page.focus('input');
await page.waitForTimeout(800);
const cdp = await page.context().newCDPSession(page);
const frames = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const f = dir + '/f' + String(frames.length).padStart(5, '0') + '.png';
  writeFileSync(f, Buffer.from(data, 'base64'));
  frames.push({ f, t: metadata.timestamp });
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
const w = (ms) => page.waitForTimeout(ms);
await w(1200);
for (const ch of 'chrome') { await page.keyboard.type(ch); await w(170); }
await w(1400);
for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowDown'); await w(i < 2 ? 650 : 1100); }
await page.focus('input'); await page.fill('input', ''); await w(700);
for (const ch of 'url:github') { await page.keyboard.type(ch); await w(170); }
await w(2200);
await cdp.send('Page.stopScreencast');
const lines = [];
for (let i = 0; i < frames.length; i++) {
  const d = (i + 1 < frames.length ? frames[i + 1].t : frames[i].t + 1.5) - frames[i].t;
  lines.push("file '" + frames[i].f + "'", 'duration ' + Math.max(0.02, d).toFixed(3));
}
lines.push("file '" + frames[frames.length - 1].f + "'");
writeFileSync(dir + '/list.txt', lines.join('\n') + '\n');
await browser.close();
