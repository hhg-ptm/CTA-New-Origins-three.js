/** Comprueba que lo leído de fuera tiene la forma que se espera. Lo que sobra se descarta; lo que falta o no cuadra es un error. */
export type Check<T> = (value: unknown, at: string) => T;
export type Shape<C> = C extends Check<infer T> ? T : never;

export class Misshapen extends Error {}
const wrong = (at: string, want: string): never => { throw new Misshapen(`${at}: se esperaba ${want}`); };

export const num: Check<number> = (v, at) => (typeof v === 'number' && Number.isFinite(v) ? v : wrong(at, 'un número'));
export const str: Check<string> = (v, at) => (typeof v === 'string' ? v : wrong(at, 'un texto'));
export const bool: Check<boolean> = (v, at) => (typeof v === 'boolean' ? v : wrong(at, 'sí o no'));
export const within = (least: number, most: number): Check<number> => (v, at) => {
  const n = num(v, at);
  return n >= least && n <= most ? n : wrong(at, `entre ${least} y ${most}`);
};
export const one = <T extends string>(...all: readonly T[]): Check<T> => (v, at) => (all.includes(v as T) ? (v as T) : wrong(at, all.join(', ')));
export const maybe = <T>(check: Check<T>): Check<T | null> => (v, at) => (v === null || v === undefined ? null : check(v, at));
/** Puede faltar del todo. */
export const spare = <T>(check: Check<T>): Check<T | undefined> => (v, at) => (v === undefined ? undefined : check(v, at));
/** Lo que puede faltar y entonces empieza de cero. */
export const given = <T>(check: Check<T>, none: () => T): Check<T> => (v, at) => (v === undefined ? none() : check(v, at));
export const list = <T>(check: Check<T>): Check<T[]> => (v, at) => (Array.isArray(v) ? v.map((x, i) => check(x, `${at}[${i}]`)) : wrong(at, 'una lista'));
export const record = <T>(check: Check<T>): Check<Record<string, T>> => (v, at) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return wrong(at, 'un objeto');
  return Object.fromEntries(Object.entries(v).filter(([k]) => k !== '__proto__').map(([k, x]) => [k, check(x, `${at}.${k}`)]));
};
/** Un valor suelto: texto, número, sí o no. */
export const plain: Check<string | number | boolean | null> = (v, at) => (v === null || ['string', 'number', 'boolean'].includes(typeof v) ? (v as string) : wrong(at, 'un valor suelto'));
export const object = <T extends Record<string, Check<unknown>>>(fields: T): Check<{ [K in keyof T]: Shape<T[K]> }> => (v, at) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return wrong(at, 'un objeto');
  return Object.fromEntries(Object.entries(fields).map(([k, check]) => [k, check((v as Record<string, unknown>)[k], `${at}.${k}`)])) as { [K in keyof T]: Shape<T[K]> };
};
