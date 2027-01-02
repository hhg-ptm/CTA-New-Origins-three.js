/** Lo que se puede poner en una vivienda y de qué se pueden vestir sus paredes y suelos. Solo datos. */

export type Style = 'sencillo' | 'nordico' | 'clasico' | 'moderno' | 'industrial';
export const STYLES: Readonly<Record<Style, string>> = { sencillo: 'Sencillo', nordico: 'Nórdico', clasico: 'Clásico', moderno: 'Moderno', industrial: 'Industrial' };

export type Group = 'asientos' | 'mesas' | 'camas' | 'guardar' | 'aparatos' | 'luces' | 'pared' | 'textil' | 'plantas' | 'objetos';
export const GROUPS: Readonly<Record<Group, string>> = {
  asientos: 'Asientos', mesas: 'Mesas', camas: 'Camas', guardar: 'Armarios', aparatos: 'Aparatos', luces: 'Luces', pared: 'Pared', textil: 'Alfombras', plantas: 'Plantas', objetos: 'Objetos',
};

/** Dónde se apoya: en el suelo, tendido en él, sobre un mueble (o el suelo), en la pared o en el techo. */
export type Rest = 'floor' | 'rug' | 'top' | 'wall' | 'ceiling';
/** Para qué sirve, si sirve para algo. */
export type Use = 'bed' | 'wardrobe' | 'seat' | 'desk' | 'tv';

export interface Piece {
  id: string;
  name: string;
  group: Group | 'fijo';
  style: Style;
  price: number;
  /** Ancho, fondo y alto en metros. De espaldas al fondo del plano; mira a la calle con giro 0. */
  w: number;
  d: number;
  h: number;
  rest: Rest;
  /** Colores a elegir. */
  tints: readonly number[];
  use?: Use;
  /** Altura a la que se le pueden dejar cosas encima. */
  top?: number;
  /** En pared: cota de su borde inferior. */
  hang?: number;
  /** Da luz. */
  light?: number;
}

const FABRIC = [0x8a8f94, 0x4c5d6b, 0x6b4e43, 0x4f6152, 0xb98a3e, 0x8c3f3a, 0x2c3038, 0xd8cdb8] as const;
const WOOD = [0xa8794a, 0x6e4b30, 0x3a2a20, 0xd6b88a, 0xe8e4da, 0x2b2d30] as const;
const FRAME = [0x2b2d30, 0xe8e4da, 0xa8794a, 0xb08d3c] as const;
const BRIGHT = [0xe9e4d8, 0x2f6f5c, 0xb0532f, 0x3d5f86, 0xd3a640, 0x8c3f5a, 0x2b2d30] as const;
const METAL = [0x2b2d30, 0xb08d3c, 0xb9bdbf, 0xe8e4da] as const;

type Row = readonly [id: string, name: string, style: Style, price: number, w: number, d: number, h: number, tints: readonly number[], more?: Partial<Piece>];
const rows = (group: Piece['group'], rest: Rest, list: readonly Row[]): Piece[] => list.map(([id, name, style, price, w, d, h, tints, more]) => ({ id, name, group, style, price, w, d, h, rest, tints, ...more }));

