/** Hojas de contacto para revisar el juego desde la consola: varios sitios en una sola imagen. */
export async function hoja(name, spots, hour, w = 960, h = 540) {
  const C = window.__cta;
  const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
  const cols = spots.length > 1 ? 2 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = w * cols;
  canvas.height = h * Math.ceil(spots.length / cols);
  const pen = canvas.getContext('2d');
  for (const [i, [x, z, yaw = 45, pitch = 38, dist = 24]] of spots.entries()) {
    C.setHour(hour);
    C.teleport(x, z);
    await wait(2300);
    C.setHour(hour);
    C.look(yaw, pitch, dist);
    C.advance(20);
    await wait(300);
    C.advance(1);
    const from = C.renderer.domElement;
    const k = Math.max(w / from.width, h / from.height);
    pen.drawImage(from, (from.width - w / k) / 2, (from.height - h / k) / 2, w / k, h / k, (i % cols) * w, Math.floor(i / cols) * h, w, h);
  }
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/jpeg', 0.88); });
  await fetch(`http://localhost:5196/${name}.jpg`, { method: 'POST', mode: 'no-cors', body: blob });
  return name;
}
