import type { Role } from '../empire/staff';
import type { Outfit } from './outfit';

/** Lo que un uniforme quita de la ropa de cada uno. */
const OFF = ['pattern', 'vest', 'reflective', 'jacket', 'apron', 'hat', 'beanie', 'cap', 'hood', 'shortSleeves', 'shorts', 'skirt', 'backpack', 'satchel', 'camera', 'scarf', 'headphones', 'gloves'] as const satisfies readonly (keyof Outfit)[];

/** El azul y el naranja de la casa: así se les reconoce de lejos. */
const BLUE = 0x2c5f78;
const ORANGE = 0xd9772b;

/** Ropa de trabajo de cada puesto. Los vigilantes van aparte: los viste `crewLook`. */
const WEAR: Readonly<Record<Role, Partial<Outfit> | null>> = {
  // Mono de una pieza y gorra.
  trabajador: { shirt: BLUE, pants: BLUE, cap: ORANGE, gloves: true, boots: 0x2b2622 },
  encargado: { shirt: 0xe8e4da, jacket: 0x7a3f33, pants: 0x2a2c33, boots: 0x2b2622 },
  conductor: { shirt: 0x50565e, vest: ORANGE, reflective: true, pants: 0x2f3b4c, boots: 0x2b2622 },
  // Está en la calle vendiendo: que se le conozca, pero sin cantar.
  distribuidor: { shirt: 0x33363a, jacket: 0x3d4a3f, hood: true, pants: 0x2d3138, cap: BLUE },
  seguridad: null,
};

/** Viste a un vecino con la ropa de su puesto: conserva su cuerpo, su cara y su pelo. */
export function dressForWork<T extends Outfit>(look: T, role: Role): T {
  const wear = WEAR[role];
  if (!wear) return look;
  for (const piece of OFF) delete look[piece];
  return Object.assign(look, wear);
}
