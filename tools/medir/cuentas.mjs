// Entra, juega, sale y borra la cuenta en Chrome, contra los emuladores: ni Google ni Firebase de verdad.
// Uso: con `npm run emuladores` en tools/reglas y el juego servido al desarrollar, `node tools/medir/cuentas.mjs <dirección>`.
import { chromium } from 'playwright-core';

const url = `${process.argv[2] ?? 'http://localhost:5173/CTA-New-Origins-three.js/'}?emuladores`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
const context = await browser.newContext({ viewport: { width: 1024, height: 768 } });
const errors = [];
const open = async (where = context) => {
  const page = await where.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.goto(url);
  return page;
};
let bad = 0;
const check = (what, good, more = '') => { if (!good) bad += 1; console.log(`${good ? 'bien' : 'MAL '}  ${what}${good ? '' : `  ${more}`}`); };
const press = (page, id) => page.click(`[data-enter="${id}"]`);
const shows = (page, id) => page.waitForSelector(`[data-enter="${id}"]`, { timeout: 30000 }).then(() => true, () => false);
const playing = (page) => page.waitForFunction(() => !document.querySelector('#loading:not(.gone)') && window.__cta, null, { timeout: 60000 });
/** La ventana del emulador: la primera vez se inventa una cuenta; después se elige. */
const google = async (page, id, name) => {
  const [popup] = await Promise.all([page.waitForEvent('popup'), press(page, id)]);
  await popup.waitForLoadState();
  const old = popup.locator('.js-reuse-account').first();
  if (await old.count()) await old.click().catch(() => {});
  else {
    await popup.click('#add-account-button');
    await popup.fill('#email-input', `${name.toLowerCase()}@example.com`);
    await popup.fill('#display-name-input', name);
    await popup.click('#sign-in');
  }
};

/** Lo que hay en el emulador, visto como administrador. */
const inCloud = async (what) => (await (await fetch(`http://127.0.0.1:8080/v1/projects/demo-cta/databases/(default)/documents/${what}`, { headers: { authorization: 'Bearer owner' } })).json()).documents ?? [];
const until = async (test, ms = 25000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((ok) => setTimeout(ok, 300))) if (await test()) return true;
  return false;
};
const moneyUp = async () => JSON.parse((await inCloud('partidas'))[0]?.fields.data.stringValue ?? '{}').money;
const text = (page, where) => page.evaluate((q) => document.querySelector(q)?.textContent ?? '', where);

const page = await open();
await shows(page, 'google');
check('sin cuenta no se ha pedido nada de Firebase', await page.evaluate(() => !performance.getEntriesByType('resource').some((r) => /firebase/.test(r.name))));
await google(page, 'google', 'Ana Prueba');
check('entra y ofrece empezar', await shows(page, 'new'));
check('saluda por el nombre de pila', (await text(page, '.home')).includes('Hola, Ana.'));
await press(page, 'new');
await playing(page);
check('la partida nueva llega a la nube', await until(async () => await moneyUp() === 180), await moneyUp());
await page.evaluate(() => __cta.money(4321));
await page.waitForTimeout(1500);
await page.reload();
check('al volver, continuar con su dinero', await shows(page, 'continue') && /4321|4\.321/.test(await text(page, '.home')), await text(page, '.home'));
await page.screenshot({ path: process.argv[3] ?? 'cuentas.png' });
await press(page, 'continue');
await playing(page);
check('lo que no había subido, sube', await until(async () => await moneyUp() === 4321), await moneyUp());
check('y queda copia de la anterior', (await inCloud('copias')).length === 1);

// Otro ordenador, con la misma cuenta.
const far = await browser.newContext({ viewport: { width: 1024, height: 768 } });
const other = await open(far);
await shows(other, 'google');
await google(other, 'google', 'Ana Prueba');
check('en otro ordenador sale la misma partida', await shows(other, 'continue') && /4321|4\.321/.test(await text(other, '.home')), await text(other, '.home'));
await press(other, 'continue');
await playing(other);
await other.waitForTimeout(2500);
await page.evaluate(() => __cta.money(1));
await page.bringToFront();
check('el primero se entera y deja de guardar', await until(async () => (await text(page, '.hud-banner')).includes('otro sitio'), 80000), await text(page, '.hud-banner'));
check('sin pisar lo del segundo', await moneyUp() === 4321, await moneyUp());
await page.close();

// Se va la conexión con la nube y vuelve.
await other.bringToFront();
await far.route('**/127.0.0.1:8080/**', (route) => route.abort());
await other.evaluate(() => __cta.money(777));
check('sin conexión, avisa', await until(async () => (await text(other, '.hud-notes')).includes('No se puede subir'), 80000), await text(other, '.hud-notes'));
await other.reload();
check('sin nube se puede reintentar o jugar sin cuenta', await shows(other, 'again') && await shows(other, 'guest'), await text(other, '.home'));
await far.unroute('**/127.0.0.1:8080/**');
await press(other, 'again');
check('al volver, lo jugado sin conexión sigue ahí', await shows(other, 'continue') && /777/.test(await text(other, '.home')), await text(other, '.home'));

await press(other, 'out');
check('cierra la sesión', await shows(other, 'google'));
check('subiendo antes lo que faltaba', await moneyUp() === 777, await moneyUp());
check('no queda la partida en el navegador', await other.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('cta-partida-') || k === 'cta-cuenta')), await other.evaluate(() => Object.keys(localStorage).join()));
await google(other, 'google', 'Ana Prueba');
check('vuelve a entrar y su partida sigue', await shows(other, 'continue'), await text(other, '.home'));

await press(other, 'account');
await press(other, 'erase');
await google(other, 'yes', 'Ana Prueba');
check('borra la cuenta', await until(async () => (await text(other, '.home')).includes('se han borrado')), await text(other, '.home'));
check('y no queda nada en la nube', (await Promise.all(['partidas', 'copias', 'rotas'].map(inCloud))).flat().length === 0);

for (const e of new Set(errors)) console.log('consola:', e);
await browser.close();
console.log(bad ? `${bad} MAL` : 'todo bien');
process.exit(bad ? 1 : 0);
