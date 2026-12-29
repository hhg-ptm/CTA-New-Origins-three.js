import type { Outfit } from '../render/outfit';
import type { Face } from '../render/physique';

/** Dibujo con el que se enseña un artículo en el mostrador. */
export type IconName =
  | 'shirt' | 'tee' | 'jacket' | 'vest' | 'trousers' | 'shorts' | 'skirt' | 'shoes' | 'hat' | 'beanie' | 'cap' | 'glasses' | 'backpack' | 'satchel' | 'scarf' | 'headphones' | 'gloves'
  | 'hair' | 'cropped' | 'curly' | 'bald' | 'long' | 'bob' | 'bun' | 'ponytail' | 'dye' | 'beard' | 'moustache' | 'goatee' | 'razor'
  | 'paint' | 'moto' | 'finish' | 'rim' | 'vinyl' | 'window' | 'glow' | 'spoiler' | 'engine' | 'brakes' | 'tyre' | 'armour' | 'wrench' | 'exhaust' | 'smoke';

/** Parte del cuerpo que ocupa una prenda: ponerse una quita la que hubiera. */
export type Slot = 'top' | 'bottom' | 'shoes' | 'head' | 'eyes' | 'back' | 'neck' | 'hands';

export interface Garment {
  id: string;
  name: string;
  slot: Slot;
  price: number;
  text: string;
  icon: IconName;
  color: number;
  wear: Partial<Outfit>;
}

/** Lo que se quita del vestuario al vaciar cada parte. */
const COVERS: Record<Slot, readonly (keyof Outfit)[]> = {
  top: ['shirt', 'pattern', 'jacket', 'vest', 'shortSleeves', 'reflective'],
  bottom: ['shorts', 'skirt'],
  shoes: ['boots'],
  head: ['hat', 'beanie', 'cap', 'headphones'],
  eyes: ['glasses'],
  back: ['backpack', 'satchel'],
  neck: ['scarf'],
  hands: ['gloves'],
};
/** Partes que pueden ir sin nada. */
export const OPTIONAL_SLOTS: readonly Slot[] = ['head', 'eyes', 'back', 'neck', 'hands'];

