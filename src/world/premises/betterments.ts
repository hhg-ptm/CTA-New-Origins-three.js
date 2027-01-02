import type { PremisesKind } from '../../empire/catalog';
import type { Levels } from '../../empire/upgrades';
import type { Materials } from '../../render/materials';
import { GLOW, type Put, type Tube } from './gear';
import { BENCH, benchesOf, deskAt, loftAt, TABLE, tablesOf, TANK_R, tanksOf, TRAY, traysOf } from './layout';

interface Shell {
  w: number;
  d: number;
  h: number;
  door?: number | undefined;
  gate?: number | undefined;
}
type Draw = (put: Put, tube: Tube, mats: Materials, size: Shell, level: number, kind: PremisesKind) => void;
/** Cara interior de los muros, con su zócalo, y altura del suelo. */
const IN = 0.285;
const FLOOR = 0.025;

/** Planta de carga colgada del techo, encima de lo que ya hay: no quita sitio para andar. */
const ampliacion: Draw = (put, tube, mats, size, _, kind) => {
  const { x, z, w, d, y } = loftAt(kind, size);
  const [steel, rail] = [mats.solid(0x4a5258, 0.45, 0.5), mats.solid(0xd8a52a, 0.5, 0.2)];
  put(mats.timber(0xa07c50), w, 0.05, d, x, y, z);
  for (const s of [-1, 1]) put(steel, 0.1, 0.16, d, x + s * (w / 2 - 0.05), y - 0.1, z);
  const beams = Math.max(2, Math.round(d / 1.4));
  for (let k = 0; k <= beams; k += 1) put(steel, w, 0.12, 0.08, x, y - 0.09, z - d / 2 + 0.05 + (k * (d - 0.1)) / beams);
  // Tirantes hasta el techo y barandilla por el lado del pasillo.
  const inner = x > 0 ? x - w / 2 : x + w / 2;
  for (let k = 0; k <= beams; k += 1) {
    const at = z - d / 2 + 0.05 + (k * (d - 0.1)) / beams;
    tube(steel, 0.025, size.h - y, inner, (size.h + y) / 2, at);
  }
  for (const up of [0.5, 0.95]) tube(rail, 0.025, d, inner, y + up, z, 'z');
  // Escalera de mano, pegada al muro.
  const wall = x > 0 ? size.w / 2 - IN - 0.06 : -size.w / 2 + IN + 0.06;
  const foot = z + d / 2 + 0.3;
  for (const s of [-0.2, 0.2]) tube(rail, 0.025, y + 0.9, wall, (y + 0.9) / 2, foot + s);
  for (let k = 1; k * 0.3 < y + 0.8; k += 1) tube(rail, 0.018, 0.4, wall, k * 0.3, foot, 'z');
};