export const PIECES: readonly Piece[] = [
  ...rows('asientos', 'floor', [
    ['sofa-dos', 'Sofá de dos plazas', 'sencillo', 240, 1.5, 0.84, 0.8, FABRIC, { use: 'seat' }],
    ['sofa-tres', 'Sofá de tres plazas', 'nordico', 620, 2.1, 0.88, 0.8, FABRIC, { use: 'seat' }],
    ['sofa-chester', 'Sofá capitoné', 'clasico', 1900, 2.2, 0.94, 0.76, [0x5a2f24, 0x2f4a3c, 0x1f2a3c, 0x8c6a3c], { use: 'seat' }],
    ['sofa-modular', 'Sofá modular', 'moderno', 3200, 2.9, 1.02, 0.68, FABRIC, { use: 'seat' }],
    ['butaca', 'Butaca', 'sencillo', 130, 0.8, 0.78, 0.84, FABRIC, { use: 'seat' }],
    ['butaca-lectura', 'Butaca de lectura', 'nordico', 480, 0.78, 0.84, 1.04, FABRIC, { use: 'seat' }],
    ['butaca-club', 'Butaca de club', 'clasico', 890, 0.9, 0.86, 0.76, [0x5a2f24, 0x2f4a3c, 0x1f2a3c], { use: 'seat' }],
    ['silla', 'Silla', 'sencillo', 35, 0.44, 0.46, 0.86, WOOD, { use: 'seat' }],
    ['silla-acolchada', 'Silla acolchada', 'moderno', 160, 0.5, 0.54, 0.82, FABRIC, { use: 'seat' }],
    ['taburete', 'Taburete alto', 'industrial', 75, 0.38, 0.38, 0.76, WOOD, { use: 'seat' }],
    ['banco', 'Banco de entrada', 'nordico', 190, 1.1, 0.36, 0.46, WOOD, { use: 'seat' }],
    ['tumbona', 'Tumbona', 'moderno', 420, 0.7, 1.8, 0.7, BRIGHT, { use: 'seat' }],
  ]),
  ...rows('mesas', 'floor', [
    ['mesa-baja', 'Mesa baja', 'sencillo', 70, 0.9, 0.5, 0.42, WOOD, { top: 0.42 }],
    ['mesa-redonda', 'Mesa baja redonda', 'nordico', 210, 0.84, 0.84, 0.4, WOOD, { top: 0.4 }],
    ['mesa-marmol', 'Mesa baja de mármol', 'moderno', 980, 1.2, 0.7, 0.36, [0xefece6, 0x2b2d30], { top: 0.36 }],
    ['mesa-comer', 'Mesa de comer', 'sencillo', 160, 1.2, 0.75, 0.75, WOOD, { top: 0.75 }],
    ['mesa-grande', 'Mesa de roble', 'nordico', 780, 1.9, 0.92, 0.75, WOOD, { top: 0.75 }],
    ['mesa-banquete', 'Mesa de banquete', 'clasico', 2400, 2.5, 1.05, 0.77, [0x3a2a20, 0x6e4b30], { top: 0.77 }],
    ['mesa-auxiliar', 'Mesa auxiliar', 'industrial', 60, 0.42, 0.42, 0.52, METAL, { top: 0.52 }],
    ['mesilla', 'Mesilla', 'sencillo', 55, 0.44, 0.38, 0.5, WOOD, { top: 0.5 }],
    ['consola', 'Consola', 'clasico', 430, 1.1, 0.34, 0.82, WOOD, { top: 0.82 }],
    ['escritorio', 'Escritorio con ordenador', 'sencillo', 520, 1.2, 0.62, 1.16, WOOD, { use: 'desk' }],
    ['despacho', 'Mesa de despacho', 'clasico', 2900, 1.8, 0.85, 1.18, [0x3a2a20, 0x6e4b30, 0x2b2d30], { use: 'desk' }],
  ]),
  ...rows('camas', 'floor', [
    ['cama-sola', 'Cama individual', 'sencillo', 180, 0.95, 2, 0.86, FABRIC, { use: 'bed' }],
    ['cama-doble', 'Cama de matrimonio', 'nordico', 540, 1.5, 2.06, 0.96, FABRIC, { use: 'bed' }],
    ['cama-clasica', 'Cama con cabecero de nogal', 'clasico', 1700, 1.68, 2.14, 1.24, [0x6b2f38, 0x31485c, 0x47573f, 0xd8cdb8], { use: 'bed' }],
    ['cama-suite', 'Cama de suite', 'moderno', 3800, 2, 2.2, 1.1, FABRIC, { use: 'bed' }],
  ]),
  ...rows('guardar', 'floor', [
    ['armario', 'Armario', 'sencillo', 260, 1.1, 0.58, 2, WOOD, { use: 'wardrobe' }],
    ['armario-corredera', 'Armario de correderas', 'moderno', 1100, 1.9, 0.62, 2.3, [0xe8e4da, 0x8a8f94, 0x2b2d30, 0xa8794a], { use: 'wardrobe' }],
    ['vestidor', 'Vestidor abierto', 'industrial', 740, 1.6, 0.5, 2, METAL, { use: 'wardrobe' }],
    ['comoda', 'Cómoda', 'clasico', 380, 1.05, 0.46, 0.84, WOOD, { top: 0.84 }],
    ['estanteria', 'Estantería con libros', 'sencillo', 190, 1.02, 0.34, 1.9, WOOD],
    ['estanteria-tubo', 'Estantería de tubo', 'industrial', 340, 1.3, 0.36, 2, METAL],
    ['aparador', 'Aparador', 'nordico', 560, 1.6, 0.44, 0.74, WOOD, { top: 0.74 }],
    ['vitrina', 'Vitrina', 'clasico', 1250, 0.95, 0.42, 1.95, WOOD],
  ]),
  ...rows('aparatos', 'floor', [
    ['tele', 'Televisor con mueble', 'sencillo', 320, 1.2, 0.4, 1.16, WOOD, { use: 'tv' }],
    ['tele-grande', 'Televisor de 75 pulgadas', 'moderno', 2100, 2, 0.42, 1.5, [0x2b2d30, 0xe8e4da, 0xa8794a], { use: 'tv' }],
    ['equipo', 'Equipo de música', 'moderno', 690, 1.1, 0.4, 0.98, [0x2b2d30, 0xa8794a]],
    ['tocadiscos', 'Mueble de vinilos', 'nordico', 450, 0.9, 0.42, 0.86, WOOD],
    ['billar', 'Mesa de billar', 'clasico', 4600, 2.3, 1.3, 0.84, [0x2f6f4c, 0x2f4f86, 0x7a2f38]],
    ['cinta', 'Cinta de correr', 'moderno', 1300, 0.8, 1.7, 1.36, [0x2b2d30]],
    ['pesas', 'Banco de pesas', 'industrial', 650, 1.3, 1.3, 1.2, [0x2b2d30, 0x8c3f3a]],
    ['arcade', 'Máquina recreativa', 'industrial', 1500, 0.72, 0.8, 1.78, [0x2f4f86, 0x8c3f3a, 0x2f6f5c]],
    ['piano', 'Piano de pared', 'clasico', 3400, 1.5, 0.62, 1.22, [0x1c1a19, 0x5a3826]],
  ]),
  ...rows('luces', 'floor', [
    ['lampara-pie', 'Lámpara de pie', 'sencillo', 65, 0.4, 0.4, 1.58, BRIGHT, { light: 1 }],
    ['lampara-arco', 'Lámpara de arco', 'moderno', 540, 1.3, 0.4, 2, METAL, { light: 1.3 }],
    ['lampara-tripode', 'Lámpara de trípode', 'nordico', 210, 0.56, 0.56, 1.5, BRIGHT, { light: 1.1 }],
  ]),
  ...rows('luces', 'top', [['lampara-mesa', 'Lámpara de mesa', 'sencillo', 30, 0.24, 0.24, 0.42, BRIGHT, { light: 0.6 }], ['flexo', 'Flexo', 'industrial', 42, 0.2, 0.26, 0.44, BRIGHT, { light: 0.5 }]]),
  ...rows('luces', 'ceiling', [
    ['colgante', 'Lámpara colgante', 'nordico', 90, 0.44, 0.44, 0.9, BRIGHT, { light: 1.2 }],
    ['colgante-tres', 'Tres bombillas', 'industrial', 180, 1, 0.16, 0.85, METAL, { light: 1.3 }],
    ['arana', 'Lámpara de araña', 'clasico', 1600, 0.9, 0.9, 0.95, [0xb08d3c, 0xb9bdbf], { light: 1.9 }],
    ['plafon', 'Plafón', 'sencillo', 40, 0.42, 0.42, 0.12, [0xefece6], { light: 1.1 }],
  ]),
  ...rows('pared', 'wall', [
    ['cuadro-campo', 'Cuadro de dehesa', 'clasico', 140, 0.9, 0.05, 0.66, FRAME, { hang: 1.3 }],
    ['cuadro-abstracto', 'Cuadro abstracto', 'moderno', 380, 1.2, 0.05, 0.9, FRAME, { hang: 1.15 }],
    ['cuadro-torre', 'Cuadro de torre al anochecer', 'nordico', 160, 0.6, 0.05, 0.8, FRAME, { hang: 1.2 }],
    ['fotos', 'Fotos de familia', 'sencillo', 25, 1, 0.04, 0.62, FRAME, { hang: 1.3 }],
    ['foto-coche', 'Foto de tu primer coche', 'sencillo', 30, 0.5, 0.04, 0.4, FRAME, { hang: 1.4 }],
    ['espejo', 'Espejo redondo', 'nordico', 95, 0.7, 0.04, 0.7, METAL, { hang: 1.2 }],
    ['reloj', 'Reloj de pared', 'sencillo', 28, 0.34, 0.05, 0.34, BRIGHT, { hang: 1.7 }],
    ['neon', 'Neón', 'industrial', 260, 0.9, 0.06, 0.4, [0xff4f8a, 0x45d0ff, 0xffb33f, 0x6dff9a], { hang: 1.6, light: 0.5 }],
    ['balda', 'Balda con libros', 'nordico', 48, 0.9, 0.22, 0.34, WOOD, { hang: 1.45 }],
    ['guitarra', 'Guitarra colgada', 'clasico', 220, 0.4, 0.12, 1.02, [0xa8662f, 0x1c1a19, 0x8c2f2a], { hang: 1 }],
  ]),
  ...rows('textil', 'rug', [
    ['alfombra', 'Alfombra pequeña', 'sencillo', 45, 1.4, 0.9, 0.02, FABRIC],
    ['alfombra-salon', 'Alfombra de salón', 'nordico', 240, 2.4, 1.7, 0.02, FABRIC],
    ['alfombra-persa', 'Alfombra persa', 'clasico', 1400, 3, 2, 0.02, [0x7a2f38, 0x31485c, 0x47573f]],
    ['alfombra-redonda', 'Alfombra redonda', 'moderno', 310, 2, 2, 0.02, FABRIC],
    ['felpudo', 'Felpudo', 'sencillo', 12, 0.7, 0.42, 0.02, [0x9a7a50, 0x4a4f54]],
  ]),
  ...rows('plantas', 'floor', [
    ['planta', 'Planta de hojas largas', 'sencillo', 35, 0.7, 0.7, 0.95, BRIGHT],
    ['ficus', 'Ficus', 'nordico', 90, 0.66, 0.66, 1.75, BRIGHT],
    ['olivo', 'Olivo en maceta', 'clasico', 240, 0.8, 0.8, 1.9, [0xb0643f, 0xe9e4d8, 0x2b2d30]],
    ['jardinera', 'Jardinera larga', 'moderno', 170, 1.3, 0.4, 0.85, [0xe9e4d8, 0x2b2d30, 0xb0643f]],
  ]),
  ...rows('plantas', 'top', [['cactus', 'Cactus', 'sencillo', 12, 0.16, 0.16, 0.26, BRIGHT], ['flores', 'Jarrón con flores', 'clasico', 38, 0.22, 0.22, 0.46, BRIGHT]]),
  ...rows('objetos', 'floor', [
    ['escultura', 'Escultura de bronce', 'clasico', 2200, 0.5, 0.5, 1.7, [0x7a5a34, 0x3f5a4c]],
    ['escultura-aro', 'Escultura de aros', 'moderno', 1750, 0.6, 0.6, 1.6, [0xb08d3c, 0x2b2d30, 0x8c3f3a]],
    ['caja-fuerte', 'Caja fuerte antigua', 'industrial', 900, 0.62, 0.58, 0.95, [0x2f4a3c, 0x2b2d30, 0x6b2f38], { top: 0.95 }],
    ['cesta', 'Cesta con mantas', 'nordico', 55, 0.46, 0.46, 0.5, FABRIC],
  ]),
  ...rows('objetos', 'top', [
    ['libros', 'Montón de libros', 'sencillo', 15, 0.24, 0.18, 0.16, BRIGHT],
    ['busto', 'Busto', 'clasico', 260, 0.22, 0.2, 0.38, [0xefece6, 0x7a5a34]],
    ['marco', 'Foto enmarcada', 'sencillo', 14, 0.2, 0.08, 0.24, FRAME],
    ['trofeo', 'Trofeo', 'clasico', 70, 0.18, 0.18, 0.34, [0xb08d3c, 0xb9bdbf]],
    ['radio', 'Radio antigua', 'clasico', 85, 0.36, 0.18, 0.24, WOOD],
    ['frutero', 'Frutero', 'nordico', 32, 0.3, 0.3, 0.16, BRIGHT],
    ['vela', 'Velas', 'nordico', 18, 0.22, 0.16, 0.2, BRIGHT],
    ['ciguena', 'Cigüeña de barro', 'clasico', 45, 0.2, 0.14, 0.36, [0xefece6, 0xb0643f]],
  ]),
  // Lo que viene con la casa: ni se vende ni se mueve.
  ...rows('fijo', 'floor', [
    ['cocina-2', 'Cocina', 'sencillo', 0, 2, 0.62, 0.9, [0xe6e1d3, 0x8fa08a, 0x55708a, 0x2b2d30, 0x9a6a3f]],
    ['cocina-3', 'Cocina', 'sencillo', 0, 3, 0.62, 0.9, [0xe6e1d3, 0x8fa08a, 0x55708a, 0x2b2d30, 0x9a6a3f]],
    ['nevera', 'Nevera', 'sencillo', 0, 0.66, 0.66, 1.9, [0xeceae4, 0xb9bdbf, 0x2b2d30]],
    ['isla', 'Isla de cocina', 'moderno', 0, 2.2, 0.9, 0.92, [0x2b2d30, 0xe6e1d3, 0x9a6a3f], { top: 0.92 }],
    ['retrete', 'Retrete', 'sencillo', 0, 0.4, 0.66, 0.82, [0xf5f3ec]],
    ['lavabo', 'Lavabo', 'sencillo', 0, 0.6, 0.46, 0.9, [0xa8794a, 0x8a8f94, 0x2b2d30]],
    ['lavabo-doble', 'Lavabo de dos senos', 'moderno', 0, 1.4, 0.5, 0.9, [0xa8794a, 0x2b2d30, 0xe8e4da]],
    ['banera', 'Bañera', 'sencillo', 0, 1.6, 0.72, 0.58, [0x6fa7b5, 0xd86f5a]],
    ['banera-exenta', 'Bañera exenta', 'moderno', 0, 1.7, 0.8, 0.6, [0xf3f1ea, 0x2b2d30]],
    ['ducha', 'Ducha', 'moderno', 0, 1.2, 0.9, 2.1, [0xb9bdbf, 0x2b2d30]],
  ]),
];

