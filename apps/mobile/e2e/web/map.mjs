// Mapa en buscar (#79): prueba (Madrid) switches buscar to the map, sees the city's venues as dots
// with the neighbourhoods, never noctambula's followers venue (Rincón del Murciélago) nor the chosen
// one, opens Terraza Luciérnaga from its dot, narrows the map with a filter, and after following
// noctambula finds the secret on the map. Run through .claude/skills/verify/scripts/verify.sh.
import { chromium } from 'playwright';
import { signIn } from './sign-in.mjs';

const { APP_URL, OUT } = process.env;
const TERRAZA = 'b0000000-0000-0000-0000-0000000000a1';
const RINCON = 'b0000000-0000-0000-0000-0000000000a2';
const TRASTERO = 'b0000000-0000-0000-0000-0000000000a3';

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'es-ES', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const visible = (locator) => locator.and(page.locator(':not([inert] *)'));
const text = (value) => visible(page.getByText(value, { exact: true }));
const pin = (id) => visible(page.getByTestId(`pin-${id}`));
const absent = async (id) => {
  if ((await pin(id).count()) > 0) throw new Error(`${id} should not be on the map`);
};

try {
  await signIn(page, APP_URL);
  await page.getByTestId('tab-buscar').click();
  await page.locator('[data-testid="tab-buscar"][aria-selected="true"]').waitFor();
  await visible(page.getByRole('tab', { name: 'mapa', exact: true })).click();
  await visible(page.getByTestId('venue-map')).waitFor();
  await pin(TERRAZA).waitFor();
  await text('Malasaña').waitFor();
  await text('toca un punto para ver el sitio.').waitFor();
  await absent(RINCON);
  await absent(TRASTERO);
  await visible(page.getByTestId('venue-map')).scrollIntoViewIfNeeded();
  await shot('1-mapa');

  await pin(TERRAZA).click();
  const card = visible(page.getByRole('button', { name: 'abrir Terraza Luciérnaga', exact: true }));
  await card.waitFor();
  await card.scrollIntoViewIfNeeded();
  await shot('2-tarjeta');
  await card.click();
  await page.waitForURL(/\/venue\//);
  await text('Terraza Luciérnaga').waitFor();
  await shot('3-ficha');
  await page.goBack();
  await visible(page.getByTestId('venue-map')).waitFor();

  // A filter narrows the map to the hits: indie leaves Sala Quinqué and drops Terraza (no vibe).
  const searched = page.waitForResponse((r) => r.url().includes('/rpc/search_venues') && r.ok());
  await visible(page.getByRole('checkbox', { name: 'indie', exact: true })).click();
  await searched;
  await visible(page.getByRole('button', { name: /^Sala Quinqué, / })).waitFor();
  await pin(TERRAZA).waitFor({ state: 'detached' });
  await visible(page.getByTestId('venue-map')).scrollIntoViewIfNeeded();
  await shot('4-filtrado');
  await visible(page.getByRole('checkbox', { name: 'indie', exact: true })).click();
  await pin(TERRAZA).waitFor();

  // Following noctambula unlocks the followers venue on the map; the chosen one stays hidden.
  await page.evaluate(() => {
    window.history.pushState({}, '', '/u/noctambula');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await page.getByTestId('follow-button').click();
  await page.getByText('dejar de seguir', { exact: true }).waitFor();
  await page.goBack();
  // The URL pushed by hand remounts the tabs on the way back, so buscar opens on the list again.
  await visible(page.getByRole('tab', { name: 'mapa', exact: true })).click();
  await pin(RINCON).waitFor();
  await absent(TRASTERO);
  await pin(RINCON).click();
  await visible(page.getByRole('button', { name: 'abrir Rincón del Murciélago', exact: true })).waitFor();
  await visible(page.getByLabel('secreto')).first().waitFor();
  await visible(page.getByRole('button', { name: 'abrir Rincón del Murciélago', exact: true })).scrollIntoViewIfNeeded();
  await shot('5-secreto');
} catch (error) {
  await page.screenshot({ path: `${OUT}/failure.png` });
  throw error;
} finally {
  await browser.close();
}