/** Lo que mejora en las máquinas, encima o a un lado de cada una. */
const equipo: Draw = (put, tube, mats, size, level, kind) => {
  const [alu, dark, blue, copper] = [mats.solid(0xb4babc, 0.4, 0.6), mats.solid(0x24282c, 0.5), mats.solid(0x2f6a8a, 0.45, 0.2), mats.solid(0xb5713a, 0.3, 0.75)];
  const panel = (x: number, y: number, z: number): void => {
    put(dark, 0.34, 0.26, 0.06, x, y, z);
    put(GLOW.screen, 0.29, 0.19, 0.01, x, y + 0.01, z + 0.035);
    for (const [k, long] of [0.2, 0.12].entries()) put(GLOW.ink, long, 0.02, 0.005, x - 0.12 + long / 2, y + 0.06 - k * 0.06, z + 0.042);
  };
  if (kind === 'cultivo') for (const { x, z } of traysOf(size)) {
    // Barras de luz a los lados y mando en la cabecera.
    for (const s of [-1, 1]) {
      put(alu, 0.06, 0.1, TRAY.d - 0.3, x + s * (TRAY.w / 2 - 0.04), 1.72, z);
      put(GLOW.grow, 0.02, 0.06, TRAY.d - 0.4, x + s * (TRAY.w / 2 - 0.08), 1.72, z);
    }
    panel(x, 1.95, z + TRAY.d / 2 + 0.02);
    if (level < 2) continue;
    // Depósito de abono sobre la lámpara, con sus bajantes.
    tube(blue, 0.24, TRAY.d - 0.6, x, 2.62, z, 'z');
    for (const s of [-0.7, 0.7]) tube(copper, 0.03, 1.5, x + s, 1.72, z - TRAY.d / 2 + 0.1);
    tube(copper, 0.03, 1.4, x, 2.45, z - TRAY.d / 2 + 0.1, 'x');
  }
  if (kind === 'procesado') for (const { x, z } of tablesOf(size)) {
    // Carril colgado con dosificadores.
    put(alu, 0.14, 0.14, TABLE.d, x, 2.3, z);
    for (const s of [-1, 1]) put(dark, 0.03, size.h - 2.35, 0.03, x, 2.35 + (size.h - 2.35) / 2, z + s * (TABLE.d / 2 - 0.2));
    for (const s of [-1.2, 0, 1.2]) {
      tube(blue, 0.15, 0.42, x, 2.02, z + s);
      tube(alu, 0.03, 0.35, x, 1.66, z + s);
    }
    panel(x, 2.05, z + TABLE.d / 2);
    if (level < 2) continue;
    // Cinta a lo largo de la mesa y arco que pesa y precinta.
    put(dark, 0.3, 0.05, TABLE.d - 0.3, x + 0.3, 0.97, z);
    for (let k = 0; k < 9; k += 1) tube(alu, 0.03, 0.34, x + 0.3, 0.99, z - TABLE.d / 2 + 0.3 + k * 0.475, 'x');
    for (const s of [-0.22, 0.22]) put(copper, 0.05, 0.5, 0.3, x + 0.3 + s, 1.2, z - 0.6);
    put(copper, 0.5, 0.12, 0.3, x + 0.3, 1.48, z - 0.6);
    put(GLOW.green, 0.1, 0.05, 0.01, x + 0.3, 1.48, z - 0.44);
  }
  if (kind === 'laboratorio') {
    for (const { x, z } of tanksOf(size)) {
      for (const y of [0.9, 1.5]) tube(copper, TANK_R + 0.03, 0.07, x, y, z);
      panel(x + 0.1, 2.05, z + TANK_R + 0.06);
      if (level >= 2) {
        tube(copper, 0.05, 0.9, x, 3, z);
        put(GLOW.green, 0.12, 0.05, 0.01, x + 0.1, 2.24, z + TANK_R + 0.1);
      }
    }
    if (level >= 2) {
      // Intercambiador a lo largo de los tres depósitos, y campanas sobre los bancos.
      const row = tanksOf(size);
      const mid = row[1]!;
      tube(alu, 0.3, 6.4, mid.x, 3.6, mid.z, 'z');
      for (const s of [-3.2, 3.2]) tube(copper, 0.34, 0.1, mid.x, 3.6, mid.z + s, 'z');
      for (const b of benchesOf(size)) {
        put(alu, BENCH.w, 0.3, BENCH.d * 0.6, b.x, 2.5, b.z);
        tube(alu, 0.14, size.h - 2.65, b.x, 2.65 + (size.h - 2.65) / 2, b.z);
      }
    }
  }
};

/** Marco de acero en el portón y paneles de espuma en los muros; luego, extracción con filtros. */
const seguridad: Draw = (put, tube, mats, { w, d, h, door = 0, gate = 3 }, level) => {
  const [steel, foam, dark, alu] = [mats.solid(0x3c444a, 0.4, 0.6), mats.solid(0x54606a, 0.95), mats.solid(0x24282c, 0.5), mats.solid(0xb4babc, 0.4, 0.6)];
  for (const s of [-1, 1]) put(steel, 0.14, 2.9, 0.1, door + s * (gate / 2 + 0.1), 1.45, -IN - 0.06);
  const n = Math.floor((d - 1.6) / 1.15);
  for (const s of [-1, 1]) for (let k = 0; k < n; k += 1) for (const y of [h - 0.75, h - 1.8]) put(foam, 0.06, 0.95, 1.05, s * (w / 2 - IN - 0.03), y, -1 - k * 1.15 - 0.3);
  // Alarma junto a la puerta.
  const side = door > 0 ? -1 : 1;
  const at = door + side * (gate / 2 + 0.4);
  put(dark, 0.22, 0.3, 0.06, at, 1.5, -IN - 0.04);
  put(GLOW.ink, 0.14, 0.06, 0.01, at, 1.56, -IN - 0.075);
  if (level < 2) return;
  for (const s of [-1, 1]) for (const y of [0.5, 1.3, 2.1]) tube(alu, 0.05, 0.16, door + s * (gate / 2 + 0.1), y, -IN - 0.14, 'x');
  tube(alu, 0.2, d - 2, 0, h - 0.45, -d / 2, 'z');
  for (const z of [-d * 0.3, -d * 0.7]) {
    put(steel, 0.9, 0.55, 1.1, 0, h - 0.5, z);
    put(alu, 0.7, 0.04, 0.9, 0, h - 0.79, z);
  }
};