const byId = new Map(PIECES.map((p) => [p.id, p]));
export const pieceOf = (id: string): Piece | undefined => byId.get(id);
/** Lo que pagan por un mueble usado. */
export const USED = 0.4;

export interface Finish {
  id: string;
  name: string;
  /** Euros por metro cuadrado de suelo de la habitación. */
  price: number;
  color: number;
}
export const PAINTS: readonly Finish[] = [
  { id: 'cal', name: 'Blanco cal', price: 4, color: 0xf1ede4 }, { id: 'crema', name: 'Crema', price: 4, color: 0xe8dcc2 }, { id: 'arena', name: 'Arena', price: 5, color: 0xcdb692 },
  { id: 'salvia', name: 'Verde salvia', price: 6, color: 0x9aa88c }, { id: 'botella', name: 'Verde botella', price: 8, color: 0x2f4a3f }, { id: 'niebla', name: 'Azul niebla', price: 6, color: 0x9fb2bd },
  { id: 'noche', name: 'Azul noche', price: 8, color: 0x2c3a4f }, { id: 'terracota', name: 'Terracota', price: 7, color: 0xb0694a }, { id: 'rosa', name: 'Rosa empolvado', price: 6, color: 0xd3aaa0 },
  { id: 'mostaza', name: 'Mostaza', price: 7, color: 0xc29a45 }, { id: 'perla', name: 'Gris perla', price: 5, color: 0xbfbdb8 }, { id: 'carbon', name: 'Carbón', price: 8, color: 0x35363a },
];
export interface FloorFinish extends Finish {
  kind: 'wood' | 'clay' | 'tile' | 'stone' | 'polished' | 'carpet';
  /** Color con el que se tiñe la textura, que ya trae el suyo. */
  tone?: number;
}
export const FLOORS: readonly FloorFinish[] = [
  { id: 'terrazo', name: 'Terrazo', price: 12, color: 0xcfc6b6, kind: 'stone' }, { id: 'barro', name: 'Baldosa de barro', price: 14, color: 0xb5754f, kind: 'clay', tone: 0xf2e4da }, { id: 'baldosa', name: 'Baldosa clara', price: 16, color: 0xdcd6c8, kind: 'tile' },
  { id: 'roble', name: 'Tarima de roble', price: 26, color: 0xe0bd8e, kind: 'wood', tone: 0xe4dccf }, { id: 'nogal', name: 'Tarima de nogal', price: 34, color: 0x8a5f42, kind: 'wood', tone: 0x94806f }, { id: 'gris', name: 'Tarima gris', price: 24, color: 0xa9a59e, kind: 'wood', tone: 0x9aa4ba },
  { id: 'cemento', name: 'Cemento pulido', price: 30, color: 0x9c9a95, kind: 'stone' }, { id: 'marmol', name: 'Mármol claro', price: 70, color: 0xf2efe9, kind: 'polished' }, { id: 'pizarra', name: 'Pizarra', price: 48, color: 0x4a4e54, kind: 'tile' },
  { id: 'moqueta', name: 'Moqueta', price: 18, color: 0x8f8a80, kind: 'carpet' },
];
export interface Mood {
  id: string;
  name: string;
  price: number;
  color: number;
  /** Cuánta luz da respecto a la de siempre. */
  power: number;
}
/** Ambiente de luz de toda la casa. */
export const MOODS: readonly Mood[] = [
  { id: 'calida', name: 'Cálida', price: 0, color: 0xffc98a, power: 1 }, { id: 'neutra', name: 'Neutra', price: 40, color: 0xfff0dc, power: 1.1 }, { id: 'fria', name: 'Fría', price: 40, color: 0xd6e6ff, power: 1.1 },
  { id: 'tenue', name: 'Tenue', price: 60, color: 0xffa860, power: 0.55 }, { id: 'violeta', name: 'Violeta', price: 180, color: 0xb58aff, power: 0.8 }, { id: 'ambar', name: 'Ámbar', price: 120, color: 0xff8a3c, power: 0.75 },
];
export const paintOf = (id: string): Finish => PAINTS.find((p) => p.id === id) ?? PAINTS[0]!;
export const floorOf = (id: string): FloorFinish => FLOORS.find((p) => p.id === id) ?? FLOORS[0]!;
export const moodOf = (id: string): Mood => MOODS.find((p) => p.id === id) ?? MOODS[0]!;
