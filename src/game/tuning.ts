import type { CarKind } from './carModels';
import type { IconName } from './style';

export type FinishName = 'serie' | 'brillo' | 'metalizado' | 'mate' | 'cromo';
export type VinylName = 'rayas' | 'rayas-negras' | 'rally' | 'llamas' | 'damero' | 'camuflaje' | 'torres';

/** Cómo está preparado un coche. Todo a cero es como sale de fábrica. */
export interface Tuning {
  paint: number;
  finish: FinishName;
  /** Color de las llantas; `null`, las de serie. */
  rim: number | null;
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

export const stock = (paint: number): Tuning => ({ paint, finish: 'serie', rim: null, vinyl: null, tint: 0, glow: null, spoiler: 0, engine: 0, brakes: 0, tyres: 0, armour: 0 });

/** Aspereza y metalizado de cada acabado; −1 deja los del modelo. */
export const FINISHES: Record<FinishName, { rough: number; metal: number }> = {
  serie: { rough: -1, metal: -1 }, brillo: { rough: 0.1, metal: 0.05 }, metalizado: { rough: 0.28, metal: 0.65 }, mate: { rough: 0.92, metal: 0 }, cromo: { rough: 0.05, metal: 1 },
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
  set: Partial<Tuning>;
}

const paint = (name: string, color: number, price = 180): Upgrade => ({ id: `pintura-${color.toString(16)}`, name, price, text: 'Carrocería entera, con dos manos y secado.', icon: 'paint', color, set: { paint: color } });
const rim = (name: string, color: number | null, price: number): Upgrade => ({ id: `llanta-${name}`, name, price, text: 'El juego completo.', icon: 'rim', color: color ?? 0xb4b8ba, set: { rim: color } });
const glow = (name: string, color: number | null, price: number): Upgrade => ({ id: `neon-${name}`, name, price, text: 'Luce de noche sobre el adoquín.', icon: 'glow', color: color ?? 0x55585c, set: { glow: color } });

/** Secciones del taller, en el orden en que se enseñan. */
export const UPGRADES: readonly { title: string; items: readonly Upgrade[] }[] = [
  {
    title: 'Pintura',
    items: [
      paint('Azul petróleo', 0x2f5668), paint('Rojo carrera', 0xb01c18), paint('Naranja butano', 0xd05a18), paint('Amarillo albero', 0xd9a520), paint('Verde encina', 0x2f5a38), paint('Azul eléctrico', 0x1f4fb0),
      paint('Morado', 0x55307a), paint('Rosa chicle', 0xd0608a), paint('Blanco', 0xe6e6e0), paint('Gris plomo', 0x565b60), paint('Negro', 0x141518), paint('Marrón cuero', 0x5a3a26),
      { id: 'acabado-serie', name: 'Acabado de serie', price: 0, text: 'Como salió de fábrica.', icon: 'finish', color: 0x8a8f94, set: { finish: 'serie' } },
      { id: 'acabado-brillo', name: 'Laca brillante', price: 220, text: 'Tres capas de barniz pulido.', icon: 'finish', color: 0xc4d2da, set: { finish: 'brillo' } },
      { id: 'acabado-metalizado', name: 'Metalizado', price: 340, text: 'Con partículas que brillan al sol.', icon: 'finish', color: 0x9ab0c0, set: { finish: 'metalizado' } },
      { id: 'acabado-mate', name: 'Mate', price: 380, text: 'No refleja nada.', icon: 'finish', color: 0x4a4d50, set: { finish: 'mate' } },
      { id: 'acabado-cromo', name: 'Cromado', price: 1900, text: 'Un espejo con ruedas.', icon: 'finish', color: 0xe8eef2, set: { finish: 'cromo' } },
    ],
  },
  {
    title: 'Estética',
    items: [
      { id: 'vinilo-no', name: 'Sin vinilo', price: 0, text: 'Pintura limpia.', icon: 'vinyl', color: 0x55585c, set: { vinyl: null } },
      { id: 'vinilo-rayas', name: 'Rayas blancas', price: 260, text: 'Dos bandas del capó a la trasera.', icon: 'vinyl', color: 0xf0eee6, set: { vinyl: 'rayas' } },
      { id: 'vinilo-rayas-negras', name: 'Rayas negras', price: 260, text: 'Las mismas, en negro.', icon: 'vinyl', color: 0x1a1b1e, set: { vinyl: 'rayas-negras' } },
      { id: 'vinilo-rally', name: 'Rally', price: 420, text: 'Dorsal 27 y franjas de colores.', icon: 'vinyl', color: 0xd8a53a, set: { vinyl: 'rally' } },
      { id: 'vinilo-llamas', name: 'Llamas', price: 480, text: 'Salen de las ruedas delanteras.', icon: 'vinyl', color: 0xe8661c, set: { vinyl: 'llamas' } },
      { id: 'vinilo-damero', name: 'Damero', price: 300, text: 'Cuadros blancos y negros en los costados.', icon: 'vinyl', color: 0xc8c8c4, set: { vinyl: 'damero' } },
      { id: 'vinilo-camuflaje', name: 'Camuflaje', price: 520, text: 'De arriba abajo.', icon: 'vinyl', color: 0x5d6540, set: { vinyl: 'camuflaje' } },
      { id: 'vinilo-torres', name: 'Torres y cigüeñas', price: 560, text: 'El perfil de la parte antigua, de noche.', icon: 'vinyl', color: 0x2b3350, set: { vinyl: 'torres' } },
      rim('Llantas de serie', null, 0), rim('Llantas doradas', 0xd8a02c, 390), rim('Llantas negras', 0x18191b, 320), rim('Llantas blancas', 0xf4f2ea, 340), rim('Llantas rojas', 0xb02420, 360),
      { id: 'lunas-0', name: 'Lunas claras', price: 0, text: 'Se ve todo por dentro.', icon: 'window', color: 0xb8ccd4, set: { tint: 0 } },
      { id: 'lunas-1', name: 'Lunas ahumadas', price: 140, text: 'Un poco de sombra.', icon: 'window', color: 0x7a8890, set: { tint: 1 } },
      { id: 'lunas-2', name: 'Lunas oscuras', price: 210, text: 'Apenas se te ve.', icon: 'window', color: 0x454d52, set: { tint: 2 } },
      { id: 'lunas-3', name: 'Lunas negras', price: 290, text: 'Nadie sabe quién conduce.', icon: 'window', color: 0x16181a, set: { tint: 3 } },
      { id: 'aleron-0', name: 'Sin alerón', price: 0, text: 'Trasera lisa.', icon: 'spoiler', color: 0x55585c, set: { spoiler: 0 } },
      { id: 'aleron-1', name: 'Alerón corto', price: 310, text: 'Del color del coche.', icon: 'spoiler', color: 0x8a8f94, set: { spoiler: 1 } },
      { id: 'aleron-2', name: 'Alerón de carreras', price: 650, text: 'Ancho, negro y con soportes.', icon: 'spoiler', color: 0x1a1b1e, set: { spoiler: 2 } },
      glow('Sin luces bajas', null, 0), glow('Luz azul', 0x2f7bff, 450), glow('Luz verde', 0x38ff6a, 450), glow('Luz morada', 0xb040ff, 450), glow('Luz roja', 0xff3626, 450),
    ],
  },
  {
    title: 'Mecánica',
    items: [
      { id: 'motor-0', name: 'Motor de serie', price: 0, text: 'Sin tocar.', icon: 'engine', color: 0x6a6f74, set: { engine: 0 } },
      { id: 'motor-1', name: 'Motor: reprogramado', price: 900, text: 'Centralita y admisión.', icon: 'engine', color: 0x3f7a4a, set: { engine: 1 } },
      { id: 'motor-2', name: 'Motor: turbo', price: 2600, text: 'Empuja mucho antes.', icon: 'engine', color: 0xc08a2e, set: { engine: 2 } },
      { id: 'motor-3', name: 'Motor: competición', price: 6800, text: 'No pasa ninguna inspección.', icon: 'engine', color: 0xb0302a, set: { engine: 3 } },
      { id: 'frenos-0', name: 'Frenos de serie', price: 0, text: 'Los de siempre.', icon: 'brakes', color: 0x6a6f74, set: { brakes: 0 } },
      { id: 'frenos-1', name: 'Discos ventilados', price: 480, text: 'Frena en menos metros.', icon: 'brakes', color: 0xc08a2e, set: { brakes: 1 } },
      { id: 'frenos-2', name: 'Frenos de competición', price: 1300, text: 'Discos grandes y pinzas de seis pistones.', icon: 'brakes', color: 0xb0302a, set: { brakes: 2 } },
      { id: 'ruedas-0', name: 'Neumáticos de serie', price: 0, text: 'Aguantan bien en seco.', icon: 'tyre', color: 0x6a6f74, set: { tyres: 0 } },
      { id: 'ruedas-1', name: 'Neumáticos blandos', price: 420, text: 'Más agarre en las curvas.', icon: 'tyre', color: 0xc08a2e, set: { tyres: 1 } },
      { id: 'ruedas-2', name: 'Neumáticos antibalas', price: 1700, text: 'Mismo agarre y no se pinchan.', icon: 'tyre', color: 0xb0302a, set: { tyres: 2 } },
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
  { id: 'hurdes', name: 'Almena Hurdes', kind: 'hurdes', price: 1900, text: 'Cuatro latas y un motor. Arranca siempre.', tuning: stock(0xe4dcc0) },
  { id: 'coria', name: 'Almena Coria', kind: 'coria', price: 2600, text: 'Tres puertas, casete y treinta y tantos años de servicio.', tuning: stock(0x8c2f2a) },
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

/** ¿Se le puede poner a una moto? Ni lunas, ni alerón, ni vinilos, ni blindaje. */
export const fitsBike = ({ set }: Upgrade): boolean => !('tint' in set || 'spoiler' in set || 'vinyl' in set || 'armour' in set);

/** Lo que dan por un coche usado: la mitad, y algo por lo que se le ha puesto. */
export function resale(price: number, tuning: Tuning, health: number): number {
  const extras = UPGRADES.flatMap((s) => s.items).filter((u) => fitted(tuning, u.set)).reduce((n, u) => n + u.price, 0);
  return Math.round((price * 0.5 + extras * 0.25) * (0.4 + 0.6 * (health / 100)));
}

export const repairPrice = (health: number, flats: number): number => Math.round((100 - health) * 9 + flats * 70);
