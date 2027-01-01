import type { Materials } from '../render/materials';
import type { Quads } from './quads';
import type { Footing } from './slope';

/**
 * Lo que se le va colgando a una fachada: manojos de cables a la altura del primer forjado, cajas de la luz y del gas,
 * número del portal y buzón. Son piezas de unas pocas caras, y se reparten con el azar propio de cada casa.
 */

type Span = readonly [number, number];

/** Cables grapados de una punta a otra, con algo de comba, y una bajada hasta su caja. */
export function cables(quads: Quads, mats: Materials, len: number, y: number, rnd: () => number, foot: Footing, busy: readonly Span[]): void {
  if (len < 3.2) return;
  const rubber = mats.solid(0x24262a, 0.75);
  const pale = mats.solid(0xb7b2a6, 0.8);
  const strands = 2 + Math.floor(rnd() * 2);
  const n = Math.max(2, Math.round(len / 1.6));
  for (let s = 0; s < strands; s += 1) {
    const [lift, sag, cable] = [s * 0.035 + rnd() * 0.03, 0.015 + rnd() * 0.05, s === 1 && rnd() < 0.5 ? pale : rubber];
    for (let k = 0; k < n; k += 1) {
      // De grapa a grapa la comba se dibuja con dos tramos.
      const [a, b] = [(len * k) / n, (len * (k + 1)) / n];
      quads.wire(cable, a, y + lift, (a + b) / 2, y + lift - sag, 0.024, 0.05);
      quads.wire(cable, (a + b) / 2, y + lift - sag, b, y + lift, 0.024, 0.05);
    }
  }
  // Derivación: cajetín y bajada por donde no estorbe.
  const at = 0.5 + rnd() * (len - 1);
  quads.box(mats.solid(0xc9c6bc, 0.7), at - 0.09, at + 0.09, y - 0.16, y + 0.02, 0.07);
  if (rnd() < 0.55 && busy.every(([p, q]) => at < p - 0.2 || at > q + 0.2)) quads.box(rubber, at - 0.014, at + 0.014, foot(at - 0.2, at + 0.2).high + 1.5, y - 0.16, 0.03);
}

/** Junto al portal: número en azulejo, y a veces caja de la luz, del gas o buzón. `half` es medio hueco de la puerta. */
export function doorside(quads: Quads, mats: Materials, c: number, half: number, floor: number, foot: Footing, len: number, rnd: () => number, busy: readonly Span[] = []): void {
  const sides = [-1, 1].filter((s) => {
    const at = c + s * (half + 0.45);
    return at > 0.4 && at < len - 0.4 && busy.every(([p, q]) => at < p - 0.4 || at > q + 0.4);
  });
  const side = sides[Math.floor(rnd() * sides.length)];
  if (side === undefined) return;
  const x = c + side * (half + 0.2);
  quads.box(mats.solid(0x2b4a86, 0.45), x - 0.1, x + 0.1, floor + 1.92, floor + 2.08, 0.022);
  quads.box(mats.solid(0xf2efe6, 0.4), x - 0.083, x + 0.083, floor + 1.937, floor + 2.063, 0.027);
  // La cifra, en dos trazos: desde la calle no se lee.
  for (const k of [-0.03, 0.025]) quads.box(mats.solid(0x2b4a86, 0.45), x + k - 0.011, x + k + 0.011, floor + 1.96, floor + 2.04, 0.029);
  const kind = rnd();
  const at = c + side * (half + 0.46);
  const low = foot(at - 0.25, at + 0.25).high;
  if (kind < 0.34) {
    // Contador de la luz: puerta metálica con su aviso amarillo.
    quads.box(mats.solid(0xa9aca9, 0.6, 0.25), at - 0.2, at + 0.2, low + 0.55, low + 1.15, 0.03);
    quads.box(mats.solid(0x7b7e7c, 0.6, 0.3), at - 0.17, at + 0.17, low + 0.58, low + 1.12, 0.037);
    quads.box(mats.solid(0xe0b52a, 0.6), at - 0.045, at + 0.045, low + 0.88, low + 0.96, 0.042);
  } else if (kind < 0.55) {
    quads.box(mats.solid(0xe4e2da, 0.7), at - 0.17, at + 0.17, low + 0.35, low + 0.75, 0.03);
    for (const k of [0, 1, 2]) quads.box(mats.solid(0x8e8c84, 0.8), at - 0.11, at + 0.11, low + 0.46 + k * 0.07, low + 0.475 + k * 0.07, 0.035);
  } else if (kind < 0.72) {
    quads.box(mats.solid([0x2f5d43, 0x6e2a28, 0x3a3d40][Math.floor(rnd() * 3)]!, 0.5, 0.2), at - 0.13, at + 0.13, low + 1.1, low + 1.42, 0.1);
    quads.box(mats.solid(0x141516, 0.8), at - 0.09, at + 0.09, low + 1.34, low + 1.36, 0.104);
  }
}

/** Canalón de cinc bajo el alero, con sus abrazaderas. */
export function gutter(quads: Quads, mats: Materials, len: number, y: number, out: number): void {
  const zinc = mats.solid(0x86827a, 0.45, 0.45);
  quads.box(zinc, -0.02, len + 0.02, y - 0.09, y, 0.1, out);
  for (let x = 0.4; x < len; x += 1.3) quads.box(zinc, x - 0.012, x + 0.012, y - 0.105, y + 0.015, 0.115, out);
}

/** Vado permanente: placa blanca con la señal roja y azul. */
export function garagePlate(quads: Quads, mats: Materials, c: number, y: number): void {
  quads.box(mats.solid(0xf0eee8, 0.5), c - 0.15, c + 0.15, y, y + 0.42, 0.02);
  quads.shield(mats.solid(0xb8292b, 0.5), c, y + 0.27, 0.026, 0.115);
  quads.shield(mats.solid(0x24489a, 0.5), c, y + 0.27, 0.03, 0.082);
  quads.box(mats.solid(0x2a2c2e, 0.6), c - 0.11, c + 0.11, y + 0.05, y + 0.09, 0.025);
}
