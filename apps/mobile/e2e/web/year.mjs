// Web flow for "tu año de noche": the seed's `vecina` has 20 nights in Madrid, 30 to 49 days ago,
// opened at Vermut y Vinilo and the latest ten closed at Sótano Nueve, with no notes. From `tú` she
// opens her latest year, walks its four short screens and downloads the card as a PNG. Read-only;
// run through verify.sh.
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;

// The seed is relative to today: count the nights that fall in the year of the latest one.
const day = (d) => new Date(Date.now() - d * 86_400_000);
const year = day(30).getUTCFullYear();
const nights = Array.from({ length: 20 }, (_, i) => day(30 + i)).filter((d) => d.getUTCFullYear() === year).length;

const expected = [
  ['nights', `saliste: ${nights} ${nights === 1 ? 'noche' : 'noches'}`],
  ['top-venue', nights > 1 ? `el que más repetiste: Vermut y Vinilo. ${nights} noches` : 'el que más repetiste: ninguno'],
  ['top-genre', 'lo que más sonó: sin notas. no dejaste notas de música'],
  ['longest-route', 'tu ruta más larga: Vermut y Vinilo → Sótano Nueve. la noche del'],
];

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true });
  const page = await context.newPage();
  await signIn(page, APP_URL, 'vecina@previa.test');
  await page.getByTestId('tab-tu').click();
  const open = page.getByText(`tu año de noche · ${year}`, { exact: true }).filter({ visible: true });
  await open.scrollIntoViewIfNeeded();
  await open.click();

  for (const [i, [id, label]] of expected.entries()) {
    const card = page.getByTestId(`year-${id}`).filter({ visible: true });
    await card.waitFor();
    const got = await card.getAttribute('aria-label');
    const head = `${year}, ${i + 1} de ${expected.length}. ${label}`;
    if (!got?.startsWith(head)) throw new Error(`year-${id} is "${got}", expected it to start with "${head}"`);
    await page.screenshot({ path: `${OUT}/year-${i + 1}-${id}.png` });
    if (i < expected.length - 1) await page.getByText('siguiente', { exact: true }).filter({ visible: true }).click();
  }

  // Back one screen and forward again.
  await page.getByText('anterior', { exact: true }).filter({ visible: true }).click();
  await page.getByTestId('year-top-genre').filter({ visible: true }).waitFor();
  await page.getByText('siguiente', { exact: true }).filter({ visible: true }).click();
  await page.getByTestId('year-longest-route').filter({ visible: true }).waitFor();

  // The last screen links to that night; the share button downloads the card on the web.
  await page.getByLabel('ver la noche de tu ruta más larga').filter({ visible: true }).waitFor();
  const download = page.waitForEvent('download');
  await page.getByText('compartir como imagen', { exact: true }).filter({ visible: true }).click();
  const file = await download;
  if (file.suggestedFilename() !== `previa-${year}-longest-route.png`) throw new Error(`downloaded ${file.suggestedFilename()}`);
  const png = await (await file.createReadStream()).toArray().then(Buffer.concat);
  if (png.subarray(1, 4).toString() !== 'PNG' || png.length < 5_000) throw new Error(`not a real PNG (${png.length} bytes)`);
  await writeFile(`${OUT}/year-export.png`, png);
  console.log(`year: ok (${year}, ${nights} nights, export ${png.length} bytes)`);
  await context.close();
} finally {
  await browser.close();
}
