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