/** Una cámara en cada esquina y el monitor junto al corcho. */
const camaras: Draw = (put, _, mats, size) => {
  const { w, d, h } = size;
  const [white, dark] = [mats.solid(0xe6e8e4, 0.5), mats.solid(0x24282c, 0.5)];
  for (const s of [-1, 1]) for (const z of [-0.6, -d + 0.6]) {
    const x = s * (w / 2 - 0.45);
    const y = h - 1.1;
    put(white, 0.2, 0.05, 0.05, s * (w / 2 - 0.33), y + 0.08, z);
    put(white, 0.14, 0.12, 0.3, x, y, z);
    put(dark, 0.1, 0.09, 0.02, x, y, z + (z > -d / 2 ? -0.155 : 0.155));
    put(GLOW.amber, 0.02, 0.02, 0.01, x + 0.05, y + 0.045, z + (z > -d / 2 ? -0.168 : 0.168));
  }
  const desk = deskAt(size);
  const at = desk.x + 1.15;
  put(dark, 0.8, 0.52, 0.06, at, 1.85, desk.z - 0.35);
  for (const s of [-1, 1]) for (const t of [-1, 1]) put(s === t ? GLOW.screen : GLOW.ink, 0.35, 0.21, 0.01, at + s * 0.185, 1.85 + t * 0.115, desk.z - 0.315);
};

/** Otra pantalla y los archivadores, cada año de un color. */
const gestion: Draw = (put, _, mats, size) => {
  const { x, z } = deskAt(size);
  const dark = mats.solid(0x24282c, 0.5);
  put(dark, 0.5, 0.34, 0.04, x + 0.5, 1.08, z - 0.16);
  put(GLOW.screen, 0.45, 0.29, 0.01, x + 0.5, 1.08, z - 0.135);
  for (const [k, tall] of [0.08, 0.14, 0.11, 0.19].entries()) put(GLOW.ink, 0.06, tall, 0.006, x + 0.35 + k * 0.1, 0.97 + tall / 2, z - 0.127);
  put(dark, 0.06, 0.12, 0.06, x + 0.5, 0.84, z - 0.18);
  for (const y of [2.35, 2.75]) {
    put(mats.timber(0x9a7248), 1.5, 0.03, 0.26, x, y, z - 0.24);
    for (let k = 0; k < 15; k += 1) put(mats.solid([0x8a3a32, 0x2f5a7a, 0x3f6b4e, 0xd8a52a][(k >> 2) % 4]!, 0.7), 0.08, 0.3, 0.22, x - 0.66 + k * 0.094, y + 0.165, z - 0.24);
  }
};

/** Zócalo pintado, alfombra a la entrada y lámparas colgadas. */
const aspecto: Draw = (put, tube, mats, { w, d, h, door = 0 }) => {
  const [paint, edge, rug, shade] = [mats.solid(0x2f5f5a, 0.85), mats.solid(0xd8a52a, 0.6), mats.cloth(0x8a3a32), mats.solid(0x24282c, 0.5)];
  for (const s of [-1, 1]) {
    put(paint, 0.02, 1.25, d - IN * 2, s * (w / 2 - IN), 0.64, -d / 2);
    put(edge, 0.025, 0.05, d - IN * 2, s * (w / 2 - IN), 1.28, -d / 2);
  }
  put(paint, w - IN * 2, 1.25, 0.02, 0, 0.64, -d + IN);
  put(edge, w - IN * 2, 0.05, 0.025, 0, 1.28, -d + IN);
  put(rug, 1.7, 0.02, 1.5, door, FLOOR + 0.01, -1.3);
  for (const s of [-0.6, 0.6]) put(mats.cloth(0xe2dcc8), 1.5, 0.022, 0.06, door, FLOOR + 0.012, -1.3 + s);
  for (const z of [-1.3, -d * 0.55, -d + 1.6]) {
    const y = h - 1.5;
    tube(shade, 0.01, 1.5, door, h - 0.75, z);
    tube(shade, 0.24, 0.14, door, y, z);
    tube(GLOW.white, 0.19, 0.03, door, y - 0.07, z);
  }
};

