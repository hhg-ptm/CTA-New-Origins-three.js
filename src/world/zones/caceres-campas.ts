import { rotate, type Vec2 } from '../../core/geom';
import type { Bay, DealerDef, GarageDef, NpcSpawn } from '../zone';

/** Concesionarios y talleres, en explanadas libres. Cada uno se dibuja en sus propios ejes, con la calle hacia +Z. */
function yard(x: number, z: number, angle: number): { at: (u: number, v: number) => Vec2; bay: (u: number, v: number, heading?: number) => Bay; angle: number } {
  const at = (u: number, v: number): Vec2 => {
    const p = rotate(u, v, angle);
    return { x: x + p.x, z: z + p.z };
  };
  return { at, bay: (u, v, heading = 0) => ({ ...at(u, v), heading: angle + heading }), angle };
}

const SIDE = Math.PI / 2;
const SILVA = yard(110, 65, 2.62 - Math.PI);
const BARRERA = yard(165, -1020, 0.52 + Math.PI);
const ARCO = yard(705, 140, 1.05 + Math.PI);
const ROSILLO = yard(-175, -430, 2.09 + Math.PI);

export const DEALERS: readonly DealerDef[] = [
  // Junto a Cánovas: pocos coches, de los caros, y oficina de cristal.
  {
    spots: [SILVA.bay(-1.4, -3, 0.4), SILVA.bay(2.8, -3.3), SILVA.bay(7, -3, -0.4)],
    stock: ['berlina-gt', 'todoterreno-blindado', 'todoterreno'],
    desk: { ...SILVA.at(-6.6, -0.8), angle: SILVA.angle }, clerk: 40,
    deliveries: [SILVA.bay(-5.5, 4.6, SIDE), SILVA.bay(0, 4.6, SIDE), SILVA.bay(5.5, 4.6, SIDE)],
    flags: [],
    style: {
      name: 'AUTOMÓVILES SILVA', greet: 'Aquí no vendemos coches: los presentamos.', pale: 0xeceae4, trim: 0xb98f3f, cloth: 0x23303f,
      hut: { ...SILVA.bay(-6.6, -4.2), w: 5, d: 3, h: 2.7, walls: 'glass', roof: 0x23303f, board: 0x1b2530, ink: '#e9d7a8', font: 'serif' },
    },
  },
  // Frente a la plaza de toros: ocasión, en espiga y con banderines.
  {
    spots: [-8, -4.7, -1.4, 1.9, 5.2].map((u) => BARRERA.bay(u, -3, 0.6)),
    stock: ['utilitario', 'furgoneta', 'berlina', 'utilitario-copa', 'todoterreno'],
    desk: { ...BARRERA.at(9.4, -0.6), angle: BARRERA.angle }, clerk: 41,
    deliveries: [BARRERA.bay(-6, 4.4, SIDE), BARRERA.bay(0, 4.4, SIDE), BARRERA.bay(6, 4.4, SIDE)],
    flags: [{ a: BARRERA.at(-9.8, 0.9), b: BARRERA.at(7, 0.9) }, { a: BARRERA.at(-9.8, -6), b: BARRERA.at(7, -6) }],
    style: {
      name: 'OCASIÓN LA BARRERA', greet: 'Una sola dueña, y casi no lo sacaba. Palabra.', pale: 0xe6d9b4, trim: 0xb8322a, cloth: 0xe0a021,
      hut: { ...BARRERA.bay(9.4, -3.4), w: 3.4, d: 2.6, h: 2.5, walls: 'metal', tint: 0xe9e2d0, roof: 0xb8322a, board: 0xb8322a, ink: '#ffe9a0', font: 'heavy' },
    },
  },
];

export const GARAGES: readonly GarageDef[] = [
  // Barrio del sur: contenedor azul y todo a la vista.
  {
    bay: ARCO.bay(1.5, 0.6), clerk: 42,
    style: {
      name: 'MECÁNICA EL ARCO', greet: 'Déjalo ahí. ¿Le hacemos algo más que mirarlo?', frame: 0x2c5a8a, cart: 0xe0a021, drum: 0x8a3a2c,
      hut: { ...ARCO.bay(0.5, -4.4), w: 6, d: 2.4, h: 2.5, walls: 'metal', tint: 0x2c5a8a, roof: 0x234a72, board: 0x1c3a5a, ink: '#ffd25a', font: 'heavy' },
    },
  },
  // Al oeste: caseta de ladrillo con sus tejas, y la herramienta al otro lado.
  {
    bay: ROSILLO.bay(-1.5, 0.6), clerk: 43,
    style: {
      name: 'TALLERES ROSILLO', greet: 'Mi padre ya arreglaba el de tu padre. Dime.', frame: 0x3f6b4e, cart: 0x8a2626, drum: 0xd9c27a, mirror: true,
      hut: { ...ROSILLO.bay(3.4, -4), w: 4.2, d: 3, h: 2.5, walls: 'brick', roof: 'tiles', board: 0x2c4a36, ink: '#f4e6cc', font: 'hand' },
    },
  },
];

export const YARD_CLERKS: readonly NpcSpawn[] = [
  { id: 40, role: 'clerk', speed: 0, floor: 0, trade: 'sales', uniform: 0x23303f, waypoints: [SILVA.at(-6.6, -1.75)] },
  { id: 41, role: 'clerk', speed: 0, floor: 0, trade: 'sales', uniform: 0xb8322a, waypoints: [BARRERA.at(9.4, -1.5)] },
  { id: 42, role: 'clerk', speed: 0, floor: 0, trade: 'mechanic', uniform: 0x2c5a8a, waypoints: [ARCO.at(-1.2, -1.2)] },
  { id: 43, role: 'clerk', speed: 0, floor: 0, trade: 'mechanic', uniform: 0x3f6b4e, waypoints: [ROSILLO.at(1.2, -1.2)] },
];
