import type { Placed } from './decor';
import { mirrored, type DoorDef, type PlanDef, type Room, type RoomKind, type WindowDef } from './plan';

/** Viviendas en venta. Los edificios son los de la ciudad; por dentro son inventadas y no retratan la casa de nadie. */
export type Tier = 'economica' | 'media' | 'lujo' | 'atico';
export const TIERS: Readonly<Record<Tier, string>> = { economica: 'Económica', media: 'Gama media', lujo: 'De lujo', atico: 'Ático' };

export interface RoomLook {
  paint: string;
  floor: string;
}
export interface Listing {
  id: string;
  name: string;
  street: string;
  text: string;
  tier: Tier;
  price: number;
  /** Bloque de la ciudad, lado que hace de fachada y planta (0, la calle). */
  block: number;
  edge: number;
  floor: number;
  /** Metros desde la esquina izquierda de la fachada, vista desde la calle, y retranqueo. */
  along: number;
  inset: number;
  /** Acera ante el portal. */
  door: { x: number; z: number; face: number };
  plan: PlanDef;
  /** Lo que viene puesto y no se mueve. */
  fixed: readonly Placed[];
  /** Muebles con los que se entrega. */
  items: readonly Placed[];
  look: RoomLook;
  /** Habitaciones que no van como el resto. */
  looks: Readonly<Record<string, Partial<RoomLook>>>;
  mood: string;
  /** Te bajan el coche a la puerta. */
  garage?: boolean;
}

const room = (id: string, name: string, kind: RoomKind, x0: number, z0: number, x1: number, z1: number): Room => ({ id, name, kind, x0, z0, x1, z1 });
const door = (a: string, b: string, at: number, kind: DoorDef['kind'] = 'door', w = kind === 'door' ? 0.84 : 1.4): DoorDef => ({ between: [a, b], at, w, kind });
const win = (id: string, side: WindowDef['side'], at: number, w = 1.3, tall = false): WindowDef => ({ room: id, side, at, w, ...(tall ? { tall } : {}) });
const put = (piece: string, x: number, z: number, turn = 0, tint = 0): Placed => ({ piece, x, z, turn, tint });
/** Los muebles de un plano girado en un espejo. */
const flip = (w: number, items: readonly Placed[]): Placed[] => items.map((o) => ({ ...o, x: Math.round((w - o.x) * 1000) / 1000, turn: (360 - o.turn) % 360 }));

// ------------------------------------------------------------------ planos