const DRAWN: Partial<Record<keyof Levels, Draw>> = { ampliacion, equipo, seguridad, camaras, gestion, aspecto };

/** Lo que han cambiado las mejoras. Nada de esto toca el suelo por donde se anda. */
export function betterments(put: Put, tube: Tube, mats: Materials, kind: PremisesKind, size: Shell, levels: Levels): void {
  for (const [id, draw] of Object.entries(DRAWN) as [keyof Levels, Draw][]) if (levels[id]) draw(put, tube, mats, size, levels[id]!, kind);
}

/** Cinta cruzada y aviso, por fuera del portón. */
/** Puerta reventada: una hoja caída a un lado, tablas sueltas y cristales. Se puede pasar por encima. */
export function wreckage(put: Put, mats: Materials, { door = 0, gate = 3 }: Shell): void {
  const [steel, dark, wood, glass] = [mats.solid(0x8b9296, 0.55), mats.solid(0x2a2c2f, 0.8), mats.solid(0xa07a4a, 0.9), mats.solid(0xb8ccd0, 0.25)];
  const leaf = put(steel, 1.3, 1.9, 0.05, door - gate / 2 + 0.25, 0.9, 0.3);
  leaf.rotation.set(-0.24, 0.5, 0.16);
  const dent = put(dark, 0.5, 0.34, 0.02, door - gate / 2 + 0.27, 1, 0.36);
  dent.rotation.set(-0.24, 0.5, 0.5);
  for (const [x, z, turn, long] of [[0.3, 0.7, 0.5, 1.1], [0.75, 0.45, -0.9, 0.8], [-0.1, 0.35, 1.3, 0.7]] as const) put(wood, long, 0.03, 0.12, door + x, 0.03, z).rotation.y = turn;
  for (let i = 0; i < 16; i += 1) put(glass, 0.05 + (i % 3) * 0.03, 0.012, 0.05, door + Math.sin(i * 2.4) * gate * 0.4, 0.015, 0.5 + Math.cos(i * 1.7) * 0.4).rotation.y = i;
}

export function tape(put: Put, mats: Materials, { door = 0, gate = 3 }: Shell): void {
  const [yellow, black, paper, blue] = [mats.solid(0xf0c020, 0.6), mats.solid(0x1b1c1e, 0.7), mats.solid(0xf0ead8, 0.85), mats.solid(0x24508a, 0.6)];
  for (const s of [-1, 1]) {
    const long = Math.hypot(gate, 1.6);
    const band = put(yellow, long, 0.12, 0.012, door, 1.3, 0.1 + s * 0.008);
    band.rotation.z = s * Math.atan2(1.6, gate);
    for (let k = 0; k < Math.floor(long / 0.4); k += 1) {
      const u = -long / 2 + 0.25 + k * 0.4;
      const mark = put(black, 0.14, 0.12, 0.014, door + Math.cos(band.rotation.z) * u, 1.3 + Math.sin(band.rotation.z) * u, 0.1 + s * 0.008);
      mark.rotation.z = band.rotation.z;
    }
  }
  put(paper, 0.5, 0.66, 0.012, door, 1.5, 0.125);
  put(blue, 0.5, 0.14, 0.014, door, 1.76, 0.126);
  for (const [k, y] of [1.58, 1.5, 1.42, 1.34].entries()) put(black, k === 3 ? 0.2 : 0.36, 0.018, 0.014, door - (k === 3 ? 0.08 : 0), y, 0.126);
}
