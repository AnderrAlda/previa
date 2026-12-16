// #80 compartir: noctambula shares her followers-only list and the sheet shows the padlock and the
// hook, never the title or the places, in the card, the PNG and the link; the link opens her profile
// for a stranger, who sees the padlock there. Her public list shares its places. With DEMO=1 (after
// `verify.sh demo`) the demo user also shares a night: the card is its photo with the film stamp.
// Run through verify.sh, which sets APP_URL, MAIL_URL and OUT.
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { enterCode, onboard, signIn } from './sign-in.mjs';

const { APP_URL, OUT, DEMO } = process.env;
const stamp = Date.now().toString(36);
const browser = await chromium.launch();
const viewport = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
const ctx = await browser.newContext({ locale: 'es-ES', ...viewport, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage();
const shot = (p, name) => p.screenshot({ path: `${OUT}/${name}.png` });
// `expo serve` only answers `/`: push the path into the running app, as a link opened in the app lands.
const go = (p, path) =>
  p.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
const text = (p, t) => p.getByText(t, { exact: true });
const visible = (l) => l.filter({ visible: true });

async function openSheet(p, label = 'compartir') {
  await visible(p.getByRole('button', { name: label, exact: true })).last().click();
  const card = visible(p.getByTestId('share-card'));
  await card.waitFor();
  await p.waitForTimeout(600); // the sheet slides in
  return card;
}

// Downloads the card (the web export) and checks it is a real PNG of some weight.
async function exportPng(p, name) {
  const download = p.waitForEvent('download');
  await visible(text(p, 'compartir imagen')).click();
  const file = await download;
  const png = await (await file.createReadStream()).toArray().then(Buffer.concat);
  if (png.subarray(1, 4).toString() !== 'PNG' || png.length < 5_000) throw new Error(`not a real PNG (${png.length} bytes)`);
  await writeFile(`${OUT}/${name}.png`, png);
  return png.length;
}

async function sharedLink(p) {
  await visible(text(p, 'compartir enlace')).click();
  await visible(text(p, 'enlace copiado.')).waitFor();
  return p.evaluate(() => navigator.clipboard.readText());
}

try {
  await signIn(page, APP_URL, 'noche@previa.test');
  await go(page, '/u/noctambula');
  await visible(text(page, 'Después de las tres')).click();
  await page.waitForURL(/\/lists\//);

  // The followers list: padlock and hook, nothing of what is inside.
  const card = await openSheet(page);
  await card.getByLabel('candado').waitFor();
  const inCard = await card.innerText();
  if (!inCard.includes('lista secreta de @noctambula') || !inCard.includes('sigue a @noctambula para verla.'))
    throw new Error(`secret card has no hook: ${inCard}`);
  if (inCard.includes('Después de las tres')) throw new Error(`secret card shows the title: ${inCard}`);
  await shot(page, '1-lista-secreta-hoja');
  const secretPng = await exportPng(page, '1b-lista-secreta-imagen');
  const link = await sharedLink(page);
  if (link.includes('Después de las tres') || !link.includes('sigue a @noctambula para verla.'))
    throw new Error(`secret link text leaks or lacks the hook: ${link}`);
  const url = link.split('\n').at(-1);
  if (new URL(url).pathname !== '/u/noctambula') throw new Error(`secret list links to ${url}`);
  // The backdrop closes the sheet; its middle is under the sheet, so tap near the top.
  await visible(page.getByRole('button', { name: 'cerrar' })).first().click({ position: { x: 20, y: 20 } });
  await card.waitFor({ state: 'hidden' });

  // A stranger opens that link: the profile, with the list still behind a padlock.
  const stranger = await (await browser.newContext({ ...viewport, locale: 'es-ES' })).newPage();
  await enterCode(stranger, APP_URL, `nuevo-${stamp}@previa.test`);
  await onboard(stranger, { username: `nuevo_${stamp}`, name: 'Nueva' });
  await go(stranger, new URL(url).pathname);
  await text(stranger, '@noctambula').waitFor();
  await text(stranger, '1 lista secreta. síguele para verla.').waitFor();
  await shot(stranger, '2-enlace-abre-perfil');

  // The public list shares its places and links to itself; that link opens the list.
  await go(page, '/u/noctambula');
  await visible(text(page, 'Para empezar la noche')).click();
  await page.waitForURL(/\/lists\//);
  const listPath = new URL(page.url()).pathname;
  const open = await openSheet(page);
  if (!(await open.innerText()).includes('Para empezar la noche')) throw new Error('public card has no title');
  await shot(page, '3-lista-publica-hoja');
  const publicLink = (await sharedLink(page)).split('\n').at(-1);
  if (new URL(publicLink).pathname !== listPath) throw new Error(`public list links to ${publicLink}`);
  await go(stranger, listPath);
  await visible(stranger.getByRole('heading', { name: 'Para empezar la noche' })).waitFor();
  await shot(stranger, '4-enlace-abre-lista');
  console.log(`share: ok (secret png ${secretPng} bytes, link ${url})`);

  if (DEMO) {
    const demo = await (await browser.newContext({ locale: 'es-ES', ...viewport, permissions: ['clipboard-read', 'clipboard-write'] })).newPage();
    await signIn(demo, APP_URL, 'demo@previa.test');
    await go(demo, '/tu');
    await visible(demo.getByRole('link', { name: /^noche del / })).first().click();
    await demo.waitForURL(/\/night\//);
    const nightPath = new URL(demo.url()).pathname;
    const night = await openSheet(demo);
    await night.getByRole('img').first().waitFor();
    await demo.waitForTimeout(1500);
    await shot(demo, '5-noche-hoja');
    const nightPng = await exportPng(demo, '5b-noche-imagen');
    const nightLink = (await sharedLink(demo)).split('\n').at(-1);
    if (new URL(nightLink).pathname !== nightPath) throw new Error(`night links to ${nightLink}`);
    console.log(`share night: ok (png ${nightPng} bytes, link ${nightLink})`);
  }
} catch (e) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw e;
} finally {
  await browser.close();
}