/** Pasante: el salón a la calle, el dormitorio al patio y el baño en medio. */
const PASANTE: PlanDef = {
  w: 5.4, d: 8.8,
  rooms: [room('dormitorio', 'Dormitorio', 'dormitorio', 0, 0, 5.4, 3.2), room('bano', 'Baño', 'bano', 0, 3.2, 2.4, 5), room('entrada', 'Entrada', 'paso', 2.4, 3.2, 5.4, 5), room('salon', 'Salón cocina', 'salon', 0, 5, 5.4, 8.8)],
  open: [['entrada', 'salon']],
  doors: [door('dormitorio', 'entrada', 4.5), door('bano', 'entrada', 4.1)],
  windows: [win('dormitorio', 'back', 1.7, 1.3), win('salon', 'front', 1.3), win('salon', 'front', 3.9)],
  entry: { room: 'entrada', side: 'right', at: 4.3 },
};
/** Estudio: una sola pieza con el baño cerrado. */
const ESTUDIO: PlanDef = {
  w: 7, d: 6.8,
  rooms: [room('bano', 'Baño', 'bano', 0, 0, 2.2, 2.3), room('entrada', 'Entrada', 'paso', 2.2, 0, 3.8, 2.3), room('cocina', 'Cocina', 'cocina', 3.8, 0, 7, 2.3), room('salon', 'Estudio', 'salon', 0, 2.3, 7, 6.8)],
  open: [['entrada', 'salon'], ['cocina', 'salon'], ['entrada', 'cocina']],
  doors: [door('bano', 'entrada', 1.5)],
  windows: [win('salon', 'front', 1.5, 1.5), win('salon', 'front', 5.3, 1.5)],
  entry: { room: 'entrada', side: 'back', at: 3 },
};
/** Piso de siempre: pasillo a lo largo y habitaciones a los lados. */
const PASILLO: PlanDef = {
  w: 8.4, d: 10.3,
  rooms: [
    room('dormitorio', 'Dormitorio', 'dormitorio', 0, 0, 3.6, 4.2), room('bano', 'Baño', 'bano', 3.6, 0, 5.6, 4.2), room('cocina', 'Cocina', 'cocina', 5.6, 0, 8.4, 4.2),
    room('pasillo', 'Pasillo', 'paso', 0, 4.2, 8.4, 5.6), room('despacho', 'Despacho', 'despacho', 0, 5.6, 3, 10.3), room('salon', 'Salón', 'salon', 3, 5.6, 8.4, 10.3),
  ],
  open: [],
  doors: [door('dormitorio', 'pasillo', 2.9), door('bano', 'pasillo', 4.6), door('cocina', 'pasillo', 6.6), door('pasillo', 'despacho', 2.3), door('pasillo', 'salon', 5, 'arch')],
  windows: [win('dormitorio', 'back', 1.8, 1.3), win('dormitorio', 'left', 1.2, 1.2), win('cocina', 'back', 7, 1.2), win('despacho', 'front', 1.5, 1.3), win('salon', 'front', 4.4, 1.3), win('salon', 'front', 7, 1.3), win('despacho', 'left', 8, 1.3)],
  entry: { room: 'pasillo', side: 'right', at: 4.9 },
};
/** Nave en alto: salón diáfano con una terraza en la esquina. */
const DIAFANO: PlanDef = {
  w: 9.6, d: 8.4,
  rooms: [
    room('dormitorio', 'Dormitorio', 'dormitorio', 0, 0, 4.2, 3.4), room('bano', 'Baño', 'bano', 4.2, 0, 6.6, 3.4), room('entrada', 'Entrada', 'paso', 6.6, 0, 9.6, 3.4),
    room('salon', 'Salón diáfano', 'salon', 0, 3.4, 6.6, 8.4), room('comedor', 'Comedor', 'cocina', 6.6, 3.4, 9.6, 6.2), room('terraza', 'Terraza', 'terraza', 6.6, 6.2, 9.6, 8.4),
  ],
  open: [['salon', 'comedor'], ['entrada', 'comedor']],
  doors: [door('dormitorio', 'salon', 3.5), door('bano', 'entrada', 2.5), door('salon', 'terraza', 7.3, 'glass')],
  windows: [win('dormitorio', 'left', 1.7, 1.4), win('salon', 'left', 5.9, 2.2, true), win('salon', 'front', 1.8, 2.2, true), win('salon', 'front', 4.8, 2.2, true)],
  entry: { room: 'entrada', side: 'back', at: 8.4 },
};
/** Planta entera: el ascensor da al recibidor; a un lado se vive y al otro se duerme. */
const PLANTA: PlanDef = {
  w: 15.2, d: 10.2,
  rooms: [
    room('cocina', 'Cocina', 'cocina', 0, 0, 4.8, 4.4), room('aseo', 'Aseo', 'bano', 4.8, 0, 6.6, 4.4), room('entrada', 'Recibidor', 'paso', 6.6, 0, 8.6, 4.4), room('salon', 'Salón', 'salon', 0, 4.4, 8.6, 10.2),
    room('pasillo', 'Pasillo', 'paso', 8.6, 0, 9.9, 10.2), room('despacho', 'Despacho', 'despacho', 9.9, 0, 15.2, 3.4), room('vestidor', 'Vestidor', 'vestidor', 9.9, 3.4, 12.5, 5.6),
    room('bano', 'Baño principal', 'bano', 12.5, 3.4, 15.2, 5.6), room('dormitorio', 'Dormitorio', 'dormitorio', 9.9, 5.6, 15.2, 10.2),
  ],
  open: [['cocina', 'salon'], ['entrada', 'pasillo'], ['entrada', 'salon']],
  doors: [door('aseo', 'entrada', 3.4), door('pasillo', 'despacho', 2.4), door('pasillo', 'dormitorio', 6.4), door('vestidor', 'dormitorio', 11.7), door('bano', 'dormitorio', 13.2)],
  windows: [
    win('cocina', 'left', 2.4, 1.8), win('salon', 'left', 7.3, 3.2, true), win('salon', 'front', 2.2, 3, true), win('salon', 'front', 6.2, 3, true), win('despacho', 'right', 1.7, 1.8), win('despacho', 'back', 12.5, 2.4),
    win('bano', 'right', 4.5, 1), win('dormitorio', 'right', 7.9, 2.2, true), win('dormitorio', 'front', 12.5, 3.2, true),
  ],
  entry: { room: 'entrada', side: 'back', at: 7.6, lift: true },
};
/** Con terraza corrida: todo lo que se vive da a ella. */
const TERRAZA: PlanDef = {
  w: 14.5, d: 11,
  rooms: [
    room('despacho', 'Biblioteca', 'despacho', 0, 0, 4.2, 3.4), room('entrada', 'Recibidor', 'paso', 4.2, 0, 7.4, 3.4), room('cocina', 'Cocina', 'cocina', 7.4, 0, 10.4, 3.4), room('salon', 'Salón', 'salon', 0, 3.4, 7.4, 8.8),
    room('comedor', 'Comedor', 'salon', 7.4, 3.4, 10.4, 8.8), room('vestidor', 'Vestidor', 'vestidor', 10.4, 0, 14.5, 2.2), room('bano', 'Baño', 'bano', 10.4, 2.2, 14.5, 4.8), room('dormitorio', 'Dormitorio', 'dormitorio', 10.4, 4.8, 14.5, 8.8),
    room('terraza', 'Terraza', 'terraza', 0, 8.8, 14.5, 11),
  ],
  open: [['entrada', 'salon'], ['salon', 'comedor'], ['cocina', 'comedor']],
  doors: [
    door('despacho', 'entrada', 2.5), door('entrada', 'cocina', 2.6, 'arch', 1.1), door('comedor', 'dormitorio', 5.5), door('bano', 'dormitorio', 11.2), door('vestidor', 'bano', 11.2), door('salon', 'terraza', 2.3, 'glass', 2), door('salon', 'terraza', 5.6, 'glass', 2),
    door('dormitorio', 'terraza', 13.4, 'glass', 1.2),
  ],
  windows: [win('despacho', 'left', 1.7, 1.4), win('salon', 'left', 6.2, 2.4, true), win('despacho', 'back', 2.1, 1.6)],
  entry: { room: 'entrada', side: 'back', at: 5.8, lift: true },
};
/** La última planta de una torre: la ciudad por los cuatro lados y la terraza a lo ancho. */
const TORRE: PlanDef = {
  w: 16.7, d: 10.8,
  rooms: [
    room('cocina', 'Cocina', 'cocina', 0, 0, 5, 3.4), room('entrada', 'Recibidor', 'paso', 5, 0, 8.4, 3.4), room('salon', 'Salón', 'salon', 0, 3.4, 8.4, 8.4), room('pasillo', 'Galería', 'paso', 8.4, 0, 9.7, 8.4),
    room('despacho', 'Despacho', 'despacho', 9.7, 0, 13, 3), room('vestidor', 'Vestidor', 'vestidor', 9.7, 3, 13, 5), room('bano', 'Baño', 'bano', 13, 0, 16.7, 5), room('dormitorio', 'Dormitorio', 'dormitorio', 9.7, 5, 16.7, 8.4),
    room('terraza', 'Terraza', 'terraza', 0, 8.4, 16.7, 10.8),
  ],
  open: [['cocina', 'salon'], ['entrada', 'salon'], ['entrada', 'pasillo']],
  doors: [
    door('pasillo', 'despacho', 2.2), door('pasillo', 'dormitorio', 5.8), door('vestidor', 'dormitorio', 10.6), door('bano', 'dormitorio', 13.8), door('salon', 'terraza', 2.2, 'glass', 2.6), door('salon', 'terraza', 6.2, 'glass', 2.6),
    door('dormitorio', 'terraza', 11.2, 'glass', 1.6), door('pasillo', 'terraza', 9.05, 'glass', 0.9),
  ],
  windows: [
    win('cocina', 'left', 1.7, 1.8), win('cocina', 'back', 3.6, 1.6), win('salon', 'left', 5.9, 3.4, true), win('despacho', 'back', 11.4, 2.2), win('bano', 'right', 3, 2.2), win('bano', 'back', 14.9, 1.6), win('dormitorio', 'right', 6.7, 2.2, true),
  ],
  entry: { room: 'entrada', side: 'back', at: 6.7, lift: true },
};
/** El mayor: dos alas, gimnasio y una terraza en esquina. Las vistas, a la derecha; su bloque las tiene a la izquierda. */
const DOS_ALAS: PlanDef = {
  w: 20, d: 12,
  rooms: [
    room('gimnasio', 'Gimnasio', 'gimnasio', 0, 0, 5, 4.4), room('aseo', 'Aseo', 'bano', 5, 0, 7.4, 4.4), room('despacho', 'Despacho', 'despacho', 7.4, 0, 12.6, 4.4), room('vestidor', 'Vestidor', 'vestidor', 12.6, 0, 15.8, 4.4),
    room('bano', 'Baño principal', 'bano', 15.8, 0, 20, 4.4), room('pasillo', 'Galería', 'paso', 0, 4.4, 12.6, 5.9), room('dormitorio', 'Dormitorio', 'dormitorio', 12.6, 4.4, 20, 8.4), room('salon', 'Gran salón', 'salon', 0, 5.9, 8.4, 12),
    room('cocina', 'Cocina comedor', 'cocina', 8.4, 5.9, 12.6, 12), room('terraza', 'Terraza', 'terraza', 12.6, 8.4, 20, 12),
  ],
  open: [['salon', 'cocina']],
  doors: [
    door('gimnasio', 'pasillo', 2.2), door('aseo', 'pasillo', 6.2), door('despacho', 'pasillo', 9), door('pasillo', 'salon', 3.6, 'arch', 2.4), door('pasillo', 'cocina', 10.5, 'arch', 1.6), door('pasillo', 'dormitorio', 5.1), door('vestidor', 'dormitorio', 14.9),
    door('bano', 'dormitorio', 16.5), door('cocina', 'terraza', 10.2, 'glass', 2.2), door('dormitorio', 'terraza', 18.2, 'glass', 1.8),
  ],
  windows: [win('bano', 'right', 2.2, 2), win('dormitorio', 'right', 6.3, 2.4, true), win('salon', 'front', 2.2, 3, true), win('salon', 'front', 6.2, 3, true), win('cocina', 'front', 10.5, 2.4, true)],
  entry: { room: 'pasillo', side: 'left', at: 5.15, lift: true },
};

