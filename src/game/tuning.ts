import { CAR_MODELS, type CarKind } from './carModels';
import type { IconName } from './style';

export type FinishName = 'serie' | 'brillo' | 'metalizado' | 'mate' | 'satinado' | 'perla' | 'cromo';
export type ExhaustName = 'doble' | 'cañon' | 'cuadrado' | 'carbono' | 'titanio' | 'lateral';
export type VinylName = 'rayas' | 'rayas-negras' | 'rally' | 'llamas' | 'damero' | 'camuflaje' | 'torres';

/** Cómo está preparado un coche. Todo a cero es como sale de fábrica. */
export interface Tuning {
  paint: number;
  finish: FinishName;
  /** Color que asoma al mirar la chapa de refilón. */
  pearl: number | null;
  /** Color de las llantas; `null`, las de serie. */
  rim: number | null;
  /** Color de las pinzas de freno; `null`, las de serie. */
  caliper: number | null;
  exhaust: ExhaustName | null;
  /** Petardea y echa llama al levantar el pie. */
  pops: boolean;
  /** Tinte del humo de los neumáticos; `null`, goma quemada. */
  smoke: number | null;
  vinyl: VinylName | null;
  /** Lunas: 0 claras … 3 negras. */
  tint: number;
  /** Luz bajo el coche. */
  glow: number | null;
  spoiler: number;
  engine: number;
  brakes: number;
  tyres: number;
  armour: number;
}

export const stock = (paint: number): Tuning => ({ paint, finish: 'serie', pearl: null, rim: null, caliper: null, exhaust: null, pops: false, smoke: null, vinyl: null, tint: 0, glow: null, spoiler: 0, engine: 0, brakes: 0, tyres: 0, armour: 0 });

/** Aspereza y metalizado de cada acabado (−1 deja los del modelo) y cuánto chispea. */
export const FINISHES: Record<FinishName, { rough: number; metal: number; flake: number }> = {
  serie: { rough: -1, metal: -1, flake: 0 }, brillo: { rough: 0.1, metal: 0.05, flake: 0 }, metalizado: { rough: 0.24, metal: 0.62, flake: 1 }, mate: { rough: 0.92, metal: 0, flake: 0 },
  satinado: { rough: 0.5, metal: 0.72, flake: 0.25 }, perla: { rough: 0.16, metal: 0.45, flake: 0.6 }, cromo: { rough: 0.05, metal: 1, flake: 0 },
};

/** Lo que cambia al conducir, por nivel. */
export const ENGINE = [{ top: 1, pull: 1 }, { top: 1.12, pull: 1.25 }, { top: 1.26, pull: 1.55 }, { top: 1.45, pull: 1.95 }] as const;
export const BRAKES = [1, 1.3, 1.65] as const;
export const GRIPS = [1, 1.18, 1.18] as const;
export const ARMOUR = [1, 1.6, 2.4, 3.6] as const;

export interface Upgrade {
  id: string;
  name: string;
  price: number;
  text: string;
  icon: IconName;
  color: number;
  /** Segundo color, en las perladas. */
  second?: number;
  set: Partial<Tuning>;
}

/** Una pintura es color y acabado a la vez: cada tarro sale de su sección. */
const coat = (finish: FinishName, price: number, text: string) => (name: string, color: number, pearl: number | null = null): Upgrade => ({
  id: `pintura-${finish}-${color.toString(16)}${pearl === null ? '' : `-${pearl.toString(16)}`}`, name, price, text, icon: 'paint', color, ...(pearl === null ? {} : { second: pearl }), set: { paint: color, finish, pearl },
});
const glossy = coat('brillo', 380, 'Dos manos de color y tres de barniz pulido.');
const metallic = coat('metalizado', 520, 'Con partículas de aluminio que chispean al sol.');
const matte = coat('mate', 680, 'Sin barniz: no refleja nada. Ojo con las cigüeñas.');
const frozen = coat('satinado', 860, 'Metal por debajo y barniz mate por encima. Brilla sin reflejar.');
const pearly = coat('perla', 1250, 'Cambia de color según desde dónde se mire.');
const rim = (name: string, color: number | null, price: number): Upgrade => ({ id: `llanta-${name}`, name, price, text: 'El juego completo.', icon: 'rim', color: color ?? 0xb4b8ba, set: { rim: color } });
const caliper = (name: string, color: number | null, price: number): Upgrade => ({ id: `pinza-${name}`, name, price, text: 'Lacadas al horno. Se ven entre los radios.', icon: 'brakes', color: color ?? 0x8a1a16, set: { caliper: color } });
const glow = (name: string, color: number | null, price: number): Upgrade => ({ id: `neon-${name}`, name, price, text: 'Luce de noche sobre el adoquín.', icon: 'glow', color: color ?? 0x55585c, set: { glow: color } });
const smoke = (name: string, color: number | null, price: number): Upgrade => ({ id: `humo-${name}`, name, price, text: price === 0 ? 'Goma quemada, del color de siempre.' : 'Neumáticos con tinte. Acelera con el freno echado y verás.', icon: 'smoke', color: color ?? 0xb8b8b4, set: { smoke: color } });
const pipes = (id: ExhaustName | null, name: string, price: number, text: string, color: number): Upgrade => ({ id: `escape-${id ?? 'serie'}`, name, price, text, icon: 'exhaust', color, set: { exhaust: id } });

