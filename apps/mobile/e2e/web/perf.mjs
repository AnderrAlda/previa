// Rendimiento (#97), after `verify.sh demo`: demo@previa.test on the web export. Measures what the issue
// asks for and writes it to $OUT/perf.json: the cold start to the first feed photo (median of 3, CPU
// throttled 4x like a mid phone), the JavaScript and image bytes it pulls, the Supabase requests each tab
// makes, and the long tasks while scrolling the feed. Not in v1.sh: it needs the demo data loaded.
// Run through .claude/skills/verify/scripts/verify.sh (sets APP_URL and OUT).
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const RUNS = 3;
// Two photos a card: what the window around the screen holds (8 measured with FlatList windowSize 5),
// with room for one more card on a slow runner; the first page alone is 20.
const MAX_STARTUP_PHOTOS = 10;
// A query per card or per avatar shows up as one path asked for again and again on the same screen.
const MAX_SAME_REQUEST = 3;
const viewport = { width: 390, height: 844 };
const browser = await chromium.launch();
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const kb = (bytes) => Math.round(bytes / 1024);

// Counts what a page asks the network for, by kind; Supabase REST/RPC calls are named by path.
// Counts are taken as each response arrives; byte sizes come once the body is in, so read them through
// settled() after the page goes quiet.
function tally(page) {
  const t = { js: 0, img: 0, imgCount: 0, photos: 0, api: [], pending: [] };
  page.on('response', (res) => {
    const url = new URL(res.url());
    const type = res.request().resourceType();
    const add = (key) =>
      t.pending.push(
        res
          .finished()
          .then(() => res.request().sizes())
          .then((s) => (t[key] += s.responseBodySize))
          .catch(() => {}),
      );
    if (type === 'script') add('js');
    else if (type === 'image') {
      add('img');
      t.imgCount += 1;
      if (url.pathname.includes('/checkin-photos/')) t.photos += 1;
    } else if (url.pathname.startsWith('/rest/') || url.pathname.startsWith('/storage/'))
      // Named by what is read, not by which rows: a read per card repeats the same select with other ids.
      t.api.push(
        `${res.request().method()} ${url.pathname.replace(/^\/(rest|storage)\/v1/, '')}` +
          (url.searchParams.has('select') ? `?select=${url.searchParams.get('select')}` : ''),
      );
  });
  t.settled = async () => {
    await page.waitForLoadState('networkidle');
    await Promise.all(t.pending);
  };
  return t;
}

// Fails on a read asked for more than MAX_SAME_REQUEST times by one screen.
function noRepeats(screen, api) {
  const count = {};
  for (const call of api) count[call] = (count[call] ?? 0) + 1;
  const worst = Object.entries(count).filter(([, n]) => n > MAX_SAME_REQUEST);
  if (worst.length > 0) throw new Error(`${screen} repeats requests: ${worst.map(([c, n]) => `${n}x ${c}`).join(', ')}`);
}

try {
  // One sign-in; every measured run reuses its session in a fresh context with an empty HTTP cache.
  const login = await browser.newContext({ locale: 'es-ES', viewport });
  const first = await login.newPage();
  await signIn(first, APP_URL, 'demo@previa.test');
  const storageState = await login.storageState();
  await login.close();

  const cold = [];
  let startup;
  for (let i = 0; i < RUNS; i++) {
    const context = await browser.newContext({ locale: 'es-ES', viewport, storageState });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t = tally(page);
    const start = Date.now();
    await page.goto(APP_URL);
    // The first card's front photo, decoded and painted.
    const photo = page.getByRole('img', { name: /^foto de / }).first();
    await photo.waitFor();
    await page.waitForFunction(() => {
      const img = document.querySelector('[aria-label^="foto de "] img, img[alt^="foto de "]');
      return img?.complete && img.naturalWidth > 0;
    });
    cold.push(Date.now() - start);
    await t.settled();
    startup = { js: kb(t.js), img: kb(t.img), imgCount: t.imgCount, photos: t.photos, api: [...t.api] };
    // Budget: opening the app downloads the photos of the cards near the screen, not the whole first page.
    if (startup.photos > MAX_STARTUP_PHOTOS)
      throw new Error(`run ${i + 1}: the feed downloaded ${startup.photos} photos on open (budget ${MAX_STARTUP_PHOTOS})`);
    noRepeats('noche', startup.api);

    if (i === RUNS - 1) {
      await page.screenshot({ path: `${OUT}/perf-noche.png` });
      // Scroll the feed to its end in steps and count the main-thread work longer than 50 ms.
      await page.evaluate(() => {
        window.__long = [];
        new PerformanceObserver((l) => window.__long.push(...l.getEntries().map((e) => e.duration))).observe({
          type: 'longtask',
        });
      });
      const before = { img: t.img, imgCount: t.imgCount };
      await page.mouse.move(195, 500);
      for (let s = 0; s < 30; s++) {
        await page.mouse.wheel(0, 400);
        await page.waitForTimeout(150);
      }
      await t.settled();
      const long = await page.evaluate(() => window.__long);
      const scroll = {
        longTasks: long.length,
        blockingMs: Math.round(long.reduce((sum, d) => sum + Math.max(0, d - 50), 0)),
        worstMs: Math.round(Math.max(0, ...long)),
        img: kb(t.img - before.img),
        imgCount: t.imgCount - before.imgCount,
        cards: await page.getByRole('img', { name: /^foto de / }).count(),
      };

      // The requests each tab makes the first time it opens (noche: coming back to it).
      const tabs = {};
      for (const tab of ['buscar', 'listas', 'tu', 'index']) {
        const at = t.api.length;
        await page.getByTestId(`tab-${tab}`).click();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(500);
        tabs[tab] = t.api.slice(at);
        noRepeats(tab, tabs[tab]);
      }
      const result = { coldStartMs: { median: median(cold), runs: cold }, startup, scroll, tabs };
      writeFileSync(`${OUT}/perf.json`, JSON.stringify(result, null, 2));
      console.log(JSON.stringify({ ...result, startup: { ...startup, api: startup.api.length }, tabs: Object.fromEntries(Object.entries(tabs).map(([k, v]) => [k, v.length])) }));
    }
    await context.close();
  }
} finally {
  await browser.close();
}