// -------------------------------------------------------------- viviendas

export const LISTINGS: readonly Listing[] = [
  {
    id: 'sanguino', name: 'Primero en Sanguino Michel', street: 'Calle Sanguino Michel', tier: 'economica', price: 16000, block: 6431, edge: 0, floor: 1, along: 1.4, inset: 0.28, door: { x: -358.34, z: 376.18, face: 1.081 },
    text: 'Pequeño y con luz por los dos lados. Necesita cariño, pero el bloque es tranquilo.', plan: PASANTE, look: { paint: 'crema', floor: 'terrazo' }, looks: { bano: { paint: 'cal', floor: 'baldosa' } }, mood: 'calida',
    fixed: [put('cocina-2', 0.4, 6.15, 90), put('nevera', 0.42, 7.55, 90), put('retrete', 0.3, 3.62), put('lavabo', 0.95, 3.52), put('ducha', 0.7, 4.45, 180)],
    items: [put('cama-doble', 1.7, 1.15, 0, 1), put('mesilla', 0.5, 0.3), put('armario', 3.9, 0.4), put('sofa-dos', 4.9, 7, 270, 3), put('mesa-baja', 3.8, 7, 90), put('mesa-comer', 2.2, 7.6, 0), put('silla', 2.2, 6.95, 0), put('silla', 2.2, 8.25, 180)],
  },
  {
    id: 'leal', name: 'Estudio en Virgen del Pilar', street: 'Calle Virgen del Pilar', tier: 'economica', price: 14500, block: 2493, edge: 1, floor: 1, along: 6, inset: 0.28, door: { x: 263.22, z: 92.96, face: -0.745 },
    text: 'Una sola pieza: cocinas viendo la tele y duermes viendo la cocina. Barato de verdad.', plan: ESTUDIO, look: { paint: 'cal', floor: 'barro' }, looks: { bano: { floor: 'baldosa' } }, mood: 'calida',
    fixed: [put('cocina-2', 5.9, 0.4, 0, 1), put('nevera', 4.4, 0.42), put('retrete', 0.4, 0.42), put('lavabo', 1.1, 0.32, 0, 1), put('ducha', 0.7, 1.75, 180)],
    items: [put('cama-sola', 0.6, 5.65, 180, 2), put('armario', 0.42, 3.4, 90), put('sofa-dos', 4.2, 6.3, 180, 1), put('mesa-baja', 4.2, 5.2), put('tele', 4.2, 3.4, 0, 1), put('planta', 6.55, 6.35)],
  },
  {
    id: 'sorapan', name: 'Quinto en Médico Sorapán', street: 'Calle Médico Sorapán', tier: 'media', price: 72000, block: 2556, edge: 1, floor: 5, along: 0.3, inset: 0.28, door: { x: 368.59, z: 276.22, face: -0.918 },
    text: 'El piso de toda la vida: pasillo, tres piezas grandes y las vistas que no tienen los de abajo.', plan: PASILLO, look: { paint: 'cal', floor: 'roble' }, looks: { bano: { floor: 'baldosa', paint: 'niebla' }, cocina: { floor: 'baldosa' }, despacho: { paint: 'salvia' } }, mood: 'calida',
    fixed: [put('cocina-3', 8, 2.1, 270, 0), put('nevera', 6, 0.42, 0), put('retrete', 3.95, 0.42), put('lavabo', 4.75, 0.32), put('banera', 4.05, 2.5, 90)],
    items: [
      put('cama-doble', 1.8, 1.15, 0, 3), put('mesilla', 0.7, 0.3), put('mesilla', 2.9, 0.3), put('armario-corredera', 1.2, 3.8, 180), put('escritorio', 0.42, 7, 90), put('silla-acolchada', 1.15, 7, 270), put('estanteria', 1.5, 9.9, 180),
      put('sofa-tres', 5.7, 9.6, 180, 1), put('mesa-redonda', 5.7, 8.3), put('tele', 7.5, 5.9), put('mesa-comer', 7.7, 7.3, 90), put('silla', 7.05, 7.3, 90), put('planta', 3.45, 9.85),
    ],
  },
  {
    id: 'viriato', name: 'Diáfano en Hernán Cortés', street: 'Avenida Hernán Cortés', tier: 'media', price: 84000, block: 6090, edge: 1, floor: 4, along: 0.3, inset: 0.28, door: { x: -144.14, z: -673.3, face: 1.633 }, garage: true,
    text: 'Era un almacén de telas. Ventanales de suelo a techo, cemento pulido y una terraza en la esquina.', plan: DIAFANO, look: { paint: 'perla', floor: 'cemento' }, looks: { dormitorio: { paint: 'carbon', floor: 'gris' }, bano: { floor: 'pizarra' }, terraza: { floor: 'barro' } }, mood: 'neutra',
    fixed: [put('cocina-3', 9.2, 1.9, 270, 3), put('nevera', 9.19, 3.85, 270, 2), put('retrete', 4.55, 0.42), put('lavabo', 5.4, 0.32, 0, 2), put('ducha', 4.75, 2.65, 90, 1)],
    items: [
      put('cama-doble', 1.2, 1.15, 0, 6), put('vestidor', 3, 0.35), put('sofa-tres', 2.6, 7.4, 180, 6), put('mesa-baja', 2.6, 6.2, 0, 5), put('tele-grande', 1.6, 3.75), put('estanteria-tubo', 6.35, 5.3, 270), put('mesa-comer', 8, 5, 0, 5),
      put('taburete', 7.6, 5.65, 180), put('taburete', 8.4, 5.65, 180), put('ficus', 9, 7.8),
    ],
  },
  {
    id: 'alemania', name: 'Planta entera en Alemania', street: 'Avenida de Alemania', tier: 'lujo', price: 235000, block: 6467, edge: 1, floor: 8, along: 0.3, inset: 0.3, door: { x: -474, z: 818.7, face: -2.05 }, garage: true,
    text: 'El ascensor se abre en tu recibidor. Salón de esquina, suite con vestidor y nadie al otro lado de la pared.', plan: PLANTA, look: { paint: 'cal', floor: 'roble' },
    looks: { cocina: { floor: 'marmol' }, aseo: { floor: 'pizarra', paint: 'noche' }, bano: { floor: 'marmol' }, despacho: { paint: 'botella', floor: 'nogal' }, entrada: { floor: 'marmol' } }, mood: 'neutra',
    fixed: [put('cocina-3', 2.2, 0.4, 0, 3), put('nevera', 4.35, 0.42, 0, 2), put('isla', 2.5, 2.5, 0, 0), put('retrete', 5.7, 0.42), put('lavabo', 5.13, 2.2, 90, 2), put('lavabo-doble', 13.7, 3.75, 0, 1), put('retrete', 14.78, 3.85, 270), put('ducha', 14.5, 5.05, 180, 1)],
    items: [
      put('sofa-modular', 2.3, 9.5, 180, 7), put('mesa-marmol', 2.3, 8), put('tele-grande', 2.2, 5.3, 0), put('mesa-grande', 6.3, 8.1, 0, 2), put('silla-acolchada', 5.8, 7.3, 0, 6), put('silla-acolchada', 6.8, 7.3, 0, 6), put('silla-acolchada', 5.8, 8.95, 180, 6),
      put('silla-acolchada', 6.8, 8.95, 180, 6), put('cama-suite', 14, 7.9, 270, 1), put('mesilla', 14.85, 6.4, 270, 5), put('armario-corredera', 11, 3.8, 0, 2), put('despacho', 12.6, 1.5, 180, 2), put('butaca-club', 12.6, 0.55, 0), put('estanteria', 14.9, 2.6, 270, 2), put('consola', 8.3, 4, 180, 2),
      put('ficus', 8, 9.7),
    ],
  },
  {
    id: 'virgen', name: 'Sexto con terraza en la Montaña', street: 'Avenida Virgen de la Montaña', tier: 'lujo', price: 260000, block: 2641, edge: 0, floor: 6, along: 0.3, inset: 0.3, door: { x: 207.46, z: -61.39, face: 2.405 }, garage: true,
    text: 'Catorce metros de terraza. Desde el salón, el comedor y la cama se sale a ella. Con biblioteca.', plan: TERRAZA, look: { paint: 'crema', floor: 'nogal' },
    looks: { cocina: { floor: 'baldosa', paint: 'cal' }, bano: { floor: 'marmol', paint: 'salvia' }, despacho: { paint: 'noche' }, terraza: { floor: 'barro' }, dormitorio: { paint: 'rosa' } }, mood: 'calida',
    fixed: [put('cocina-2', 8.5, 0.4, 0, 2), put('nevera', 9.9, 0.42, 0, 2), put('retrete', 14.08, 2.75, 270), put('lavabo-doble', 12.9, 2.55, 0, 0), put('banera-exenta', 13.5, 4.3, 0, 0)],
    items: [
      put('sofa-chester', 1, 6.5, 90, 1), put('butaca-club', 3.2, 7.6, 180, 1), put('mesa-marmol', 2.7, 6.3, 90), put('tele-grande', 3.9, 3.75, 0, 2), put('piano', 1.1, 3.8, 0), put('mesa-banquete', 8.9, 6.9, 90), put('silla', 8.05, 6.3, 90, 2), put('silla', 8.05, 7.3, 90, 2), put('silla', 9.75, 6.3, 270, 2),
      put('silla', 9.75, 7.3, 270, 2), put('cama-clasica', 13.35, 6.7, 270, 2), put('mesilla', 14.2, 5.4, 270, 1), put('armario-corredera', 13, 0.4, 0, 3), put('estanteria', 0.25, 2.8, 90, 1), put('vitrina', 3.6, 0.3, 0, 1), put('escritorio', 1.4, 1.5, 180, 1), put('tumbona', 9, 9.95, 90), put('olivo', 0.7, 10.4),
    ],
  },
  {
    id: 'moctezuma', name: 'Ático en Sánchez Manzano', street: 'Calle Sánchez Manzano', tier: 'atico', price: 640000, block: 6253, edge: 1, floor: 14, along: 0.3, inset: 0.3, door: { x: -64.41, z: 425.22, face: 1.067 }, garage: true,
    text: 'Planta catorce. Por debajo, la ciudad entera; por encima, las cigüeñas. Terraza de lado a lado.', plan: TORRE, look: { paint: 'perla', floor: 'nogal' },
    looks: { cocina: { floor: 'pizarra' }, bano: { floor: 'marmol', paint: 'cal' }, terraza: { floor: 'pizarra' }, entrada: { floor: 'marmol' }, despacho: { paint: 'terracota' }, dormitorio: { floor: 'moqueta', paint: 'noche' } }, mood: 'neutra',
    fixed: [put('cocina-3', 1.65, 0.4, 0, 3), put('nevera', 4.55, 0.42, 0, 2), put('isla', 2.6, 2.15, 0, 0), put('retrete', 16.28, 1.1, 270), put('lavabo-doble', 13.35, 2.2, 90, 1), put('banera-exenta', 15, 3.9, 0, 1), put('ducha', 14, 0.55, 0, 1)],
    items: [
      put('sofa-modular', 1, 6, 90, 6), put('mesa-marmol', 2.9, 6, 90, 1), put('tele-grande', 7.9, 6.9, 270), put('mesa-grande', 6.2, 4.2, 0, 5), put('silla-acolchada', 5.7, 5, 180, 2), put('silla-acolchada', 6.7, 5, 180, 2), put('cama-suite', 15.5, 6.9, 270, 6), put('mesilla', 16.35, 5.4, 270, 5),
      put('armario-corredera', 11.8, 3.45, 0, 2), put('despacho', 11.6, 1.2, 0, 2), put('butaca-club', 11.6, 2.4, 180, 2), put('tumbona', 3.9, 9.7, 90, 0), put('tumbona', 7.6, 9.7, 90, 0), put('olivo', 16, 10.1, 0, 1), put('jardinera', 12.9, 10.5, 180),
    ],
  },
  {
    id: 'canovas', name: 'Gran ático de Cánovas', street: 'Avenida de España', tier: 'atico', price: 790000, block: 1444, edge: 3, floor: 10, along: 0.3, inset: 0.3, door: { x: 28.14, z: -154.44, face: -2.07 }, garage: true,
    text: 'Doscientos cuarenta metros sobre el paseo. Gimnasio, dos alas y una terraza en la que cabe una fiesta.', plan: mirrored(DOS_ALAS), look: { paint: 'cal', floor: 'marmol' },
    looks: { gimnasio: { floor: 'cemento', paint: 'carbon' }, despacho: { floor: 'nogal', paint: 'botella' }, dormitorio: { floor: 'moqueta', paint: 'arena' }, vestidor: { floor: 'moqueta' }, terraza: { floor: 'baldosa' }, aseo: { paint: 'noche' } }, mood: 'neutra',
    fixed: flip(20, [
      put('cocina-2', 12.2, 7.15, 270, 3), put('isla', 10.3, 8.2, 0, 0), put('nevera', 8.85, 6.32, 0, 2), put('retrete', 5.4, 0.42), put('lavabo', 6.4, 0.32, 0, 2), put('lavabo-doble', 17.9, 0.35, 0, 2), put('retrete', 19.6, 3.9, 270), put('banera-exenta', 16.35, 2.1, 90, 0),
      put('ducha', 19.3, 0.6, 0, 0),
    ]),
    items: flip(20, [
      put('sofa-chester', 2.4, 10.9, 180, 2), put('sofa-chester', 0.65, 8.9, 90, 2), put('mesa-marmol', 2.4, 9.2), put('tele-grande', 5.7, 11.5, 180), put('billar', 6.4, 8.4, 90, 1), put('mesa-grande', 10.2, 10.6, 0, 5), put('silla-acolchada', 9.7, 9.8, 0, 2), put('silla-acolchada', 10.7, 9.8, 0, 2),
      put('cinta', 1, 1.2, 0), put('pesas', 3.4, 1.4, 0), put('despacho', 10, 1.6, 0, 2), put('butaca-club', 10, 0.55, 0, 2), put('estanteria', 7.65, 2, 90, 2), put('vitrina', 12.3, 2, 270, 2), put('armario-corredera', 14.2, 0.4, 0, 2), put('vestidor', 15.45, 2.3, 270, 1), put('cama-suite', 18.7, 6.3, 270, 7), put('mesilla', 19.65, 4.8, 270, 4), put('tumbona', 15.2, 10.9, 90, 4),
      put('tumbona', 18, 10.9, 90, 4), put('olivo', 19.5, 9.6, 0, 1), put('escultura-aro', 8, 5.15),
    ]),
  },
];

const byId = new Map(LISTINGS.map((l) => [l.id, l]));
export const listingOf = (id: string): Listing | undefined => byId.get(id);
