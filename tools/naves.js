import { CACERES } from '../src/world/zones/caceres.ts';
import { hoja } from './hoja.js';

/** Para revisar talleres y concesionarios desde la consola: entra en coche en el taller `n`, espera a que atiendan y vuelve a salir. */
const { halls } = CACERES;
const C = window.__cta;
const key = (code, type) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
const press = (code) => { key(code, 'keydown'); C.advance(2); key(code, 'keyup'); };
const spot = (h, u, v, turn = 0, pitch = 40, dist = 18) => {
  const [s, c] = [Math.sin(h.angle), Math.cos(h.angle)];
  return [h.x + u * c + v * s, h.z - u * s + v * c, (Math.atan2(c, s) * 180) / Math.PI + turn, pitch, dist];
};
const depth = (h) => { const { x, z } = C.state().vehicle; return (x - h.x) * Math.sin(h.angle) + (z - h.z) * Math.cos(h.angle); };

export async function visita(n, reach, stay = false) {
  const h = halls[n];
  const u = h.door ?? 0;
  const [x, z, yaw] = spot(h, u, reach);
  C.setHour(12);
  C.traffic(false);
  if (C.state().vehicle.occupied) { press('KeyF'); C.advance(150); }
  C.teleport(x, z);
  await new Promise((done) => { setTimeout(done, 1500); });
  C.park(x, z, ((h.angle + Math.PI) * 180) / Math.PI);
  C.teleport(...spot(h, u + 1.45, reach).slice(0, 2));
  C.look(yaw + 14, 40, 18);
  C.advance(10);
  press('KeyF');
  for (let i = 0; i < 8 && !C.state().vehicle.occupied; i += 1) C.advance(60);
  C.advance(60);
  key('KeyW', 'keydown');
  for (let i = 0; i < 200 && depth(h) > -3; i += 1) C.advance(2);
  key('KeyW', 'keyup');
  key('Space', 'keydown');
  C.advance(30);
  key('Space', 'keyup');
  C.advance(150);
  const out = { name: h.name, at: depth(h).toFixed(1), health: C.state().vehicle.health, menu: C.state().dialog };
  if (stay) return out;
  press('Escape');
  C.advance(100);
  key('KeyS', 'keydown');
  for (let i = 0; i < 120 && depth(h) < 3.2; i += 1) C.advance(2);
  key('KeyS', 'keyup');
  C.advance(40);
  return { ...out, left: depth(h).toFixed(1), after: C.state().vehicle.health };
}

/** Lámina con las cinco naves: desde la calle o por dentro. */
export const naves = (name, inside, hour = 12) => hoja(name, halls.map((h) => (inside
  ? spot(h, (h.door ?? 0) + (h.kind === 'garage' ? 2.4 : 0), h.kind === 'garage' ? -3 : -6, 14, 46, 20)
  : spot(h, h.door ?? 0, h.kind === 'garage' ? 5.5 : 4.5, 16, 26, 19))), hour);
