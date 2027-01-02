import { given, bool, list, maybe, Misshapen, num, object, one, plain, record, spare, str, within, type Check, type Shape } from './shape';

/**
 * Cómo se escribe una partida. Al cambiar algo de aquí hay que subir `VERSION` y añadir en `UPGRADES` el paso desde la
 * anterior: una partida guardada hace meses tiene que seguir abriéndose.
 */
export const VERSION = 7;

const spot = { x: num, z: num };
const slot = object({ id: str, qty: within(1, 1e6), meta: maybe(record(plain)) });
const guise = object({ clothes: str, clothesText: str, ride: maybe(str), rideText: str });
const tuning = object({
  paint: num, finish: str, pearl: maybe(num), rim: maybe(num), caliper: maybe(num), exhaust: maybe(str), pops: bool, smoke: maybe(num), vinyl: maybe(str),
  tint: within(0, 3), glow: maybe(num), spoiler: within(0, 9), engine: within(0, 3), brakes: within(0, 2), tyres: within(0, 2), armour: within(0, 3),
});
const load = object({ cash: within(0, 1e12), goods: list(object({ name: str, value: num })), slots: list(slot) });
const car = object({
  /** Del jugador; los demás son ajenos que llevaba o en los que ha dejado algo. */
  own: bool,
  kind: str, name: str, price: num, plate: maybe(str), tuning: maybe(tuning), paint: num, ...spot, heading: num,
  home: object({ ...spot, heading: num }), health: within(0, 100), flat: list(bool), wrecked: bool,
  /** Cómo lo llama la policía en esta partida. */
  tag: str, load: maybe(load),
  /** Garaje del jugador en el que está guardado. */
  lockup: maybe(str),
});
const memory = object({
  who: num, rapport: num, met: bool, grudge: num, told: num, wronged: bool, fear: num, at: num,
  deeds: list(object({ kind: str, ...spot, at: num, times: num, sure: num, guise: object({ clothes: str, text: str, ride: maybe(str) }), how: str, reported: bool })),
});
const corner = object({
  flags: record(num), deeds: list(object({ id: str, how: str, day: num, visit: num, seat: maybe(num), told: bool })), esteem: num, gift: num, out: list(list(num)),
});

const business = object({
  site: str, stock: record(within(0, 1e6)), feed: within(0, 1e6), ordered: within(0, 1e6), due: num, batch: num, cash: within(0, 1e12), debt: within(0, 1e12), shift: num, paused: bool, made: within(0, 1e12), spent: within(0, 1e12),
  levels: spare(record(within(0, 9))), suspicion: spare(within(0, 100)), watched: spare(bool), sealed: spare(within(0, 1e6)), broken: spare(within(0, 1e6)),
});

const units = within(0, 1e6);
const employee = object({
  who: num, role: one('trabajador', 'encargado', 'conductor', 'distribuidor', 'seguridad'), site: str, morale: within(0, 100), to: maybe(str), bag: record(units), spare: within(0, 1), sold: units, earned: within(0, 1e12),
});
const trade = object({
  supplier: maybe(num),
  clients: list(object({ who: num, trust: within(0, 100), next: units, deals: units, spent: within(0, 1e12), dealer: maybe(num) })),
  orders: list(object({
    id: num, who: num, kind: one('street', 'pickup', 'supply'), state: one('asked', 'set'), good: one('hierba', 'selecta', 'ambar'), qty: within(1, 1e6), price: within(0, 1e6),
    place: str, due: within(0, 1e6), left: num, held: units, late: bool,
  })),
  staff: list(employee),
  held: spare(list(object({ employee, left: num, by: spare(str) }))),
  next: num, sales: within(0, 1e12), income: within(0, 1e12), outlay: spare(within(0, 1e12)),
});
/** Registro en marcha y encargos a medias. */
const law = object({ raid: maybe(object({ site: str, stage: one('coming', 'door'), left: num })), rest: num });
const mixed: Check<string | number> = (v, at) => (typeof v === 'string' ? v : num(v, at));
const missions = object({ active: list(object({ id: str, step: within(0, 99), left: num, data: record(mixed) })), done: record(units), rest: record(num) });
const gang = one('ciguenos', 'persiana', 'tunel', 'nocturna');
/** Zonas, bandas y el ataque a medias, si lo hay. */
const war = object({
  turf: record(list(within(0, 100))), bands: record(object({ money: within(0, 1e9), people: units, tension: within(0, 100), truce: num, pact: bool })), ties: record(num),
  threat: maybe(object({ gang, zone: str, price: units, left: num })),
  attack: maybe(object({ gang, kind: one('robo', 'destrozo', 'secuestro', 'emboscada'), site: str, who: maybe(num), stage: one('coming', 'here'), left: num, count: units })),
  rest: num,
});