/** Secciones del taller, en el orden en que se enseñan. */
export const UPGRADES: readonly { title: string; items: readonly Upgrade[] }[] = [
  {
    title: 'Pintura brillante',
    items: [
      glossy('Azul petróleo', 0x2f5668), glossy('Rojo carrera', 0xb01c18), glossy('Granate Extremadura', 0x4f1015), glossy('Naranja butano', 0xd05a18), glossy('Amarillo albero', 0xd9a520), glossy('Verde encina', 0x2f5a38),
      glossy('Azul eléctrico', 0x1f4fb0), glossy('Morado nazareno', 0x55307a), glossy('Rosa chicle', 0xd0608a), glossy('Blanco cal', 0xe6e6e0), glossy('Gris plomo', 0x565b60), glossy('Negro', 0x0c0d0f), glossy('Marrón cuero', 0x5a3a26),
      { id: 'acabado-serie', name: 'Acabado de fábrica', price: 0, text: 'El color que lleve, con el barniz con el que salió.', icon: 'finish', color: 0x8a8f94, set: { finish: 'serie', pearl: null } },
    ],
  },
  {
    title: 'Pintura metalizada',
    items: [
      metallic('Plata', 0xa9aeb2), metallic('Grafito', 0x3b4046), metallic('Negro azabache', 0x101216), metallic('Azul medianoche', 0x142a52), metallic('Azul Tajo', 0x2a6f96), metallic('Verde británico', 0x123c28), metallic('Verde lima', 0x7fa81e),
      metallic('Rojo cereza', 0x7c0f18), metallic('Naranja fuego', 0xc24a0c), metallic('Bronce', 0x7a5230), metallic('Champán', 0xb7a581), metallic('Violeta', 0x4a2378), metallic('Blanco escarcha', 0xd6dadb),
    ],
  },
  {
    title: 'Pintura mate',
    items: [
      matte('Negro mate', 0x17181a), matte('Gris cemento', 0x7b7d7c), matte('Gris guerra', 0x4a4f52), matte('Verde militar', 0x4a5234), matte('Arena', 0xa8946a), matte('Azul marino mate', 0x22314a), matte('Rojo óxido', 0x7a2f1f),
      matte('Naranja mate', 0xb9531a), matte('Amarillo mate', 0xc79a26), matte('Blanco tiza', 0xcfcdc4), matte('Morado mate', 0x412a5a),
    ],
  },
  {
    title: 'Pintura satinada',
    items: [
      frozen('Titanio helado', 0x8b9094), frozen('Negro helado', 0x1c1e22), frozen('Azul helado', 0x2b4d80), frozen('Rojo helado', 0x86181c), frozen('Verde helado', 0x3a5a46), frozen('Bronce helado', 0x6d5236), frozen('Blanco helado', 0xc4c8ca),
    ],
  },
  {
    title: 'Pintura especial',
    items: [
      pearly('Perla: noche y violeta', 0x141a3a, 0x7a2a9a), pearly('Perla: verde y oro', 0x14503a, 0xc79a30), pearly('Perla: rojo y naranja', 0x7a0c14, 0xe07a1c), pearly('Perla: azul y turquesa', 0x16357a, 0x2ac0b0), pearly('Perla: blanco y rosa', 0xdedad6, 0xe08ab0),
      pearly('Perla: camaleón', 0x3a1466, 0x1fae6a), pearly('Perla: negro y rojo', 0x0e0e12, 0xa01a20),
      { id: 'cromo-plata', name: 'Cromado', price: 2900, text: 'Un espejo con ruedas.', icon: 'finish', color: 0xe8eef2, set: { paint: 0xe8eef2, finish: 'cromo', pearl: null } },
      { id: 'cromo-oro', name: 'Oro', price: 4200, text: 'No es macizo, pero nadie va a preguntar.', icon: 'finish', color: 0xe0ac3c, set: { paint: 0xe0ac3c, finish: 'cromo', pearl: null } },
      { id: 'cromo-cobre', name: 'Cobre pulido', price: 3600, text: 'Recién salido del cazo.', icon: 'finish', color: 0xc46a3c, set: { paint: 0xc46a3c, finish: 'cromo', pearl: null } },
      { id: 'cromo-negro', name: 'Cromo negro', price: 3900, text: 'Un espejo de noche.', icon: 'finish', color: 0x35383e, set: { paint: 0x35383e, finish: 'cromo', pearl: null } },
    ],
  },
  {
    title: 'Vinilos',
    items: [
      { id: 'vinilo-no', name: 'Sin vinilo', price: 0, text: 'Pintura limpia.', icon: 'vinyl', color: 0x55585c, set: { vinyl: null } },
      { id: 'vinilo-rayas', name: 'Rayas blancas', price: 260, text: 'Dos bandas del capó a la trasera.', icon: 'vinyl', color: 0xf0eee6, set: { vinyl: 'rayas' } },
      { id: 'vinilo-rayas-negras', name: 'Rayas negras', price: 260, text: 'Las mismas, en negro.', icon: 'vinyl', color: 0x1a1b1e, set: { vinyl: 'rayas-negras' } },
      { id: 'vinilo-rally', name: 'Rally', price: 420, text: 'Dorsal 27 y franjas de colores.', icon: 'vinyl', color: 0xd8a53a, set: { vinyl: 'rally' } },
      { id: 'vinilo-llamas', name: 'Llamas', price: 480, text: 'Salen de las ruedas delanteras.', icon: 'vinyl', color: 0xe8661c, set: { vinyl: 'llamas' } },
      { id: 'vinilo-damero', name: 'Damero', price: 300, text: 'Cuadros blancos y negros en los costados.', icon: 'vinyl', color: 0xc8c8c4, set: { vinyl: 'damero' } },
      { id: 'vinilo-camuflaje', name: 'Camuflaje', price: 520, text: 'De arriba abajo.', icon: 'vinyl', color: 0x5d6540, set: { vinyl: 'camuflaje' } },
      { id: 'vinilo-torres', name: 'Torres y cigüeñas', price: 560, text: 'El perfil de la parte antigua, de noche.', icon: 'vinyl', color: 0x2b3350, set: { vinyl: 'torres' } },
    ],
  },
  {
    title: 'Llantas',
    items: [
      rim('Llantas de serie', null, 0), rim('Llantas plata pulida', 0xd0d4d6, 300), rim('Llantas negras', 0x18191b, 320), rim('Llantas antracita', 0x44484c, 320), rim('Llantas blancas', 0xf4f2ea, 340), rim('Llantas doradas', 0xd8a02c, 390),
      rim('Llantas bronce', 0x8a5a2e, 390), rim('Llantas cobre', 0xb8643a, 390), rim('Llantas rojas', 0xb02420, 360), rim('Llantas azules', 0x2458c0, 360), rim('Llantas verdes', 0x4aa02c, 360),
    ],
  },
  {
    title: 'Pinzas de freno',
    items: [
      caliper('Pinzas de serie', null, 0), caliper('Pinzas amarillas', 0xe8b414, 180), caliper('Pinzas rojas', 0xc01a16, 180), caliper('Pinzas azules', 0x1c56c8, 180), caliper('Pinzas verde ácido', 0x86d418, 220), caliper('Pinzas naranjas', 0xe0641a, 180), caliper('Pinzas doradas', 0xc8962c, 240), caliper('Pinzas negras', 0x101113, 150),
    ],
  },
  {
    title: 'Escape',
    items: [
      pipes(null, 'Escape de serie', 0, 'Discreto, como lo quiso el ingeniero.', 0x8a8f94),
      pipes('doble', 'Doble salida cromada', 420, 'Dos colas por lado, pulidas a mano.', 0xd0d4d6),
      pipes('cañon', 'Cañón', 560, 'Una sola boca por lado, del tamaño de un puchero.', 0xb4b8ba),
      pipes('cuadrado', 'Doble cuadrado', 620, 'Boca rectangular con el canto negro.', 0x2a2c30),
      pipes('carbono', 'Carbono', 980, 'Funda de carbono y aro de acero.', 0x1c1d20),
      pipes('titanio', 'Titanio quemado', 1450, 'El calor lo deja azul, violeta y oro.', 0x5a62c8),
      pipes('lateral', 'Salidas laterales', 1700, 'Dos tubos por debajo de las puertas. No te apoyes.', 0x9a9ea2),
      { id: 'petardeo-0', name: 'Sin petardeo', price: 0, text: 'Al levantar el pie no pasa nada.', icon: 'exhaust', color: 0x6a6f74, set: { pops: false } },
      { id: 'petardeo-1', name: 'Petardeo con llama', price: 1900, text: 'Levanta el pie y escupe fuego por el escape.', icon: 'exhaust', color: 0xe8661c, set: { pops: true } },
    ],
  },
  {
    title: 'Alerón',
    items: [
      { id: 'aleron-0', name: 'Sin alerón', price: 0, text: 'Trasera lisa.', icon: 'spoiler', color: 0x55585c, set: { spoiler: 0 } },
      { id: 'aleron-3', name: 'Cola de pato', price: 240, text: 'Un labio que levanta el borde, del color del coche.', icon: 'spoiler', color: 0x9aa0a4, set: { spoiler: 3 } },
      { id: 'aleron-1', name: 'Alerón corto', price: 310, text: 'Del color del coche.', icon: 'spoiler', color: 0x8a8f94, set: { spoiler: 1 } },
      { id: 'aleron-2', name: 'Alerón de carreras', price: 650, text: 'Ancho, negro y con soportes.', icon: 'spoiler', color: 0x1a1b1e, set: { spoiler: 2 } },
      { id: 'aleron-4', name: 'Alerón cuello de cisne', price: 1350, text: 'Colgado por arriba, como en los circuitos.', icon: 'spoiler', color: 0x26282c, set: { spoiler: 4 } },
    ],
  },
  {
    title: 'Lunas',
    items: [
      { id: 'lunas-0', name: 'Lunas claras', price: 0, text: 'Se ve todo por dentro.', icon: 'window', color: 0xb8ccd4, set: { tint: 0 } },
      { id: 'lunas-1', name: 'Lunas ahumadas', price: 140, text: 'Un poco de sombra.', icon: 'window', color: 0x7a8890, set: { tint: 1 } },
      { id: 'lunas-2', name: 'Lunas oscuras', price: 210, text: 'Apenas se te ve.', icon: 'window', color: 0x454d52, set: { tint: 2 } },
      { id: 'lunas-3', name: 'Lunas negras', price: 290, text: 'Nadie sabe quién conduce.', icon: 'window', color: 0x16181a, set: { tint: 3 } },
    ],
  },
  {
    title: 'Luces bajas',
    items: [glow('Sin luces bajas', null, 0), glow('Luz azul', 0x2f7bff, 450), glow('Luz blanca', 0xe8f0ff, 450), glow('Luz verde', 0x38ff6a, 450), glow('Luz morada', 0xb040ff, 450), glow('Luz rosa', 0xff4fa8, 450), glow('Luz ámbar', 0xffa020, 450), glow('Luz roja', 0xff3626, 450)],
  },
  {
    title: 'Humo de rueda',
    items: [
      smoke('Humo de serie', null, 0), smoke('Humo blanco', 0xf4f4f2, 250), smoke('Humo negro', 0x1a1a1c, 300), smoke('Humo rojo', 0xc81e18, 400), smoke('Humo naranja', 0xe86a14, 400), smoke('Humo amarillo', 0xe8c41c, 400), smoke('Humo verde', 0x2ea83c, 400),
      smoke('Humo azul', 0x2464d8, 400), smoke('Humo morado', 0x7c2cc0, 400), smoke('Humo rosa', 0xe85a9c, 400),
    ],
  },
  {
    title: 'Motor',
    items: [
      { id: 'motor-0', name: 'Motor de serie', price: 0, text: 'Sin tocar.', icon: 'engine', color: 0x6a6f74, set: { engine: 0 } },
      { id: 'motor-1', name: 'Reprogramado', price: 900, text: 'Centralita y admisión.', icon: 'engine', color: 0x3f7a4a, set: { engine: 1 } },
      { id: 'motor-2', name: 'Turbo', price: 2600, text: 'Empuja mucho antes.', icon: 'engine', color: 0xc08a2e, set: { engine: 2 } },
      { id: 'motor-3', name: 'Competición', price: 6800, text: 'No pasa ninguna inspección.', icon: 'engine', color: 0xb0302a, set: { engine: 3 } },
    ],
  },
  {
    title: 'Frenos',
    items: [
      { id: 'frenos-0', name: 'Frenos de serie', price: 0, text: 'Los de siempre.', icon: 'brakes', color: 0x6a6f74, set: { brakes: 0 } },
      { id: 'frenos-1', name: 'Discos ventilados', price: 480, text: 'Frena en menos metros.', icon: 'brakes', color: 0xc08a2e, set: { brakes: 1 } },
      { id: 'frenos-2', name: 'Frenos de competición', price: 1300, text: 'Discos grandes y pinzas de seis pistones.', icon: 'brakes', color: 0xb0302a, set: { brakes: 2 } },
    ],
  },
  {
    title: 'Neumáticos',
    items: [
      { id: 'ruedas-0', name: 'Neumáticos de serie', price: 0, text: 'Aguantan bien en seco.', icon: 'tyre', color: 0x6a6f74, set: { tyres: 0 } },
      { id: 'ruedas-1', name: 'Neumáticos blandos', price: 420, text: 'Más agarre en las curvas.', icon: 'tyre', color: 0xc08a2e, set: { tyres: 1 } },
      { id: 'ruedas-2', name: 'Neumáticos antibalas', price: 1700, text: 'Mismo agarre y no se pinchan.', icon: 'tyre', color: 0xb0302a, set: { tyres: 2 } },
    ],
  },
  {
    title: 'Blindaje',
    items: [
      { id: 'blindaje-0', name: 'Sin blindaje', price: 0, text: 'Chapa de fábrica.', icon: 'armour', color: 0x6a6f74, set: { armour: 0 } },
      { id: 'blindaje-1', name: 'Blindaje ligero', price: 1500, text: 'Refuerzos en las puertas.', icon: 'armour', color: 0x3f7a4a, set: { armour: 1 } },
      { id: 'blindaje-2', name: 'Blindaje medio', price: 3900, text: 'Puertas, techo y motor.', icon: 'armour', color: 0xc08a2e, set: { armour: 2 } },
      { id: 'blindaje-3', name: 'Blindaje completo', price: 8200, text: 'Aguanta casi cuatro veces más.', icon: 'armour', color: 0xb0302a, set: { armour: 3 } },
    ],
  },
];