export const GARMENTS: readonly Garment[] = [
  { id: 'camisa-lino', name: 'Camisa de lino', slot: 'top', price: 0, text: 'La que traías puesta. Va con todo.', icon: 'shirt', color: 0xb3a284, wear: { shirt: 0xb3a284 } },
  { id: 'camiseta-blanca', name: 'Camiseta blanca', slot: 'top', price: 12, text: 'Algodón gordo y manga corta.', icon: 'tee', color: 0xe8e6de, wear: { shirt: 0xe8e6de, shortSleeves: true } },
  { id: 'camiseta-negra', name: 'Camiseta negra', slot: 'top', price: 12, text: 'No se le notan las manchas.', icon: 'tee', color: 0x26262a, wear: { shirt: 0x26262a, shortSleeves: true } },
  { id: 'marinera', name: 'Camiseta de rayas', slot: 'top', price: 19, text: 'Rayas de barco a trescientos kilómetros del mar.', icon: 'tee', color: 0x34506e, wear: { shirt: 0xe8e4d8, shortSleeves: true, pattern: { kind: 'stripes', b: 0x2f4664, c: 0x2f4664 } } },
  { id: 'cuadros', name: 'Camisa de cuadros', slot: 'top', price: 34, text: 'Franela roja, para las noches de enero.', icon: 'shirt', color: 0x9a3a30, wear: { shirt: 0x9a3a30, pattern: { kind: 'plaid', b: 0x2f2b30, c: 0xd8c7a0 } } },
  { id: 'lunares', name: 'Camisa de lunares', slot: 'top', price: 38, text: 'Para la feria. O para cualquier martes.', icon: 'shirt', color: 0x2f4a72, wear: { shirt: 0x2f4a72, pattern: { kind: 'dots', b: 0xf0e8d8, c: 0xf0e8d8 } } },
  { id: 'camuflaje', name: 'Camisa de camuflaje', slot: 'top', price: 45, text: 'En la dehesa funciona; en la plaza, no.', icon: 'shirt', color: 0x5d6540, wear: { shirt: 0x767a50, pattern: { kind: 'camo', b: 0x3d4a2e, c: 0x2c2a22 } } },
  { id: 'chaleco', name: 'Camisa y chaleco', slot: 'top', price: 59, text: 'Camisa blanca con chaleco gris.', icon: 'vest', color: 0x4a4d55, wear: { shirt: 0xe4e2da, vest: 0x4a4d55 } },
  { id: 'cazadora-cuero', name: 'Cazadora de cuero', slot: 'top', price: 160, text: 'Negra y algo gastada en los codos.', icon: 'jacket', color: 0x232024, wear: { jacket: 0x232024 } },
  { id: 'cazadora-vaquera', name: 'Cazadora vaquera', slot: 'top', price: 85, text: 'Tela dura que ablanda con los años.', icon: 'jacket', color: 0x44617f, wear: { jacket: 0x44617f } },
  { id: 'chaqueta-roja', name: 'Chaqueta roja', slot: 'top', price: 95, text: 'Se te ve llegar desde la otra punta.', icon: 'jacket', color: 0xa3302a, wear: { jacket: 0xa3302a } },
  { id: 'chaqueta-crema', name: 'Americana crema', slot: 'top', price: 240, text: 'Corte entallado, para cerrar tratos.', icon: 'jacket', color: 0xd8ccb0, wear: { jacket: 0xd8ccb0 } },

  { id: 'pantalon-gris', name: 'Pantalón gris', slot: 'bottom', price: 0, text: 'El tuyo de siempre.', icon: 'trousers', color: 0x4b5160, wear: { pants: 0x4b5160 } },
  { id: 'vaqueros', name: 'Vaqueros', slot: 'bottom', price: 39, text: 'Azul medio, corte recto.', icon: 'trousers', color: 0x3f5f8c, wear: { pants: 0x3f5f8c } },
  { id: 'vaqueros-negros', name: 'Vaqueros negros', slot: 'bottom', price: 42, text: 'Combinan con la cazadora de cuero.', icon: 'trousers', color: 0x232428, wear: { pants: 0x232428 } },
  { id: 'chinos', name: 'Chinos beis', slot: 'bottom', price: 45, text: 'Ligeros, para el verano.', icon: 'trousers', color: 0xb09a72, wear: { pants: 0xb09a72 } },
  { id: 'pana', name: 'Pantalón de pana', slot: 'bottom', price: 36, text: 'Marrón, como los del abuelo.', icon: 'trousers', color: 0x6e4a30, wear: { pants: 0x6e4a30 } },
  { id: 'bermudas', name: 'Bermudas', slot: 'bottom', price: 25, text: 'Por la rodilla y con bolsillos.', icon: 'shorts', color: 0x7c805a, wear: { pants: 0x7c805a, shorts: true } },
  { id: 'corto-deporte', name: 'Pantalón corto de deporte', slot: 'bottom', price: 18, text: 'Para la pachanga de la plaza.', icon: 'shorts', color: 0x24272e, wear: { pants: 0x24272e, shorts: true } },
  { id: 'falda', name: 'Falda larga con medias', slot: 'bottom', price: 35, text: 'Granate, con vuelo.', icon: 'skirt', color: 0x8c3f45, wear: { pants: 0x2a2628, skirt: 0x8c3f45 } },

  { id: 'botas', name: 'Botas de cuero', slot: 'shoes', price: 0, text: 'Las que llevas, ya domadas.', icon: 'shoes', color: 0x7a5236, wear: { boots: 0xffffff } },
  { id: 'botas-negras', name: 'Botas negras', slot: 'shoes', price: 75, text: 'Suela gruesa y cordones.', icon: 'shoes', color: 0x232226, wear: { boots: 0x55555e } },
  { id: 'botas-rojas', name: 'Botas rojas', slot: 'shoes', price: 90, text: 'Una edición que nadie pidió.', icon: 'shoes', color: 0xa3302a, wear: { boots: 0xff6a58 } },

  { id: 'gorra', name: 'Gorra azul', slot: 'head', price: 15, text: 'Quita el sol y disimula.', icon: 'cap', color: 0x2c3f66, wear: { cap: 0x2c3f66 } },
  { id: 'gorra-roja', name: 'Gorra roja', slot: 'head', price: 15, text: 'La misma, más chillona.', icon: 'cap', color: 0xa3302a, wear: { cap: 0xa3302a } },
  { id: 'gorro', name: 'Gorro de lana', slot: 'head', price: 12, text: 'Gris y calentito.', icon: 'beanie', color: 0x55565c, wear: { beanie: 0x55565c } },
  { id: 'sombrero', name: 'Sombrero de ala', slot: 'head', price: 48, text: 'De fieltro, color tabaco.', icon: 'hat', color: 0x8a5a34, wear: { hat: 0x8a5a34 } },
  { id: 'cascos', name: 'Auriculares', slot: 'head', price: 65, text: 'Grandes, de los que aíslan.', icon: 'headphones', color: 0x2a2a2e, wear: { headphones: 0x2a2a2e } },
  { id: 'gafas-sol', name: 'Gafas de sol', slot: 'eyes', price: 29, text: 'Cristal negro.', icon: 'glasses', color: 0x16161a, wear: { glasses: 'sun' } },
  { id: 'gafas', name: 'Gafas de ver', slot: 'eyes', price: 40, text: 'Sin graduar, por aparentar.', icon: 'glasses', color: 0x6a4a34, wear: { glasses: 'clear' } },
  { id: 'mochila', name: 'Mochila', slot: 'back', price: 38, text: 'Verde oliva, con cremalleras.', icon: 'backpack', color: 0x4a5a3a, wear: { backpack: 0x4a5a3a } },
  { id: 'bandolera', name: 'Bandolera', slot: 'back', price: 32, text: 'De cuero marrón.', icon: 'satchel', color: 0x4a3020, wear: { satchel: 0x4a3020 } },
  { id: 'bufanda', name: 'Bufanda', slot: 'neck', price: 16, text: 'Roja y larga. La hizo alguien a mano.', icon: 'scarf', color: 0x9a3b30, wear: { scarf: 0x9a3b30 } },
  { id: 'guantes', name: 'Guantes', slot: 'hands', price: 14, text: 'Finos y oscuros.', icon: 'gloves', color: 0x4b4541, wear: { gloves: true } },
];

