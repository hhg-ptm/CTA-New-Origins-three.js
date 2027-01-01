import { CAR_MODELS, type CarKind } from './carModels';

/**
 * Cómo se abre: `up`, portón que sube desde el techo; `deck`, tapa de un maletero aparte; `winged`, tapa con el alerón
 * puesto encima; `side`, puerta con la rueda de repuesto, que gira sobre un costado; `drop`, trampilla de una camioneta; `hood`, tapa que no llega a la zaga.
 */
export type LidStyle = 'up' | 'deck' | 'winged' | 'side' | 'drop' | 'hood';

/** Punto del perfil de la trasera: z y alto, en ejes del coche. */
type Point = readonly [z: number, y: number];

/**
 * Por dónde se corta la trasera de un modelo. El portón es la chapa que va de `hinge` a `lip` pasando por `edge`; en una
 * trampilla, `hinge` es la bisagra de abajo, `edge` el canto de arriba y `lip` su cara de dentro.
 */
export interface Lid {
  style: LidStyle;
  hinge: Point;
  edge: Point;
  lip: Point;
  /** Media anchura arriba y abajo. */
  half: readonly [top: number, low: number];
  /** Fondo del maletero, junto a los asientos, y suelo. */
  front: number;
  floor: number;
  /** Lo que gira al abrirse, en radianes. */
  swing: number;
}

/** Con el portón arriba o la tapa levantada, cuánto apunta hacia el cielo. */
const RAISED: Record<'up' | 'deck' | 'winged' | 'hood', number> = { up: 0.4, deck: 1.15, winged: 0.62, hood: 1 };
/** El suelo queda algo por debajo del borde de carga. */
const SUNK = 0.14;

function swingOf(style: LidStyle, hinge: Point, to: Point): number {
  if (style === 'side') return 1.75;
  if (style === 'drop') return -1.52;
  return RAISED[style] - Math.atan2(to[1] - hinge[1], hinge[0] - to[0]);
}

function lid(style: LidStyle, hinge: Point, edge: Point, lip: Point, half: readonly [number, number], front: number, sunk = SUNK): Lid {
  return { style, hinge, edge, lip, half, front, floor: lip[1] - sunk, swing: swingOf(style, hinge, style === 'up' ? lip : edge) };
}