/** Viviendas: cada mueble va en una línea, que hay muchos. */
const flats = object({
  main: maybe(str), inside: maybe(str), homes: list(object({ id: str, mood: str, looks: record(str), items: list(str) })), store: record(within(0, 1e6)), outfits: list(object({ name: str, outfit: str })),
  lull: spare(within(0, 1e6)),
});

/** Ventas y gastos de las últimas jornadas. */
const line = object({ came: within(0, 1e13), went: within(0, 1e13) });
const books = object({ rows: list(line), since: line });

const save = object({
  version: num,
  /** Cuándo se guardó, en milisegundos desde 1970. */
  at: num,
  place: object({
    ...spot,
    /** En pie, malherido o ya detenido. */
    state: one('up', 'down', 'custody'),
    /** Coche que llevaba, por su número en la lista, o −1. */
    car: num,
  }),
  health: within(0, 100),
  hour: within(0, 24),
  weather: object({ sky: one('clear', 'cloudy', 'rain'), cloud: within(0, 1), rain: within(0, 1), wet: within(0, 1) }),
  money: within(0, 1e12),
  moves: list(object({ concept: str, amount: num, at: str })),
  look: object({ outfit: record((v, at) => (typeof v === 'object' && v !== null ? record(plain)(v, at) : plain(v, at))), owned: list(str) }),
  arms: object({ items: list(slot), rounds: record(num), short: list(maybe(str)), long: list(maybe(str)), held: maybe(str), licences: object({ next: num, list: list(object({ serial: str, weaponId: str, weaponName: str, issuedAtSec: num })) }) }),
  /** Alijos ya vaciados, con el arma que tenían, y armas soltadas por el jugador. */
  taken: list(list(str)),
  dropped: list(object({ slot, ...spot, y: num, floor: num })),
  cars: list(car),
  deals: object({
    reserved: list(object({ id: str, paid: num })),
    /** Comprados que aún no han llegado, y propios que trae el mecánico. */
    coming: list(str), towing: list(num), doctor: bool, plates: num,
  }),
  story: object({ ending: maybe(one('casimiro', 'rosario')), tries: num, busy: bool, first: maybe(num) }),
  corners: object({ known: list(str), memory: object({ day: num, bag: list(str), corners: record(corner) }) }),
  people: object({ clock: num, gone: list(num), known: list(memory) }),
  swag: list(object({ name: str, value: num })),
  /** Muebles registrados y segundos que hace. */
  searched: record(num),
  police: object({ heat: within(0, 100), charges: list(str), warrant: num, known: maybe(guise), records: list(object({ kind: str, severity: num, witnesses: num, ...spot, ago: num })) }),
  chats: list(object({ from: str, unread: num, texts: list(object({ text: str, mine: bool, at: str })) })),
  /** Negocios del jugador. */
  empire: object({ seconds: within(0, 1e12), businesses: list(business), trade: spare(trade), law: spare(law), missions: spare(missions), war: spare(war), books: spare(books) }),
  /** Garajes y casas del jugador. De cada casa, cómo está puesta. */
  estate: given(object({ domicile: maybe(str), owned: list(object({ site: str, paid: within(0, 1e12), decor: maybe(object({ version: num, pieces: list(record(plain)) })) })) }), () => ({ domicile: null, owned: [] })),
  /** Lo que hay en el armero de cada casa. */
  armoury: given(list(object({ site: str, slots: list(slot) })), () => []),
  /** Pisos del jugador, su almacén de muebles y los conjuntos del armario. */
  flats: spare(flats),
});