/** Lo que se lleva puesto y ya es del jugador al empezar. */
export const STARTING_GARMENTS: readonly string[] = GARMENTS.filter((g) => g.price === 0).map((g) => g.id);

export interface HairCut {
  id: string;
  name: string;
  price: number;
  text: string;
  icon: IconName;
  color: number;
  part: 'style' | 'dye' | 'beard';
  wear: Partial<Outfit>;
}

const NEUTRAL = 0x5a3d2a;
export const HAIRCUTS: readonly HairCut[] = [
  { id: 'corto', name: 'Corto clásico', price: 12, text: 'Tijera y raya, sin misterio.', icon: 'hair', color: NEUTRAL, part: 'style', wear: { hairStyle: 'short' } },
  { id: 'rapado', name: 'Al uno', price: 9, text: 'Máquina y a la calle.', icon: 'cropped', color: NEUTRAL, part: 'style', wear: { hairStyle: 'cropped' } },
  { id: 'tupe', name: 'Tupé', price: 18, text: 'Los lados al dos y lo de arriba, al cielo.', icon: 'hair', color: NEUTRAL, part: 'style', wear: { hairStyle: 'quiff' } },
  { id: 'rizado', name: 'Rizado', price: 28, text: 'Permanente con volumen.', icon: 'curly', color: NEUTRAL, part: 'style', wear: { hairStyle: 'curly' } },
  { id: 'calvo', name: 'Afeitado', price: 10, text: 'Cero champú de por vida.', icon: 'bald', color: 0xd9ab86, part: 'style', wear: { hairStyle: 'bald' } },
  { id: 'melena', name: 'Melena', price: 45, text: 'Extensiones hasta los hombros.', icon: 'long', color: NEUTRAL, part: 'style', wear: { hairStyle: 'long' } },
  { id: 'media', name: 'Media melena', price: 35, text: 'Recta, a la altura de la barbilla.', icon: 'bob', color: NEUTRAL, part: 'style', wear: { hairStyle: 'bob' } },
  { id: 'mono', name: 'Moño', price: 30, text: 'Recogido arriba.', icon: 'bun', color: NEUTRAL, part: 'style', wear: { hairStyle: 'bun' } },
  { id: 'coleta', name: 'Coleta', price: 30, text: 'Atrás y bien tirante.', icon: 'ponytail', color: NEUTRAL, part: 'style', wear: { hairStyle: 'ponytail' } },

  ...([
    ['castano', 'Castaño', 0x5a3d2a, 18], ['negro', 'Negro', 0x1d1713, 18], ['rubio', 'Rubio', 0xb98a48, 32], ['platino', 'Platino', 0xe0d2a8, 48], ['pelirrojo', 'Pelirrojo', 0x8a3a20, 32],
    ['canoso', 'Canoso', 0xa8a39b, 25], ['azul', 'Azul', 0x2f5a9a, 55], ['verde', 'Verde', 0x3a7a4a, 55], ['rosa', 'Rosa', 0xc0507a, 55],
  ] as const).map(([id, name, color, price]): HairCut => ({ id: `tinte-${id}`, name, price, text: 'Tinte para pelo, barba y cejas.', icon: 'dye', color, part: 'dye', wear: { hair: color } })),

  { id: 'barba', name: 'Barba completa', price: 12, text: 'Recortada y perfilada.', icon: 'beard', color: NEUTRAL, part: 'beard', wear: { beard: true, beardStyle: 'full' } },
  { id: 'bigote', name: 'Bigote', price: 10, text: 'Con personalidad.', icon: 'moustache', color: NEUTRAL, part: 'beard', wear: { beard: true, beardStyle: 'moustache' } },
  { id: 'perilla', name: 'Perilla', price: 10, text: 'Bigote y barbilla.', icon: 'goatee', color: NEUTRAL, part: 'beard', wear: { beard: true, beardStyle: 'goatee' } },
  { id: 'apurado', name: 'Afeitado apurado', price: 8, text: 'Navaja y toalla caliente.', icon: 'razor', color: 0xc4c8ca, part: 'beard', wear: { beard: false } },
];

