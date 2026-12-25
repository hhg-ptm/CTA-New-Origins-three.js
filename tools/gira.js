// Hoja de seis vistas a la altura de una persona, para comparar el mapa con la calle real. En la consola del juego en desarrollo:
//   await import('/CTA-New-Origins-three.js/tools/gira.js'); await gira([[38, 484, 145, 'Calle Salamanca'], …]);
// Cada punto es x, z, rumbo en grados (como la brújula) y nombre.
window.gira = async (list, wait = 4200) => {
  const [W, H] = [426, 390];
  let sheet = document.getElementById('gira');
  if (!sheet) {
    sheet = Object.assign(document.createElement('canvas'), { id: 'gira', width: W * 3, height: H * 2 });
    sheet.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999;pointer-events:none';
    document.body.append(sheet);
  }
  sheet.style.display = 'none';
  const g = sheet.getContext('2d');
  g.fillRect(0, 0, W * 3, H * 2);
  const game = [...document.querySelectorAll('canvas')].filter((c) => c !== sheet).sort((a, b) => b.width * b.height - a.width * a.height)[0];
  for (const [i, [x, z, heading, name]] of list.entries()) {
    window.__cta.eye(x, z, heading);
    await new Promise((done) => setTimeout(done, wait));
    await new Promise((done) => requestAnimationFrame(() => {
      const [px, py] = [(i % 3) * W, Math.floor(i / 3) * H];
      const w = Math.min(game.width, (game.height * W) / H);
      g.drawImage(game, (game.width - w) / 2, 0, w, game.height, px, py, W - 2, H - 2);
      g.fillStyle = '#000b';
      g.fillRect(px, py, W - 2, 18);
      g.fillStyle = '#fff';
      g.font = '13px sans-serif';
      g.fillText(`${name} ${x},${z} h${heading}`, px + 4, py + 13);
      done();
    }));
  }
  sheet.style.display = 'block';
};
