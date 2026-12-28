import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import { reliefLetters } from '../render/lettering';
import type { Materials } from '../render/materials';
import type { Quads } from './quads';
import type { Ground } from './slope';
import type { BlockDef, FacultyDef } from './zone';

export type HospitalPart = 'htorre' | 'hescalera' | 'hala' | 'hgris' | 'hportico' | 'hurgencias' | 'hmontana' | 'hclinica' | 'hblanca';
const PARTS: ReadonlySet<string> = new Set<HospitalPart>(['htorre', 'hescalera', 'hala', 'hgris', 'hportico', 'hurgencias', 'hmontana', 'hclinica', 'hblanca']);
export const isHospital = (kind: NonNullable<FacultyDef['landmark']>): kind is HospitalPart => PARTS.has(kind);

interface Side { origin: Vec2; along: Vec2; out: Vec2; len: number }
interface Measures { ground: number; storey: number; frame: (poly: readonly Vec2[], i: number) => Side }
type Solids = { poly: Vec2[]; top: number }[];

/** Los cuatro hospitales de la ciudad, vistos en fotografías de la calle. Las puertas, donde las tiene OpenStreetMap. */
export function dressHospital(kind: HospitalPart, body: THREE.Object3D, quads: Quads, mats: Materials, def: BlockDef, street: Ground, faculty: FacultyDef, m: Measures): Solids {
  const solids: Solids = [];
  const rnd = mulberry32(def.id * 91);
  const flats = def.flats!;
  const white = mats.solid(0xf1f1ed, 0.6);
  const dark = mats.solid(0x23282c, 0.5, 0.3);
  const steel = mats.solid(0xa7adb0, 0.4, 0.5);
  const concrete = mats.surface('concrete');
  /** Vidrio traslúcido de las galerías. */
  const milk = [0xdfe7e6, 0xd2dddd, 0xe8edeb, 0xc6d3d4].map((c) => mats.solid(c, 0.25, 0.08));
  const gallery = (x0: number, x1: number, y0: number, y1: number): void => {
    const n = Math.max(3, Math.round((x1 - x0) / 1.1));
    for (let k = 0; k < n; k += 1) {
      const [a, b] = [x0 + (k * (x1 - x0)) / n, x0 + ((k + 1) * (x1 - x0)) / n];
      quads.pane(milk[Math.floor(rnd() * 4)]!, a, b, y0, y1, 0.06);
      if (k % 4 === 1) quads.window(mats.window, a, b, y0 + 0.5, Math.min(y1 - 0.2, y0 + 1.6), 0.08, 'office', rnd());
      quads.box(steel, a - 0.03, a + 0.03, y0, y1, 0.11);
    }
    for (const h of [y0 - 0.17, y1]) quads.box(concrete, x0 - 0.2, x1 + 0.2, h, h + 0.17, 0.26);
  };
  let side: Side = m.frame(def.poly, 0);
  const use = (s: Side): void => { side = s; quads.frame(s.origin, s.along, s.out); };
  const spot = (x: number, d: number): Vec2 => ({ x: side.origin.x + side.along.x * x + side.out.x * d, z: side.origin.z + side.along.z * x + side.out.z * d });
  const floorAt = (x: number, d = 0.4): number => { const p = spot(x, d); return street(p.x, p.z); };
  const letters = (x: number, y: number, w: number, d: number, text: string, ink: string, under?: string, turned = 0): void => {
    const sign = reliefLetters({ text, ink, ...(under ? { under } : {}) }, w, 0.06);
    if (!sign) return;
    const p = spot(x, d);
    sign.position.set(p.x, y, p.z);
    sign.rotation.y = Math.atan2(side.out.x, side.out.z) + turned;
    body.add(sign);
  };
  const post = (x: number, d: number, y1: number, r: number, material: THREE.Material): void => {
    const p = spot(x, d);
    const y0 = street(p.x, p.z) - 0.3;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 10), material);
    mesh.position.set(p.x, (y0 + y1) / 2, p.z);
    body.add(mesh);
    solids.push({ poly: [spot(x - r, d - r), spot(x + r, d - r), spot(x + r, d + r), spot(x - r, d + r)], top: y1 });
  };
  /** Pieza maciza: también corta el paso. */
  const block = (material: THREE.Material, x0: number, x1: number, y0: number, y1: number, d0: number, d1: number): void => {
    quads.box(material, x0, x1, y0, y1, d1 - d0, d0);
    if (y0 < floorAt((x0 + x1) / 2, (d0 + d1) / 2) + 1.6) solids.push({ poly: [spot(x0, d0), spot(x1, d0), spot(x1, d1), spot(x0, d1)], top: y1 });
  };
  const glass = (x0: number, x1: number, y0: number, y1: number, hall = false): void => quads.window(mats.window, x0, x1, y0, y1, 0.03, hall ? 'hall' : 'office', rnd());
  /** Ventana con su carpintería; `drop`, lo que tapa la persiana. */
  const pane = (material: THREE.Material, x0: number, x1: number, y0: number, y1: number, blind: THREE.Material | null = white): void => {
    glass(x0, x1, y0, y1);
    for (const x of [x0, x1]) quads.box(material, x - 0.04, x + 0.04, y0 - 0.04, y1 + 0.04, 0.07);
    for (const y of [y0, y1]) quads.box(material, x0, x1, y - 0.04, y + 0.04, 0.08);
    if (x1 - x0 > 0.9) quads.box(material, (x0 + x1) / 2 - 0.025, (x0 + x1) / 2 + 0.025, y0, y1, 0.06);
    const drop = rnd();
    if (blind && drop > 0.45) quads.box(blind, x0 + 0.04, x1 - 0.04, y1 - (y1 - y0) * (drop - 0.3), y1 - 0.03, 0.045);
  };
  const floorY = (n: number): number => (n === 0 ? flats.base : flats.base + m.ground + (n - 1) * m.storey);
  /** Lo que mide de verdad cada planta: la altura del cuerpo entre las que tiene. */
  const doorway = (c: number, half: number, high = 2.6): number => {
    const step = floorAt(c);
    quads.window(mats.window, c - half, c + half, step + 0.04, step + high, 0.05, 'hall', 0.35);
    for (let k = 0; k <= 4; k += 1) { const x = c - half + (k * half) / 2; quads.box(dark, x - 0.04, x + 0.04, step, step + high, 0.1); }
    quads.box(dark, c - half, c + half, step + high, step + high + 0.12, 0.14);
    return step;
  };
  const each = (paint: (from: number, i: number) => void): void => def.poly.forEach((_, i) => {
    const from = flats.seen[i] ?? -1;
    if (from < 0) return;
    use(m.frame(def.poly, i));
    if (side.len > 0.8) paint(from, i);
  });
  const nearest = (p: Vec2): { i: number; at: number } | null => {
    let best: { i: number; at: number } | null = null;
    let least = 9;
    def.poly.forEach((_, i) => {
      if (flats.seen[i] !== 0) return;
      const s = m.frame(def.poly, i);
      const at = Math.max(0, Math.min(s.len, (p.x - s.origin.x) * s.along.x + (p.z - s.origin.z) * s.along.z));
      const far = Math.hypot(s.origin.x + s.along.x * at - p.x, s.origin.z + s.along.z * at - p.z);
      if (far < least) [best, least] = [{ i, at }, far];
    });
    return best;
  };
  const door = faculty.gate ? nearest(faculty.gate) : null;

  if (kind === 'hescalera') {
    // La torre de la escalera: costillas de hormigón de arriba abajo, más alta que lo demás.
    const [rib, back] = [mats.solid(0xd3d4d0, 0.8), mats.solid(0x7f8587, 0.7)];
    each((from) => {
      const y0 = from === 0 ? floorAt(side.len / 2) : floorY(from);
      quads.box(back, 0, side.len, y0, def.y1, 0.03);
      const n = Math.max(1, Math.round(side.len / 1.5));
      for (let k = 0; k <= n; k += 1) { const x = (k * side.len) / n; quads.box(rib, Math.max(0, x - 0.36), Math.min(side.len, x + 0.36), y0, def.y1 + 0.9, 0.34); }
      quads.box(rib, 0, side.len, def.y1 + 0.5, def.y1 + 1.2, 0.36, -0.3);
    });
    return solids;
  }

  if (kind === 'htorre') {
    // Torres de ladrillo: ventanas pequeñas y cuadradas, de dos en dos, con la persiana clara.
    const course = mats.solid(new THREE.Color(def.tint).multiplyScalar(0.82).getHex(), 0.9);
    each((from) => {
      const { len } = side;
      const n = Math.max(1, Math.floor(len / 3.6));
      const w = len / n;
      for (let f = from; f < flats.floors; f += 1) {
        const y = floorY(f);
        quads.box(course, 0, len, y - 0.12, y + 0.05, 0.03);
        if (len < 2.4) continue;
        for (let k = 0; k < n; k += 1) for (const s of w > 3 ? [-0.82, 0.82] : [0]) {
          const x = (k + 0.5) * w + s;
          pane(white, x - 0.52, x + 0.52, y + 0.95, y + 2.1);
          quads.box(concrete, x - 0.62, x + 0.62, y + 0.84, y + 0.92, 0.12);
        }
      }
      quads.box(course, 0, len, def.y1 - 0.5, def.y1 + 0.75, 0.06, -0.24);
    });
    return solids;
  }

  if (kind === 'hala' || kind === 'hgris') {
    // Las alas bajas: rejas en la planta baja, una galería de vidrio traslúcido en la primera y ventanas sueltas arriba.
    const grille = mats.solid(0x4a4f52, 0.5, 0.4);
    each((from, i) => {
      const { len } = side;
      // Las naves de una planta miden casi como tres: sus huecos se reparten por la altura que tienen.
      const rows = Math.max(flats.floors, Math.floor((def.y1 - flats.base) / 3.5));
      const high = (def.y1 - flats.base) / rows;
      const wide = kind === 'hala' && rows >= 3 && len > 9;
      for (let f = flats.floors > 1 ? from : 0; f < rows; f += 1) {
        const y = f === 0 ? Math.max(flats.base, floorAt(len / 2)) : flats.base + f * high;
        const top = flats.base + (f + 1) * high;
        if (top - y < 2.3 || len < 2.2) continue;
        if (wide && f === 1) {
          gallery(0.3, len - 0.3, y + 0.35, top - 0.5);
          continue;
        }
        const n = Math.max(1, Math.round(len / 4.4));
        for (let k = 0; k < n; k += 1) {
          const x = ((k + 0.5) * len) / n;
          if (f === 0 && door?.i === i && Math.abs(x - door.at) < 4) continue;
          pane(white, x - 0.85, x + 0.85, y + 1, Math.min(top - 0.35, y + 2.15));
          if (f === 0) for (let g = -0.75; g < 0.8; g += 0.25) quads.box(grille, x + g - 0.015, x + g + 0.015, y + 0.95, Math.min(top - 0.3, y + 2.2), 0.13);
        }
      }
      quads.box(concrete, 0, len, def.y1 + 0.1, def.y1 + 0.55, 0.08, -0.24);
    });
    return solids;
  }

  if (kind === 'hurgencias') {
    // Urgencias: enlucido crema con franjas de color teja y, delante de la puerta, el porche blanco de las ambulancias.
    const band = mats.solid(0xb0603f, 0.85);
    each((from) => {
      const { len } = side;
      for (let f = from; f < flats.floors; f += 1) {
        const y = f === 0 ? Math.max(flats.base, floorAt(len / 2)) : floorY(f);
        const top = f === flats.floors - 1 ? def.y1 : floorY(f + 1);
        quads.box(band, 0, len, y + 0.12, y + 0.62, 0.07);
        const n = Math.max(1, Math.round(len / 2.9));
        if (len > 2 && top - y > 2.6) for (let k = 0; k < n; k += 1) {
          const x = ((k + 0.5) * len) / n;
          if (f === 0 && door && Math.hypot(spot(x, 0).x - faculty.gate!.x, spot(x, 0).z - faculty.gate!.z) < 5) continue;
          pane(white, x - 0.62, x + 0.62, y + 1.05, y + 2.15);
        }
      }
      quads.box(band, 0, len, def.y1 - 0.45, def.y1 + 0.5, 0.09, -0.24);
    });
    if (!door) return solids;
    use(m.frame(def.poly, door.i));
    const c = Math.max(4.4, Math.min(side.len - 4.4, door.at));
    const step = doorway(c, 1.9);
    const soffit = Math.max(step, floorAt(c - 4, 8), floorAt(c + 4, 8)) + 3.5;
    quads.box(white, c - 4.6, c + 4.6, soffit, soffit + 0.75, 9.3);
    quads.box(steel, c - 4.64, c + 4.64, soffit - 0.06, soffit + 0.02, 9.34);
    // Por fuera, los pies dejan sitio al giro del carril.
    for (const x of [c - 4.2, c + 4.2]) post(x, 1.2, soffit, 0.17, white);
    for (const x of [c - 1.5, c + 1.5]) post(x, 8.9, soffit, 0.17, white);
    // Fluorescentes bajo el porche.
    for (const d of [2.2, 4.8, 7.2]) quads.box(mats.solid(0xfdfdf4, 0.3), c - 2.6, c + 2.6, soffit - 0.07, soffit - 0.02, 0.16, d);
    letters(c, soffit + 0.37, 6.4, 9.36, 'URGENCIAS', '#b3352a');
    letters(c, soffit + 1.75, 6.2, 0.1, 'URGENCIAS', '#b3352a');
    return solids;
  }

  if (kind === 'hportico') {
    // El vestíbulo: un marco de hormigón quebrado que vuela sobre la acera, con la luna entera detrás.
    const frame = mats.solid(0xc9ccca, 0.75);
    const lining = mats.solid(0x5e6466, 0.8);
    const slate = mats.solid(0x64696b, 0.85);
    each((from, i) => {
      if (door?.i === i) return;
      const y0 = from === 0 ? floorAt(side.len / 2) : floorY(from);
      const n = Math.max(1, Math.round(side.len / 2.4));
      for (let k = 1; k < n; k += 1) quads.pane(slate, (k * side.len) / n, (k * side.len) / n + 0.03, y0, def.y1, 0.012);
      quads.box(frame, 0, side.len, def.y1 - 0.1, def.y1 + 0.5, 0.06, -0.24);
      if (side.len < 6 || def.y1 - y0 < 7) return;
      gallery(1.2, side.len - 1.2, def.y1 - 4.2, def.y1 - 1.9);
      for (let x = 2.4; x < side.len - 2; x += 4.8) pane(white, x - 0.85, x + 0.85, y0 + 1.3, y0 + 2.4);
    });
    if (!door) return solids;
    use(m.frame(def.poly, door.i));
    const { len, origin, along, out } = side;
    const step = Math.min(floorAt(1), floorAt(len - 1));
    const [low, high] = [def.y1 - 1.4, def.y1 + 2.6];
    const y = (v: number): number => v - step;
    const ring = (inset: number): THREE.Vector2[] => [
      new THREE.Vector2(inset, -0.6), new THREE.Vector2(inset, y(low) - inset * 0.9), new THREE.Vector2(len * 0.62, y(high) - inset * 1.1),
      new THREE.Vector2(len - inset, y(low) + 1.1 - inset), new THREE.Vector2(len - inset, -0.6),
    ];
    const deep = 5.6;
    const place = (shape: THREE.Shape, depth: number, back: number, material: THREE.Material): void => {
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(along.x, 0, along.z), new THREE.Vector3(0, 1, 0), new THREE.Vector3(out.x, 0, out.z));
      basis.setPosition(origin.x + out.x * back, step, origin.z + out.z * back);
      body.add(new THREE.Mesh(g.applyMatrix4(basis), material));
    };
    place(new THREE.Shape([...ring(0), ...ring(0.75).reverse()]), deep, 0.02, frame);
    place(new THREE.Shape([...ring(0.75), ...ring(0.95).reverse()]), deep - 0.25, 0.02, lining);
    // Tímpano sobre el vestíbulo, hasta el quiebro.
    place(new THREE.Shape(ring(0.9)), 0.05, 0, lining);
    for (const x of [0, len - 0.75]) solids.push({ poly: [spot(x, 0), spot(x + 0.75, 0), spot(x + 0.75, deep), spot(x, deep)], top: low });
    const cols = Math.round((len - 2.4) / 1.7);
    const w = (len - 2.4) / cols;
    for (let k = 0; k < cols; k += 1) {
      const [a, b] = [1.2 + k * w, 1.2 + (k + 1) * w];
      for (let h = step + 3.1; h < low - 1; h += 1.9) quads.window(mats.window, a, b, h, Math.min(low - 0.3, h + 1.9), 0.08, 'hall', rnd());
      quads.window(mats.window, a, b, step + 0.06, step + 2.9, 0.08, 'hall', 0.2 + 0.1 * k);
      quads.box(dark, a - 0.035, a + 0.035, step, low - 0.3, 0.16);
    }
    for (let h = step + 3.1; h < low; h += 1.9) quads.box(dark, 1.2, len - 1.2, h - 0.035, h + 0.035, 0.16);
    quads.box(slate, 1.2, len - 1.2, step + 2.9, step + 3.12, 1.5);
    // El muro de pizarra con el nombre, a la izquierda del pórtico según se mira.
    const span = 11.5;
    const s0 = Math.min(floorAt(-span, 3), floorAt(0, 3));
    block(slate, -span, 0, s0 - 0.6, s0 + 3, 2.9, 3.25);
    for (let x = -span + 1.4; x < 0; x += 1.4) quads.pane(dark, x, x + 0.02, s0 - 0.4, s0 + 3, 3.262);
    letters(-span / 2, s0 + 2.05, 9.4, 3.3, 'HOSPITAL SAN PEDRO DE ALCÁNTARA', '#e4e7e6');
    // Mástiles sobre el muro.
    for (const [k, c] of [[0, 0x2b7a4b], [1, 0xc8322d], [2, 0x2f4fa0]] as const) {
      post(-2.4 - k * 1.1, 2.5, s0 + 11, 0.045, steel);
      quads.box(mats.solid(c, 0.8), -2.36 - k * 1.1, -1.66 - k * 1.1, s0 + 9.6, s0 + 10.7, 0.03, 2.49);
    }
    return solids;
  }

  if (kind === 'hmontana') {
    // El hospital provincial: cuatro alturas de balcones con guardapolvo entre impostas de granito, y espadaña sobre la puerta.
    const stone = mats.solid(0xc9b79a, 0.9);
    const iron = mats.solid(0x23262a, 0.5, 0.5);
    const wood = mats.solid(0x4d463c, 0.8);
    const storeys = Math.max(1, Math.round((def.y1 - flats.base) / 4.7));
    const h = (def.y1 - flats.base) / storeys;
    each((from, i) => {
      const { len } = side;
      const y0 = from === 0 ? flats.base : floorY(from);
      const n = Math.max(1, Math.round(len / 4.3));
      const w = len / n;
      const main = door?.i === i ? Math.round(door.at / w - 0.5) : -9;
      for (let f = 0; f < storeys; f += 1) {
        const y = flats.base + f * h;
        if (y + 0.8 < y0 || len < 2.2) continue;
        // Impostas corridas en el primer piso y bajo el último.
        if (f === 1 || f === storeys - 1) quads.box(stone, 0, len, y - 0.2, y + 0.06, 0.16);
        const [tall, half] = f === storeys - 1 ? [1.5, 0.5] : f === 0 ? [2.1, 0.6] : [2.7, 0.62];
        const sill = f === storeys - 1 ? y + 1.15 : f === 0 ? y + 1 : y + 0.35;
        for (let k = 0; k < n; k += 1) {
          if (f === 0 && Math.abs(k - main) < 1) continue;
          const x = (k + 0.5) * w;
          if (f === 0 && sill < floorAt(x) + 0.5) continue;
          pane(wood, x - half, x + half, sill, sill + tall, null);
          for (const s of [-1, 1]) quads.box(stone, x + s * (half + 0.11) - 0.09, x + s * (half + 0.11) + 0.09, sill - 0.12, sill + tall + 0.1, 0.12);
          quads.box(stone, x - half - 0.3, x + half + 0.3, sill + tall + 0.06, sill + tall + 0.3, 0.22);
          if (f === 0 || f === storeys - 1) quads.box(stone, x - half - 0.25, x + half + 0.25, sill - 0.2, sill - 0.05, 0.2);
          if (f > 0 && f < storeys - 1) {
            // Frontoncillo y balcón de hierro.
            for (const [a, b] of [[0.55, 0.3], [0.3, 0.42]] as const) quads.box(stone, x - half - a + 0.25, x + half + a - 0.25, sill + tall + b, sill + tall + b + 0.13, 0.2);
            quads.box(stone, x - half - 0.32, x + half + 0.32, sill - 0.2, sill - 0.04, 0.5);
            for (let g = -half - 0.26; g <= half + 0.27; g += 0.14) quads.box(iron, x + g - 0.011, x + g + 0.011, sill - 0.04, sill + 0.98, 0.022, 0.44);
            quads.box(iron, x - half - 0.28, x + half + 0.28, sill + 0.96, sill + 1.01, 0.04, 0.43);
          }
        }
      }
      // Zócalo de granito, cadenas en las esquinas y cornisa.
      if (from === 0) quads.box(stone, 0, len, flats.base - 1.4, flats.base + 0.75, 0.1);
      for (const x of [0, len - 0.7]) for (let y = y0 + 0.8; y < def.y1 - 0.6; y += 1.1) quads.box(stone, x + (x ? (Math.round(y / 1.1) % 2) * 0.25 : 0), x + (x ? 0.7 : 0.7 - (Math.round(y / 1.1) % 2) * 0.25), y, y + 0.52, 0.09);
      quads.box(stone, -0.05, len + 0.05, def.y1 - 0.55, def.y1 - 0.12, 0.34);
      quads.box(stone, -0.05, len + 0.05, def.y1 - 0.12, def.y1 + 0.08, 0.55);
      if (main >= 0 && !faculty.name) {
        // Urgencias: puerta de vidrio bajo una marquesina corta y el rótulo rojo.
        const at = Math.max(2.4, Math.min(len - 2.4, door!.at));
        const step = doorway(at, 1.3);
        quads.box(white, at - 2.3, at + 2.3, step + 2.95, step + 3.5, 1.5);
        letters(at, step + 3.22, 3.4, 1.56, 'URGENCIAS', '#b3352a');
        return;
      }
      if (main < 0) return;
      const c = (main + 0.5) * w;
      const step = floorAt(c, 3);
      const deck = Math.max(step + 0.1, flats.base);
      // Escalinata y portada de medio punto.
      const rise = Math.max(1, Math.round((deck - step) / 0.17));
      for (let k = 0; k < rise; k += 1) quads.box(stone, c - 3.4, c + 3.4, step - 0.4, deck - k * ((deck - step) / rise), 0.32, 0.9 + k * 0.32);
      quads.box(stone, c - 3.4, c + 3.4, step - 0.6, deck, 0.9);
      quads.window(mats.window, c - 1.1, c + 1.1, deck, deck + 2.5, 0.05, 'hall', 0.3);
      for (let k = 0; k < 6; k += 1) {
        const r = Math.sqrt(1 - ((k + 0.5) / 6) ** 2);
        quads.box(iron, c - 1.1 * r, c + 1.1 * r, deck + 2.5 + (k * 1.1) / 6, deck + 2.5 + ((k + 1) * 1.1) / 6, 0.06);
        for (const s of [-1, 1]) quads.box(stone, c + s * (1.1 * r + 0.2) - 0.22, c + s * (1.1 * r + 0.2) + 0.22, deck + 2.5 + (k * 1.1) / 6, deck + 2.5 + ((k + 1) * 1.1) / 6 + 0.02, 0.2);
      }
      for (const s of [-1, 1]) quads.box(stone, c + s * 1.32 - 0.22, c + s * 1.32 + 0.22, deck, deck + 2.5, 0.2);
      quads.box(stone, c - 1.4, c + 1.4, deck + 3.6, deck + 3.9, 0.24);
      letters(c, deck + 2.85, 1.7, 0.1, 'HOSPITAL', '#f2efe6');
      letters(c + 6.4, deck + 3.65, 7.2, 0.14, faculty.name ?? 'HOSPITAL', '#4a4238');
      // Espadaña con óculo, frontón y cruz.
      const top = def.y1 + 0.08;
      quads.box(mats.plasterTinted(def.tint), c - 2.6, c + 2.6, top, top + 2.7, 0.3, -0.5);
      for (const s of [-1, 1]) quads.box(stone, c + s * 2.45 - 0.3, c + s * 2.45 + 0.3, top, top + 2.7, 0.4, -0.55);
      quads.box(stone, c - 3, c + 3, top + 2.7, top + 2.95, 0.5, -0.6);
      for (let k = 0; k < 5; k += 1) quads.box(k === 4 ? stone : mats.plasterTinted(def.tint), c - 2.7 + k * 0.54, c + 2.7 - k * 0.54, top + 2.95 + k * 0.24, top + 3.2 + k * 0.24, 0.4, -0.5);
      quads.shield(iron, c, top + 1.55, 0.33, 0.62);
      quads.box(iron, c - 0.05, c + 0.05, top + 4.1, top + 5.4, 0.05, -0.05);
      quads.box(iron, c - 0.4, c + 0.4, top + 4.85, top + 4.95, 0.05, -0.05);
    });
    return solids;
  }

  if (kind === 'hclinica') {
    // Clínica: revoco teja, ventanas verticales rehundidas y una marquesina azul de chapa a lo largo de la entrada.
    const rim = mats.solid(0xe9e6df, 0.7);
    const blue = mats.solid(0x31578c, 0.45, 0.35);
    each((from, i) => {
      const { len } = side;
      const n = Math.max(1, Math.round(len / 3.1));
      const w = len / n;
      for (let f = from; f < flats.floors; f += 1) {
        const y = f === 0 ? Math.max(flats.base, floorAt(len / 2)) : floorY(f);
        if (len < 2.2 || y + 2.8 > def.y1 + 0.3) continue;
        for (let k = 0; k < n; k += 1) {
          const x = (k + 0.5) * w;
          if (f === 0 && door?.i === i && Math.abs(x - door.at) < 3.2) continue;
          if (f === 0) pane(rim, x - 0.75, x + 0.75, y + 1.1, y + 2.1);
          else pane(rim, x - 0.5, x + 0.5, y + 0.75, y + 2.35);
        }
      }
      if (from === 0) quads.box(rim, 0, len, Math.min(floorAt(0), floorAt(len)) - 0.6, Math.max(flats.base, floorAt(len / 2)) + 0.55, 0.06);
      quads.box(rim, 0, len, def.y1 + 0.45, def.y1 + 0.58, 0.1, -0.26);
    });
    if (!door) return solids;
    use(m.frame(def.poly, door.i));
    const c = Math.max(4, Math.min(side.len - 4, door.at));
    const step = doorway(c, 1.8);
    const [a, b] = [Math.max(0.4, c - 9), Math.min(side.len - 0.4, c + 9)];
    const y = step + 3.05;
    quads.box(blue, a, b, y, y + 0.16, 3);
    quads.box(blue, a, b, y - 0.22, y + 0.24, 0.12, 2.92);
    for (let x = a + 0.4; x <= b; x += (b - a - 0.8) / 4) { post(x, 2.7, y, 0.07, blue); quads.box(blue, x - 0.05, x + 0.05, y + 0.16, y + 0.32, 2.9); }
    if (flats.floors < 3) return solids;
    // Cruz verdosa y el nombre, sobre un panel claro.
    const high = floorY(2) + 0.3;
    quads.box(white, c - 3.6, c + 3.6, high, high + 1.7, 0.1);
    const teal = mats.solid(0x2f9c93, 0.5);
    quads.box(teal, c - 3.2, c - 2.1, high + 0.65, high + 1.05, 0.06, 0.1);
    quads.box(teal, c - 2.85, c - 2.45, high + 0.3, high + 1.4, 0.06, 0.1);
    letters(c + 0.75, high + 0.85, 5, 0.14, 'SAN FRANCISCO', '#2b6f7a', 'CLÍNICA');
    letters(c, y + 0.62, 3.4, 3.06, 'URGENCIAS', '#b3352a');
    return solids;
  }

  // Edificio blanco de dos plantas con teja y contraventanas, y pórtico alto de pies derechos ante la puerta.
  const shutter = mats.solid(0xdadcd8, 0.7);
  each((from, i) => {
    const { len } = side;
    const n = Math.max(1, Math.round(len / 4.2));
    const w = len / n;
    const rows = Math.max(1, Math.min(3, Math.floor((def.y1 - flats.base) / 3.2)));
    for (let f = Math.min(from, rows - 1); f < rows; f += 1) {
      const y = f === 0 ? Math.max(flats.base, floorAt(len / 2)) : flats.base + f * 3.35;
      if (len < 2.4 || y + 2.4 > def.y1) continue;
      for (let k = 0; k < n; k += 1) {
        const x = (k + 0.5) * w;
        if (f === 0 && door?.i === i && Math.abs(x - door.at) < 3.6) continue;
        pane(dark, x - 0.55, x + 0.55, y + 0.95, y + 2.2);
        for (const s of [-1, 1]) quads.box(shutter, x + s * 0.88 - 0.27, x + s * 0.88 + 0.27, y + 0.92, y + 2.23, 0.06);
      }
    }
    quads.box(white, 0, len, def.y1 - 0.2, def.y1 + 0.04, 0.28);
  });
  if (!door) return solids;
  use(m.frame(def.poly, door.i));
  const c = Math.max(6, Math.min(side.len - 6, door.at));
  const step = doorway(c, 1.9, 2.7);
  const roof = Math.max(step + 5.2, def.y1 - 0.9);
  quads.box(white, c - 6.4, c + 6.4, roof, roof + 0.95, 3.4);
  for (const x of [c - 6, c - 2.4, c + 2.4, c + 6]) post(x, 3, roof, 0.13, white);
  quads.box(white, c - 3, c + 3, step + 2.95, step + 3.12, 2);
  letters(c, roof + 0.47, 7.6, 3.46, faculty.name ?? 'HOSPITAL', '#2c6f78');
  return solids;
}