/** Medidos sobre la sección de cada modelo, a 7 cm del eje; hacia los lados la chapa se aparta menos de 5 cm. */
const LIDS: Partial<Record<CarKind, Lid>> = {
  'compact-car': lid('up', [-1.57, 1.3], [-1.94, 0.93], [-1.97, 0.5], [0.5, 0.58], -1.42),
  hatch: lid('up', [-1.59, 1.28], [-2.12, 0.93], [-2.16, 0.5], [0.5, 0.58], -1.42),
  hurdes: lid('up', [-1.48, 1.38], [-1.69, 0.95], [-1.72, 0.48], [0.52, 0.55], -1.32),
  coria: lid('up', [-1.47, 1.31], [-1.85, 0.93], [-1.88, 0.5], [0.5, 0.55], -1.42),
  sora: lid('up', [-1.49, 1.35], [-1.87, 0.94], [-1.9, 0.5], [0.5, 0.58], -1.4),
  nami: lid('up', [-1.21, 1.31], [-2.21, 0.96], [-2.24, 0.5], [0.48, 0.58], -1.44),
  yama: lid('up', [-2.07, 1.67], [-2.33, 1.05], [-2.36, 0.64], [0.55, 0.45], -1.53),
  patrol: lid('up', [-1.57, 1.5], [-2.06, 1], [-2.1, 0.58], [0.5, 0.58], -1.5),
  zeta: lid('up', [-1.43, 1.36], [-2.04, 0.95], [-2.08, 0.54], [0.5, 0.58], -1.48),
  estate: lid('up', [-1.89, 1.29], [-2.23, 0.92], [-2.26, 0.5], [0.5, 0.58], -1.45),
  suv: lid('up', [-1.61, 1.53], [-2.06, 1.03], [-2.1, 0.6], [0.5, 0.58], -1.5),
  micro: lid('up', [-1.39, 1.36], [-1.71, 0.93], [-1.74, 0.5], [0.5, 0.58], -1.35),
  grandtour: lid('up', [-2.01, 1.65], [-2.19, 1.05], [-2.23, 0.65], [0.54, 0.55], -1.5),
  umbra: lid('up', [-1.9, 1.42], [-2.19, 1.01], [-2.26, 0.57], [0.5, 0.58], -1.52),
  pimienta: lid('up', [-2.04, 1.43], [-2.4, 1.05], [-2.44, 0.63], [0.5, 0.58], -1.53),
  british: lid('up', [-1.46, 1.32], [-1.67, 0.91], [-1.73, 0.54], [0.52, 0.55], -1.38),
  encina: lid('side', [-1.69, 1.67], [-1.77, 1.05], [-1.78, 0.71], [0.55, 0.55], -1.33),
  offroad: lid('side', [-1.88, 1.54], [-1.96, 1], [-1.99, 0.66], [0.55, 0.55], -1.55),
  bastion: lid('side', [-2.34, 1.8], [-2.34, 1.2], [-2.34, 0.72], [0.58, 0.58], -1.63),
  sedan: lid('deck', [-1.76, 1.01], [-2.19, 0.97], [-2.24, 0.5], [0.58, 0.58], -1.42),
  plasencia: lid('deck', [-1.72, 1], [-2.15, 0.97], [-2.2, 0.5], [0.58, 0.58], -1.42),
  tora: lid('deck', [-1.8, 0.95], [-2.03, 0.9], [-2.06, 0.54], [0.44, 0.44], -1.36),
  centella: lid('deck', [-1.74, 0.89], [-1.96, 0.72], [-2, 0.47], [0.54, 0.54], -1.4),
  coupe: lid('deck', [-1.8, 0.93], [-2.03, 0.85], [-2.07, 0.46], [0.45, 0.45], -1.3),
  classic: lid('deck', [-1.48, 0.92], [-1.97, 0.88], [-2.02, 0.5], [0.55, 0.55], -1.33),
  limousine: lid('deck', [-1.88, 0.99], [-2.48, 0.94], [-2.62, 0.57], [0.55, 0.55], -1.56),
  hypercar: lid('winged', [-1.91, 0.97], [-2.08, 0.92], [-2.12, 0.5], [0.44, 0.44], -1.4),
  turbo: lid('deck', [-1.82, 0.89], [-2.06, 0.74], [-2.09, 0.51], [0.44, 0.44], -1.4),
  'albor-gran': lid('deck', [-2.1, 1.04], [-2.38, 1], [-2.41, 0.58], [0.56, 0.56], -1.52),
  'albor-cabrio': lid('deck', [-1.72, 0.97], [-2.36, 0.97], [-2.41, 0.58], [0.56, 0.56], -1.42),
  'albor-coupe': lid('deck', [-1.98, 0.99], [-2.36, 0.97], [-2.41, 0.58], [0.56, 0.56], -1.47),
  novanta: lid('deck', [-1.86, 0.9], [-2.29, 0.86], [-2.31, 0.69], [0.56, 0.56], -1.6, 0.07),
  // La tapa acaba delante del alerón, que se queda en su sitio.
  vendaval: lid('hood', [-1.62, 0.97], [-1.96, 0.93], [-1.97, 0.9], [0.5, 0.5], -1.5, 0.24),
  muscle: lid('deck', [-1.98, 0.94], [-2.3, 0.89], [-2.34, 0.52], [0.55, 0.55], -1.42),
  bubble: lid('deck', [-1.69, 0.92], [-1.91, 0.77], [-2, 0.49], [0.54, 0.54], -1.42),
  sixties: lid('deck', [-1.46, 0.91], [-1.65, 0.76], [-1.68, 0.5], [0.5, 0.5], -1.32),
  pickup: lid('drop', [-2.42, 0.6], [-2.42, 1.13], [-2.36, 1.13], [0.45, 0.45], -1.05, 0),
  halcon: lid('drop', [-3.23, 0.87], [-3.23, 1.4], [-3.16, 1.4], [0.68, 0.68], -1.65, 0),
};

/** El portón de un modelo; las furgonetas, las motos y el autobús no llevan. Un taxi se corta como la berlina de la que sale. */
export function lidOf(kind: CarKind): Lid | null {
  const { file } = CAR_MODELS[kind];
  return LIDS[kind] ?? (file ? LIDS[file as CarKind] : undefined) ?? null;
}
