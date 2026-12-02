// Test Chroma Surge in headless Chromium: take the 4 ?shot= screenshots, then play the real
// game (start it, steer, flip colour, pause), logging every request URL and every console
// error. Screenshots are 1280x720 JPEGs, each under the 256 KiB cap.
import { chromium } from '/home/hatch/workspace/makefun/token-radar/node_modules/playwright-core/index.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';

const PORT = 8934;
const REPO = '/home/hatch/workspace/makefun/arcade-game/repo';
const OUT = `${REPO}/screenshots`;
mkdirSync(OUT, { recursive: true });

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: REPO, stdio: 'pipe' });
await new Promise((resolve) => {
  server.stdout.on('data', () => resolve());
  setTimeout(resolve, 3000);
});

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
const requests = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
page.on('pageerror', (err) => errors.push(String(err)));
page.on('request', (req) => requests.push(req.url()));

const shots = [
  { name: '1-start.jpg', query: '?shot=start&seed=7' },
  { name: '2-play.jpg', query: '?shot=play&seed=21' },
  { name: '3-surge.jpg', query: '?shot=surge&seed=7' },
  { name: '4-end.jpg', query: '?shot=end&seed=7' },
];
for (const s of shots) {
  await page.goto(`http://127.0.0.1:${PORT}/${s.query}`, { waitUntil: 'load' });
  try {
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 30000 });
  } catch {
    console.log(s.name, 'TIMEOUT waiting for __shotReady');
    continue;
  }
  await page.waitForTimeout(200);
  const buf = await page.screenshot({ type: 'jpeg', quality: 82 });
  writeFileSync(`${OUT}/${s.name}`, buf);
  console.log(s.name, buf.length, 'bytes');
}

// --- Play the real game: start, steer with keys, flip, pause, resume ---
await page.goto(`http://127.0.0.1:${PORT}/?seed=7`, { waitUntil: 'load' });
await page.waitForTimeout(800);
const state = () => page.evaluate(() => document.getElementById('status').textContent);
console.log('title status:', JSON.stringify(await state()));
await page.keyboard.press('Space');
await page.waitForTimeout(500);
console.log('after start:', JSON.stringify(await state()));
await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(700);
await page.keyboard.up('ArrowLeft');
await page.keyboard.press('Space');
await page.waitForTimeout(1500);
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(700);
await page.keyboard.up('ArrowRight');
// Mouse steering + click flip.
await page.mouse.move(640, 400);
await page.waitForTimeout(800);
await page.mouse.click(640, 400);
await page.waitForTimeout(500);
await page.keyboard.press('KeyP');
await page.waitForTimeout(300);
console.log('after pause:', JSON.stringify(await state()));
await page.keyboard.press('KeyP');
await page.waitForTimeout(2500);
console.log('after resume +2.5s:', JSON.stringify(await state()));
const playShot = await page.screenshot({ type: 'jpeg', quality: 82 });
writeFileSync('/tmp/chroma-surge-play-check.jpg', playShot);
console.log('live play check shot bytes:', playShot.length);

const badRequests = requests.filter((u) => !u.startsWith(`http://127.0.0.1:${PORT}/`) && !u.startsWith('data:'));
console.log('total requests:', requests.length, 'non-local:', badRequests.length ? badRequests : 'none');
console.log('console errors:', errors.length ? errors : 'none');
await browser.close();
server.kill();
console.log('done');