export type SaveGame = Shape<typeof save>;
export type SavedCar = SaveGame['cars'][number];
export type SavedSlot = SaveGame['dropped'][number]['slot'];
export type SavedPeople = SaveGame['people'];

/** Cómo se pasa de cada versión a la siguiente. */
const UPGRADES: Readonly<Record<number, (old: Record<string, unknown>) => Record<string, unknown>>> = {
  // La 2 trae los negocios: quien venía de antes no tiene ninguno.
  1: (old) => ({ ...old, empire: { seconds: 0, businesses: [] } }),
  // La 3 trae clientes, pedidos y personal: sin ellos, se empieza sin conocer a nadie.
  2: (old) => old,
  // La 4 trae garajes y casas: quien venía de antes no tiene ninguna propiedad ni coches guardados.
  3: (old) => ({ ...old, estate: { domicile: null, owned: [] } }),
  // La 5 trae el armero de las casas: nadie tenía uno.
  4: (old) => ({ ...old, armoury: [] }),
  // La 6 trae mejoras, sospecha, encargos, zonas y bandas: sin ellos, todo está como al empezar. Las de prueba de la rama de
  // los negocios llegan con el número 4, 5 o 6 y sin casas ni armero.
  5: (old) => ({ estate: { domicile: null, owned: [] }, armoury: [], ...old }),
  // La 7 trae los pisos. En la rama de los negocios se llegaron a guardar como `estate`, el nombre que ahora es de las casas.
  6: (old) => ('homes' in ((old.estate ?? {}) as object) ? { ...old, estate: { domicile: null, owned: [] }, armoury: [], flats: old.estate } : { estate: { domicile: null, owned: [] }, armoury: [], ...old }),
};

export type Reading = { ok: true; save: SaveGame } | { ok: false; why: 'broken' | 'newer'; detail: string };

/** Abre una partida. Si no puede, dice por qué y no toca nada. */
export function readSave(text: string, version = VERSION, upgrades = UPGRADES, check: Check<SaveGame> = save): Reading {
  try {
    let raw = JSON.parse(text) as Record<string, unknown>;
    let now = num(raw?.version, 'version');
    if (now > version) return { ok: false, why: 'newer', detail: `versión ${now}` };
    for (; now < version; now += 1) {
      const step = upgrades[now];
      if (!step) throw new Misshapen(`no se sabe pasar de la versión ${now}`);
      raw = { ...step(raw), version: now + 1 };
    }
    return { ok: true, save: check(raw, 'partida') };
  } catch (error) {
    return { ok: false, why: 'broken', detail: error instanceof Error ? error.message : String(error) };
  }
}

export const writeSave = (game: SaveGame): string => JSON.stringify(game);

/** Del comercio, lo que no corre solo: ni las esperas ni lo que lleva a medias cada uno. */
const tradeOf = (t: SaveGame['empire']['trade']): unknown => t && [
  t.supplier, t.clients.map(({ next: _next, ...c }) => c), t.orders.map(({ due: _due, left: _left, ...o }) => o), t.staff.map(({ spare: _spare, ...e }) => e),
];

/** ¿Ha cambiado algo que merezca guardarse? El reloj, el tiempo que hace y los segundos de cada lote no cuentan: corren solos. */
export function sameGame(a: SaveGame, b: SaveGame): boolean {
  const bare = ({ at: _at, hour: _hour, weather: _weather, people: { known }, searched, police, empire, flats: homes, ...rest }: SaveGame): string =>
    JSON.stringify([rest, homes && { ...homes, lull: 0 }, empire.businesses.map(({ due: _due, batch: _batch, shift: _shift, suspicion: _suspicion, sealed, broken, ...b }) => [b, (sealed ?? 0) > 0, (broken ?? 0) > 0]), tradeOf(empire.trade), empire.law?.raid?.stage, empire.missions?.active.map(({ left: _left, ...m }) => m), empire.missions?.done, empire.war?.attack?.stage, empire.war?.threat?.gang, known.map(({ who, met, rapport, wronged }) => [who, met, rapport, wronged]), Object.keys(searched), police.heat > 0, police.charges]);
  return bare(a) === bare(b);
}