/** Rasgos del jugador: los de la figura base, para poder cambiarle el peinado. */
export const PLAYER_FACE: Face = {
  width: 0, jaw: 0, length: 0, nose: 0, droop: 0, cheeks: 0, chin: 0, eyes: 0x3a2415, brows: 0x4a3222, browWidth: 1.2, lips: undefined, stubble: 0.7, wrinkles: 0, freckles: 0,
};

/** El mismo vestuario con otra prenda puesta; con `null` se vacía esa parte. */
export function dressedIn(outfit: Outfit, slot: Slot, garment: Garment | null): Outfit {
  const next: Outfit = { ...outfit };
  for (const key of COVERS[slot]) delete next[key];
  return Object.assign(next, garment?.wear);
}

export function groomed(outfit: Outfit, cut: HairCut): Outfit {
  const next: Outfit = { ...outfit };
  if (cut.part === 'beard') {
    delete next.beard;
    delete next.beardStyle;
  }
  Object.assign(next, cut.wear);
  if (next.face) next.face = { ...next.face, brows: next.hair };
  return next;
}

/** ¿Lleva puesto todo lo que cambia esto? */
export function wears(outfit: Outfit, wear: Partial<Outfit>): boolean {
  return Object.entries(wear).every(([key, value]) => JSON.stringify(outfit[key as keyof Outfit]) === JSON.stringify(value));
}

/** Cómo describiría un testigo lo que lleva alguien: la prenda de arriba y, si se le ve, lo de la cabeza. */
export function describeOutfit(outfit: Outfit): string {
  const wears = (g: Garment): boolean => Object.entries(g.wear).every(([key, value]) => typeof value === 'object' || outfit[key as keyof Outfit] === value);
  const named = (slot: Garment['slot']): string | undefined => GARMENTS.filter((g) => g.slot === slot && wears(g)).sort((a, b) => Object.keys(b.wear).length - Object.keys(a.wear).length)[0]?.name.toLowerCase();
  return [named('top') ?? 'ropa normal', named('head')].filter(Boolean).join(' y ');
}

/** Lo que cambia a alguien a ojos de un testigo: ropa y complementos, no la cara. */
export function outfitKey(outfit: Outfit): string {
  const { shirt, jacket, vest, pants, skirt, cap, hat, beanie, glasses, pattern } = outfit;
  // Un complemento suelto no basta: cuenta lo de arriba, y con ello lo demás.
  return JSON.stringify([shirt, jacket, vest, pattern?.kind, Boolean(cap ?? hat ?? beanie) && glasses === 'sun', skirt ?? pants]);
}