/** ¿Lleva ya esto? */
export const fitted = (tuning: Tuning, set: Partial<Tuning>): boolean => Object.entries(set).every(([key, value]) => tuning[key as keyof Tuning] === value);

export interface CarOnSale {
  /** Recién llegado: sale el primero en la tienda del móvil. */
  fresh?: true;
  id: string;
  name: string;
  kind: CarKind;
  price: number;
  text: string;
  tuning: Tuning;
}

export const CARS_ON_SALE: readonly CarOnSale[] = [
  { id: 'utilitario', name: 'Almena Jerte', kind: 'compact-car', price: 6900, text: 'Pequeño, barato y cabe en cualquier hueco.', tuning: { ...stock(0x6f7274), finish: 'metalizado' } },
  { id: 'compacto', name: 'Almena Monfragüe', kind: 'hatch', price: 18900, text: 'Compacto de cinco puertas, con nervio y luz de lado a lado.', tuning: { ...stock(0xa3161c), finish: 'metalizado' } },
  { id: 'hurdes', name: 'Almena Hurdes', kind: 'hurdes', price: 1900, text: 'Corto, alto y sin caprichos. Arranca siempre.', tuning: stock(0xe4dcc0) },
  { id: 'coria', name: 'Almena Coria', kind: 'coria', price: 2600, text: 'Cinco puertas, gasta poco y nadie se gira a mirarlo.', tuning: stock(0x8c2f2a) },
  { id: 'plasencia', name: 'Almena Plasencia', kind: 'plasencia', price: 3900, text: 'La berlina de media ciudad. El maletero es enorme.', tuning: { ...stock(0x3f6a58), finish: 'metalizado' } },
  { id: 'arroyo', name: 'Almena Arroyo', kind: 'arroyo', price: 5200, text: 'De reparto, con la caja más alta que la cabina. Se puede ir detrás.', tuning: stock(0xe4e2dc) },
  { id: 'tajo', name: 'Almena Tajo', kind: 'tajo', price: 13500, text: 'Furgón grande: cabe una mudanza, o cuatro personas que no quieran venir.', tuning: stock(0xdcdad2) },
  { id: 'sora', name: 'Hinode Sora', kind: 'sora', price: 13900, text: 'Japonés de ciudad. No se rompe: lo hereda tu hija.', tuning: { ...stock(0xb9bcbe), finish: 'metalizado' } },
  { id: 'nami', name: 'Hinode Nami', kind: 'nami', price: 24900, text: 'Híbrido en cuña. En ciudad no suena, así que cuidado con los peatones.', tuning: { ...stock(0xe4e2dc), finish: 'metalizado' } },
  { id: 'tora', name: 'Hinode Tora', kind: 'tora', price: 16500, text: 'Cupé de los ochenta, ligero y de los que derrapan.', tuning: { ...stock(0xf0eee6), finish: 'brillo', rim: 0x26282b } },
  { id: 'yama', name: 'Hinode Yama', kind: 'yama', price: 32000, text: 'Todoterreno grande. Donde se acaba el camino, sigue.', tuning: { ...stock(0x7d7458), finish: 'metalizado' } },
  { id: 'encina', name: 'Dehesa Encina', kind: 'encina', price: 7400, text: 'De finca: chapa plana, techo blanco y barro de serie.', tuning: stock(0x4d5f3c) },
  { id: 'romera', name: 'Cigüeña Romera', kind: 'romera', price: 6800, text: 'Furgoneta de los sesenta, de cuando el pan se llevaba a casa.', tuning: stock(0x6f93a8) },
  { id: 'centella', name: 'Cigüeña Centella', kind: 'centella', price: 235000, text: 'Se hicieron cuatro en los cincuenta. Esta es la quinta.', tuning: { ...stock(0x8c1c1c), finish: 'brillo' } },
  { id: 'berlina', name: 'Berlina', kind: 'sedan', price: 14500, text: 'Cómoda, rápida y con maletero.', tuning: { ...stock(0x2b3f66), finish: 'metalizado' } },
  { id: 'furgoneta', name: 'Furgoneta', kind: 'van', price: 11800, text: 'Lenta, pero aguanta golpes y carga.', tuning: stock(0xe4e2dc) },
  { id: 'todoterreno', name: 'Todoterreno', kind: 'offroad', price: 21000, text: 'Alto y duro como una encina.', tuning: stock(0x3d5a3f) },
  { id: 'utilitario-copa', name: 'Almena Jerte Copa', kind: 'compact-car', price: 17900, text: 'Turbo, dorsal y alerón de fábrica.', tuning: { ...stock(0xb01c18), finish: 'brillo', vinyl: 'rally', rim: 0xf4f2ea, spoiler: 2, engine: 2, brakes: 1, tyres: 1 } },
  { id: 'berlina-gt', name: 'Berlina GT', kind: 'sedan', price: 38500, text: 'Motor de competición en traje de noche.', tuning: { ...stock(0x141518), finish: 'brillo', rim: 0xd8a02c, tint: 2, spoiler: 1, engine: 3, brakes: 2, tyres: 1 } },
  { id: 'todoterreno-blindado', name: 'Todoterreno blindado', kind: 'offroad', price: 52000, text: 'Para quien tiene muchos amigos y pocos de fiar.', tuning: { ...stock(0x26282b), finish: 'mate', rim: 0x18191b, tint: 3, engine: 1, brakes: 1, tyres: 2, armour: 3 } },
  { id: 'familiar', name: 'Familiar', kind: 'estate', price: 16800, text: 'Caben los niños, el perro y la nevera.', tuning: { ...stock(0x5d6d78), finish: 'metalizado' } },
  { id: 'todocamino', name: 'Todocamino', kind: 'suv', price: 26500, text: 'Alto de suspensión y fino de modales.', tuning: { ...stock(0x7a2f28), finish: 'metalizado' } },
  { id: 'camioneta', name: 'Camioneta', kind: 'pickup', price: 23900, text: 'Caja abierta para lo que haga falta.', tuning: stock(0xb8a27a) },
  { id: 'urbano', name: 'Urbano', kind: 'micro', price: 5400, text: 'El más barato, y aparca en un pañuelo.', tuning: stock(0x7fb0a8) },
  { id: 'clasico', name: 'Clásico del 68', kind: 'classic', price: 12900, text: 'Restaurado tornillo a tornillo. No corre, pasea.', tuning: { ...stock(0xd9cfa8), finish: 'brillo' } },
  { id: 'deportivo', name: 'Deportivo', kind: 'coupe', price: 44000, text: 'Dos plazas y ninguna excusa.', tuning: { ...stock(0xb01c18), finish: 'metalizado', rim: 0x18191b } },
  { id: 'deportivo-gt', name: 'Deportivo GT', kind: 'coupe', price: 79000, text: 'Lo más rápido sobre cuatro ruedas.', tuning: { ...stock(0xd9a520), finish: 'brillo', vinyl: 'rayas-negras', rim: 0x18191b, tint: 2, spoiler: 2, engine: 3, brakes: 2, tyres: 1 } },
  { id: 'lujo', name: 'Berlina Imperial', kind: 'limousine', price: 148000, text: 'Parrilla de columnas, cuero y silencio. Falta el chófer.', tuning: { ...stock(0x16181d), finish: 'brillo' } },
  { id: 'todoterreno-lujo', name: 'Todoterreno Imperial', kind: 'grandtour', price: 126000, text: 'Dos toneladas y media de buenos modales.', tuning: { ...stock(0x5a2a30), finish: 'metalizado', tint: 1 } },
  { id: 'superdeportivo', name: 'Superdeportivo', kind: 'hypercar', price: 310000, text: 'Motor detrás del asiento y alerón de verdad.', tuning: { ...stock(0xd9a520), finish: 'brillo', rim: 0x18191b, brakes: 1, tyres: 1 } },
  { id: 'umbra', fresh: true, name: 'Brennau Umbra', kind: 'umbra', price: 47900, text: 'Todocamino con mirada de pocos amigos. Cabe la compra y cabe el orgullo.', tuning: { ...stock(0x2a5cb8), finish: 'metalizado' } },
  { id: 'albor-gran', fresh: true, name: 'Auerbach Albor Gran Coupé', kind: 'albor-gran', price: 72500, text: 'Cinco puertas con línea de cupé. Riñones grandes, dudas pocas.', tuning: { ...stock(0x2c4a86), finish: 'metalizado', rim: 0x2a2c30, caliper: 0x1c56c8 } },
  { id: 'albor-cabrio', fresh: true, name: 'Auerbach Albor Cabrio', kind: 'albor-cabrio', price: 69800, text: 'Sin techo y con siete meses de sol al año. Hacen cuentas solas.', tuning: { ...stock(0x5c6b5c), finish: 'metalizado' } },
  { id: 'albor-coupe', fresh: true, name: 'Auerbach Albor Coupé', kind: 'albor-coupe', price: 84900, text: 'Dos puertas, seis cilindros y ganas de circunvalación.', tuning: { ...stock(0x7a5a86), finish: 'satinado', rim: 0x18191b, caliper: 0xe8b414, engine: 1 } },
  { id: 'pimienta', fresh: true, name: 'Karrer Pimienta', kind: 'pimienta', price: 139000, text: 'Un deportivo que ha comido bien. Remolca un barco y adelanta al que lo mira.', tuning: { ...stock(0x3b4046), finish: 'metalizado', caliper: 0xe8b414 } },
  { id: 'bastion', fresh: true, name: 'Kaltenbach Bastión', kind: 'bastion', price: 198000, text: 'Cuadrado por convicción. Escapes laterales y bisagras a la vista.', tuning: { ...stock(0x141517), finish: 'mate', caliper: 0xc01a16 } },
  { id: 'halcon', fresh: true, name: 'Harlan Halcón R', kind: 'halcon', price: 124000, text: 'Casi seis metros y ruedas de tractor. Aparca donde quiere porque no cabe en otro sitio.', tuning: { ...stock(0xe2e2de), finish: 'brillo', caliper: 0xc01a16 } },
  { id: 'novanta', fresh: true, name: 'Cavalcanti Novanta', kind: 'novanta', price: 465000, text: 'Mil caballos y un maletero para el cepillo de dientes.', tuning: { ...stock(0xb0120f), finish: 'brillo', caliper: 0xe8b414, brakes: 1, tyres: 1 } },
  { id: 'vendaval', fresh: true, name: 'Bravante Vendaval', kind: 'vendaval', price: 520000, text: 'Todo aristas. Los radares le hacen la foto y piden copia.', tuning: { ...stock(0xdcdcd8), finish: 'brillo', caliper: 0xe0641a, brakes: 1, tyres: 1 } },
  { id: 'turbo', name: 'Turbo de motor trasero', kind: 'turbo', price: 98000, text: 'Faros redondos y la misma silueta desde hace sesenta años.', tuning: { ...stock(0xb4b8ba), finish: 'metalizado' } },
  { id: 'americano', name: 'Cupé americano', kind: 'muscle', price: 46000, text: 'Todo capó. Bebe más que anda, y anda mucho.', tuning: { ...stock(0x1f4fb0), finish: 'brillo', vinyl: 'rayas' } },
  { id: 'burbuja', name: 'Burbuja', kind: 'bubble', price: 11500, text: 'Redondo por todos lados y con el motor atrás.', tuning: { ...stock(0x7fb0a8), finish: 'brillo' } },
  { id: 'popular', name: 'Popular del 57', kind: 'sixties', price: 8800, text: 'El que llevó a media España a la playa.', tuning: { ...stock(0xe4dcc0), finish: 'brillo' } },
  { id: 'ingles', name: 'Utilitario inglés', kind: 'british', price: 19500, text: 'Ruedas en las esquinas y techo blanco.', tuning: { ...stock(0xb01c18), finish: 'brillo' } },
  { id: 'escuter-clasica', name: 'Escúter clásica', kind: 'retro', price: 4600, text: 'Chapa, cromo y sillín de cuero.', tuning: { ...stock(0x9fc4b4), finish: 'brillo' } },
  { id: 'cafe', name: 'Café 750', kind: 'cafe', price: 11200, text: 'Semimanillares y colín, como en los sesenta.', tuning: { ...stock(0x1d3a2c), finish: 'brillo' } },
  { id: 'gran-turismo', name: 'Gran Turismo 1800', kind: 'tourer', price: 34500, text: 'Un salón con dos ruedas: maletas, pantalla y respaldo.', tuning: { ...stock(0x4a1c20), finish: 'metalizado' } },
  { id: 'scooter', name: 'Scooter', kind: 'scooter', price: 2400, text: 'Con baúl. Para ir al trabajo y volver.', tuning: stock(0x7fb0a8) },
  { id: 'naked', name: 'Naked 600', kind: 'naked', price: 7200, text: 'Sin carenado y sin tonterías.', tuning: { ...stock(0x1f4fb0), finish: 'metalizado' } },
  { id: 'deportiva', name: 'Deportiva 1000', kind: 'racer', price: 15800, text: 'La más rápida de la tienda. Agárrate.', tuning: { ...stock(0xb01c18), finish: 'brillo', rim: 0xd8a02c } },
  { id: 'trail', name: 'Trail', kind: 'trail', price: 9900, text: 'Alta, con maletas y ruedas para el campo.', tuning: stock(0xc9b48a) },
  { id: 'custom', name: 'Custom', kind: 'cruiser', price: 12400, text: 'Baja, larga y con mucho cromo.', tuning: { ...stock(0x141518), finish: 'brillo' } },
];

/** ¿Se le puede poner? A una moto, ni lunas, ni alerón, ni vinilos, ni escapes, ni blindaje; las pinzas, solo a quien se le ven. */
export function fits(kind: CarKind, { set }: Upgrade): boolean {
  const { bike, calipers, winged } = CAR_MODELS[kind];
  if (bike && ('tint' in set || 'spoiler' in set || 'vinyl' in set || 'armour' in set || 'exhaust' in set || 'pops' in set)) return false;
  return !('caliper' in set && !calipers) && !('spoiler' in set && winged);
}

/** Lo que dan por un coche usado: la mitad, y algo por lo que se le ha puesto. */
export function resale(price: number, tuning: Tuning, health: number): number {
  const extras = UPGRADES.flatMap((s) => s.items).filter((u) => fitted(tuning, u.set)).reduce((n, u) => n + u.price, 0);
  return Math.round((price * 0.5 + extras * 0.25) * (0.4 + 0.6 * (health / 100)));
}

export const repairPrice = (health: number, flats: number): number => Math.round((100 - health) * 9 + flats * 70);
