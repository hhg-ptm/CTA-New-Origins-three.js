/** Locales con mostrador. La distribución es la misma y cambian el género y el amueblado. */
export type ShopKind = 'gunshop' | 'store' | 'bar' | 'clothes' | 'barber';

const KINDS: readonly string[] = ['gunshop', 'store', 'bar', 'clothes', 'barber'] satisfies ShopKind[];

export const isShop = (kind: string | undefined): kind is ShopKind => kind !== undefined && KINDS.includes(kind);

/**
 * Medidas del local respecto a la esquina (x0, z0) de su edificio, para que
 * pueda estar en cualquier sitio y con cualquier giro.
 */

/** Mostrador: centro y tamaño en planta (metros). */
export const SHOP_COUNTER = { x: 1.55, z: 2.05, w: 2.6, d: 0.6 } as const;

/** Punto de atención al público: el jugador puede comprar si está cerca. */
export const SHOP_INTERACT = { x: 1.55, z: 2.25, radius: 2.0 } as const;

/** El dependiente espera detrás del mostrador, delante de la escalera. */
export const SHOP_CLERK = { x: 1.55, z: 1.48 } as const;

/** Radio para recoger un arma del suelo. */
export const PICKUP_RADIUS = 1.4;

/** Escaparate: a cuánto del muro oeste empieza y a cuánto del este acaba. */
export const SHOP_WINDOW = { from: 2.75, margin: 0.5 } as const;
/** Largo del tabique que separa la escalera de la sala; el resto del local es diáfano. */
export const SHOP_WALL = 2.45;

/** Acabados de un local por dentro. */
export interface ShopLook {
  wall: number;
  /** Zócalo hasta media altura, con su cenefa. */
  dado?: number;
  trim: number;
  gloss: number;
  /** `tiles`: damero de dos tonos y, si hay un tercero, rombos en los cruces. */
  floor: { kind: 'tiles' | 'boards'; size: number; tones: readonly number[] };
}

export const SHOP_LOOK: Record<ShopKind, ShopLook> = {
  gunshop: { wall: 0x6f7a5c, dado: 0x4a3020, trim: 0x2f1e14, gloss: 0.6, floor: { kind: 'boards', size: 0.22, tones: [0x6b4a30, 0x5c3f29, 0x745236] } },
  store: { wall: 0xe9d9ab, dado: 0x5d7f63, trim: 0xe9e0c8, gloss: 0.4, floor: { kind: 'tiles', size: 0.42, tones: [0xd8c9a4, 0xa8907a] } },
  bar: { wall: 0xe4c88f, dado: 0x7c2f28, trim: 0xe6d3a0, gloss: 0.35, floor: { kind: 'tiles', size: 0.45, tones: [0xd9ccb0, 0xc4b48f, 0x3f5e57] } },
  clothes: { wall: 0xe9e1d6, trim: 0x5a3f6b, gloss: 0.6, floor: { kind: 'boards', size: 0.26, tones: [0xc39d6c, 0xb58d5e, 0xcba877] } },
  barber: { wall: 0xbfd3d6, dado: 0xf0eee6, trim: 0x2b4f8c, gloss: 0.25, floor: { kind: 'tiles', size: 0.4, tones: [0xe8e4da, 0x2c3034] } },
};
