// Escenas de armas, maletero, sirenas y choques para rendimiento.mjs. Cada una: [segundos, preparar, durante, recoger].

export function news({ page, run, key, tap, spot, wait, seat, ruta }) {
  /** La recta más larga de la ruta: de dónde sale el coche, hacia dónde y dónde espera el otro. */
  const legs = ruta.slice(1).map((to, i) => [ruta[i], to]);
  const size = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [[ax, az], [bx, bz]] = legs.reduce((a, b) => (size(b) > size(a) ? b : a));
  const long = Math.hypot(bx - ax, bz - az), angle = Math.atan2(bx - ax, bz - az);
  const along = (m) => [ax + (bx - ax) * m / long, az + (bz - az) * m / long];
  const degrees = angle * 180 / Math.PI;
  const arm = (id) => run((k) => __cta.arm(k), id);
  /** El botón de una pantalla que dice eso; `true` si estaba. */
  const press = (text) => run((t) => { const b = [...document.querySelectorAll('#ui button')].find((x) => x.offsetParent && x.textContent.trim().startsWith(t)); b?.click(); return Boolean(b); }, text);
  const must = async (what, good) => { if (!await good) console.log(`    AVISO: no se ha podido ${what}`); };
  const LONG = ['shotgun', 'smg', 'bat'];
  /** Cada larga que se coge con dos encima deja otra en el suelo. */
  const litter = async (count) => { for (let i = 0; i < count + 2; i += 1) await arm(LONG[i % 3]); };
  const quiet = () => run(() => { __cta.heat(0); });
  /** Un toque de verdad: sin él, el navegador no deja sonar nada. */
  const wake = () => page.keyboard.press('KeyU');

  return {
    // Diez segundos abriendo el maletero, guardando, sacando y cerrando.
    'maletero': [0, async () => {
      await spot(-100, 161, 12)();
      await run(() => { __cta.park(-100.6, 161.4, 0); __cta.teleport(-100.6, 161.4 - 2.9); });
      await arm('shotgun');
      await wait(500);
    }, async () => {
      for (let i = 0; i < 3; i += 1) {
        await tap('KeyF');
        await must('abrir el maletero', page.waitForFunction(() => __cta.state().dialog === 'shop', null, { timeout: 5000 }).then(() => true, () => false));
        await wait(400);
        await press(i % 2 ? 'Dentro' : 'Guardar'); await wait(200);
        await must('pasar el arma', run(() => { const all = [...document.querySelectorAll('#ui button')].filter((b) => b.offsetParent); const b = all.find((x) => /^(Coger|Guardar)(Intro)?$/.test(x.textContent.trim()) && !x.disabled); b?.click(); return Boolean(b) || all.map((x) => x.textContent.trim()).join('|'); }).then((s) => s === true || (console.log(`    botones: ${s}`), false)));
        await wait(900);
        // El primero vuelve a las secciones; el segundo sale.
        for (let k = 0; k < 2; k += 1) { await page.keyboard.press('Escape'); await wait(150); }
        await must('cerrar el maletero', page.waitForFunction(() => __cta.state().dialog !== 'shop', null, { timeout: 3000 }).then(() => true, () => false));
        await wait(1200);
      }
    }, quiet],
    'rueda': [0, async () => { await spot(566, -529, 12)(); await arm('pistol'); await arm('shotgun'); }, async () => {
      for (let i = 0; i < 8; i += 1) {
        await key('Tab', true); await wait(350);
        await run((n) => window.dispatchEvent(new WheelEvent('wheel', { deltaY: n % 3 ? 100 : -100 })), i);
        await wait(250); await key('Tab', false); await wait(900);
      }
    }, quiet],
    'soltar': [0, async () => { await spot(560, -535, 12)(); await arm('shotgun'); await arm('smg'); }, async () => { for (let i = 0; i < 16; i += 1) { await arm(LONG[(i + 2) % 3]); await wait(300); } }, quiet],
    // Veinticuatro armas por el suelo, a la vista: lo que cuestan quietas.
    'suelo-armas': [5, async () => { await spot(573, -522, 12)(); await litter(24); }, null, quiet],
    // Recién vestido, sin nada encima, se cuelga la primera.
    'espalda': [0, async () => { await spot(566, -529, 12, 'third')(); await run(() => __cta.player.wear({ short: [], long: [] })); }, async () => {
      for (let i = 0; i < 4; i += 1) {
        await run(() => { __cta.player.wear({ short: [], long: [] }); __cta.player.dress({ ...__cta.player.outfit }); });
        await wait(900);
        await run(() => { window.__hang = []; const t = performance.now(); __cta.player.wear({ short: ['pistol', null], long: ['shotgun', null] }); (window.__hangs ??= []).push(performance.now() - t); });
        await wait(900);
      }
      console.log(`    colgarse la primera tras vestirse: ${(await run(() => window.__hangs.splice(0))).map((v) => v.toFixed(1)).join(' ')} ms`);
    }, quiet],
    'sirenas': [0, async () => { await wake(); await spot(-100, 161, 12)(); await run(() => __cta.heat(45)); await wait(2500); }, async () => {
      const heard = [];
      for (let i = 0; i < 10; i += 1) { await wait(1000); heard.push(await run(() => __cta.sound().sirens)); }
      console.log(`    sirenas que suenan, segundo a segundo: ${heard.join(' ')}`);
    }, quiet],
    // Cuatro golpes de frente contra un coche patrulla parado.
    'choques': [0, async () => {
      await seat('iso')();
      await run(([x, z, d]) => __cta.ferry(x, z, d), [ax, az, degrees]);
      await wait(4000);
    }, async () => {
      const marks = [];
      for (let i = 0; i < 4; i += 1) {
        await run(([from, d]) => __cta.ferry(from[0], from[1], d), [along(0), degrees]);
        await key('KeyW', true);
        // El otro coche aparece cuando ya se llega: puesto antes, se marcharía.
        await run(async ([k, to, d]) => {
          for (const t = performance.now(); performance.now() - t < 5000;) {
            const v = __cta.state().vehicle;
            if (Math.hypot(v.x - to[0], v.z - to[1]) < 13) { __cta.unit(k % 3, to[0], to[1], d + 90, false); return; }
            await new Promise(requestAnimationFrame);
          }
        }, [i, along(Math.min(38, long - 4)), degrees]);
        await wait(1500); await key('KeyW', false); await wait(500);
        marks.push(Math.round(await run(() => __cta.state().vehicle.health)));
      }
      console.log(`    salud del coche tras cada golpe: ${marks.join(' ')}`);
    }, async () => { await tap('KeyF'); await wait(2500); }],
  };
}
