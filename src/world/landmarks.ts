import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import { reliefLetters } from '../render/lettering';
import type { Materials } from '../render/materials';
import type { Quads } from './quads';
import type { Ground } from './slope';
import type { BlockDef, FacultyDef } from './zone';

/**
 * Edificios que no se parecen a ningún otro: lo suyo, mirado a pie de calle. Las esquinas son las de sus cuerpos, en
 * `tools/emblemas.mjs`.
 */
export function dressLandmark(kind: NonNullable<FacultyDef['landmark']>, body: THREE.Object3D, quads: Quads, mats: Materials, def: BlockDef, street: Ground, wall: number): void {
  const at = (x: number, z: number): Vec2 => ({ x, z });
  /** Coloca el sistema local en el paño de `a` a `b`, con el lado de fuera a la izquierda de la marcha. Devuelve su largo. */
  const face = (a: Vec2, b: Vec2): number => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const along = { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
    quads.frame(a, along, { x: -along.z, z: along.x });
    return len;
  };
  const between = (a: Vec2, b: Vec2, s: number): Vec2 => { const len = Math.hypot(b.x - a.x, b.z - a.z); return at(a.x + ((b.x - a.x) * s) / len, a.z + ((b.z - a.z) * s) / len); };
  const letters = (a: Vec2, b: Vec2, s: number, y: number, w: number, out: number, text: string, ink: string, under?: string): void => {
    const sign = reliefLetters({ text, ...(under ? { under } : {}), ink }, w, 0.06);
    if (!sign) return;
    const p = between(a, b, s);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const [nx, nz] = [-(b.z - a.z) / len, (b.x - a.x) / len];
    sign.position.set(p.x + nx * out, y, p.z + nz * out);
    sign.rotation.y = Math.atan2(nx, nz);
    body.add(sign);
  };
  const cast = (poly: readonly Vec2[], y0: number, y1: number, material: THREE.Material): void => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map((p) => new THREE.Vector2(p.x, -p.z))), { depth: y1 - y0, bevelEnabled: false });
    body.add(new THREE.Mesh(g.rotateX(-Math.PI / 2).translate(0, y0, 0), material));
  };
  const joint = mats.solid(new THREE.Color(wall).multiplyScalar(0.76).getHex(), 0.95);
  const frame = mats.solid(0x2b2f33, 0.5, 0.3);
  /** Juntas del aplacado en un paño. */
  const seams = (len: number, y0: number, y1: number, w: number, h: number, out: number): void => {
    for (let y = y1 - h; y > y0; y -= h) quads.pane(joint, 0, len, y, y + 0.025, out);
    for (let x = w; x < len - 0.4; x += w) quads.pane(joint, x, x + 0.025, y0, y1, out);
  };

  if (kind === 'congresos') {
    const stone = mats.plasterTinted(wall);
    const slate = mats.solid(0x5c5850, 0.85);
    const white = mats.solid(0xe9e6de, 0.7);
    const top = def.y1 + 0.55;
    const corner = at(-120.72, 1029.16);
    /** De los ejes de la esquina de la glorieta, `s` hacia poniente y `n` hacia el norte, a los del mapa. */
    const spot = (s: number, n: number): Vec2 => at(corner.x - s * 0.9994 + n * 0.0338, corner.z - s * 0.0339 - n * 0.9994);
    const floor = street(corner.x, corner.z);
    const [soffit, band] = [floor + 3.4, floor + 10];
    // La esquina vuela sobre la entrada: el paño entra en diagonal y arriba corre una banda a haces.
    cast([spot(16.5, 5), spot(0, 0.2), spot(0, 5)], soffit, band, stone);
    cast([spot(16.5, 0), spot(0, 0), spot(0, 5), spot(16.5, 5)], band, top, stone);
    seams(face(spot(16.5, 0), spot(0, 0)), band, top, 2.6, 0.76, 0.01);
    seams(face(spot(16.5, 5), spot(0, 0.2)), soffit, band, 2.6, 0.76, 0.01);
    letters(spot(16.5, 5), spot(0, 0.2), 9.4, soffit + 0.75, 9.6, 0.05, 'PALACIO DE CONGRESOS', '#8f8577');
    // Debajo, la luna de la entrada y el zócalo oscuro.
    face(spot(16.5, 5), spot(0.5, 5));
    quads.window(mats.window, 0.2, 9.2, floor + 0.1, soffit, 0.03, 'hall', 0.4);
    for (let x = 0.2; x < 9.4; x += 1.5) quads.box(frame, x - 0.03, x + 0.03, floor, soffit, 0.08);
    quads.box(frame, 0.2, 9.2, floor + 2.25, floor + 2.33, 0.08);
    quads.box(slate, 9.2, 16, floor - 0.6, soffit, 0.06);
    // Fachada de la avenida de Moctezuma: la caja blanca vuela sobre un zócalo de pizarra; al norte, con una franja de cristal.
    const north = at(-118.94, 961.8);
    const length = face(spot(0.5, 0), north);
    const low = (s: number): number => { const p = between(spot(0.5, 0), north, s); return street(p.x, p.z); };
    for (let s = 5; s < length; s += 4) {
      const e = Math.min(length, s + 4);
      quads.box(slate, s, e, Math.min(low(s), low(e)) - 0.6, floor + 2.5, 0.05);
      quads.pane(frame, s, s + 0.03, floor - 0.5, floor + 2.5, 0.06);
    }
    const glass = length - 24;
    quads.box(stone, 0, glass, floor + 2.5, top, 0.5);
    quads.box(stone, glass, length, floor + 5.6, top, 0.5);
    quads.window(mats.window, glass + 0.2, length - 0.4, floor + 2.5, floor + 5.6, 0.04, 'hall', 0.7);
    for (let x = glass + 0.3; x < length; x += 2.6) quads.box(white, x - 0.09, x + 0.09, floor + 2.5, floor + 5.6, 0.3);
    seams(length, floor + 5.6, top, 2.6, 0.76, 0.51);
    face(spot(0.5, 0), between(spot(0.5, 0), north, glass));
    seams(glass, floor + 2.5, floor + 5.6, 2.6, 0.76, 0.51);
    // Avenida de la Hispanidad: el vestíbulo, acristalado a ras de acera entre pies blancos.
    const [w, e] = [at(-177.35, 1027.24), spot(26, 0)];
    const run = face(w, e);
    for (let x = 0.5; x < run - 0.5; x += 5.3) {
      const b = Math.min(run - 0.2, x + 5.3);
      const p = between(w, e, (x + b) / 2);
      const y = street(p.x, p.z);
      quads.window(mats.window, x, b, y + 0.3, y + 3.1, 0.03, 'hall', (x * 0.37) % 1);
      quads.box(white, x, x + 0.28, y, y + 3.1, 0.12);
      quads.box(mats.solid(0xb9c6c4, 0.3, 0.1), x + 0.28, b, y + 1.55, y + 1.72, 0.06);
    }
    // Remate de hormigón en la punta de poniente.
    quads.box(white, 0, 6.5, top + 1.4, top + 1.75, 0.9, -5);
    quads.box(stone, 0, 0.5, top, top + 1.4, 0.4, -4.5);
    // Banda de acero corten al pie de la sala grande.
    const rust = mats.solid(0x7d3f28, 0.85, 0.2);
    const rib = mats.solid(0x4c2618, 0.9);
    for (const [a, b] of [[at(-196.2, 972.6), at(-178.5, 994)], [at(-175, 953), at(-196.2, 972.6)]] as const) {
      const span = face(a, b);
      const mid = between(a, b, span / 2);
      const y = street(mid.x, mid.z);
      quads.box(rust, 0.4, span - 0.4, y - 1, y + 3, 0.05);
      for (let x = 0.9; x < span - 0.5; x += 0.55) quads.box(rib, x, x + 0.05, y - 1, y + 3, 0.09);
    }
    return;
  }

  // El Perú: luna oscura de espejo en la esquina y a lo largo de la calle Padre Eladio Mozas.
  const mirror = mats.solid(0x4a6272, 0.12, 0.45);
  const [n, k, e, s, w] = [at(-528.79, 211.5), at(-519.43, 216.4), at(-505.74, 223.56), at(-524.6, 268.8), at(-567.5, 250.7)];
  const lintel = def.y1 - 3.3;
  const strip = (from: number, to: number, y0: number, y1: number, wide: number, rows: number, out = 0.03): void => {
    quads.pane(mirror, from, to, y0, y1, out);
    const many = Math.max(1, Math.round((to - from) / wide));
    for (let i = 0; i <= many; i += 1) { const x = from + ((to - from) * i) / many; quads.box(frame, x - 0.035, x + 0.035, y0 - 0.05, y1 + 0.05, out + 0.05); }
    for (let i = 0; i <= rows; i += 1) { const y = y0 + ((y1 - y0) * i) / rows; quads.box(frame, from, to, y - 0.035, y + 0.035, out + 0.05); }
  };
  const sill = Math.max(street(n.x, n.z), street(e.x, e.z)) + 2.1;
  // Los paños se recorren con el lado de la calle a la izquierda.
  strip(0.9, face(e, k), sill, lintel, 1.9, 3);
  strip(0, face(k, n) - 0.9, sill, lintel, 1.9, 3);
  letters(e, n, Math.hypot(n.x - e.x, n.z - e.z) - 4, def.y1 - 2.4, 5.2, 0.12, 'EL PERÚ', '#24465c', 'PABELLÓN');
  const long = face(s, e);
  strip(9, long - 0.9, sill, lintel, 1.9, 2);
  face(n, w);
  strip(5.5, 17, lintel - 5.2, lintel, 1.9, 3);
  strip(2.6, 4.4, street(n.x, n.z) + 0.1, street(n.x, n.z) + 2.5, 1, 1);
  // El cuerpo bajo, tres metros menos: dos hileras de ventanas apaisadas.
  const tip = at(-583.99, 267.28);
  const more = face(w, tip);
  const y = street(w.x, w.z);
  for (let x = 1; x + 3.4 < more; x += 4.2) { strip(x, x + 3.4, y + 5.5, y + 6.8, 1.15, 1); strip(x, x + 3.4, y + 2.5, y + 3.15, 1.15, 1); }
  // El torreón: luna de arriba abajo y celosía en el remate.
  const end = at(-588.78, 272.13);
  const slim = face(tip, end);
  strip(1.4, slim - 2.6, y + 2.4, def.y1 - 1.6, 1.4, 4);
  const mesh = mats.solid(0x3d3f42, 0.6, 0.5);
  for (const [a, b] of [[tip, end], [end, at(-582.33, 274.82)]] as const) {
    const wide = face(a, b);
    for (let x = 0; x <= wide; x += 0.4) quads.box(mesh, x - 0.02, x + 0.02, def.y1 + 0.2, def.y1 + 2.4, 0.05);
    for (let h = 0.4; h <= 2.4; h += 0.4) quads.box(mesh, 0, wide, def.y1 + h - 0.02, def.y1 + h + 0.02, 0.05);
  }
  letters(tip, end, slim / 2, def.y1 + 1.4, slim - 0.6, 0.14, 'EL PERÚ', '#dfe6ea');
}
