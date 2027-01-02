import type { BodyPart } from '../core/ragdoll';
import { from } from '../core/level';
import type { CollisionWorld } from '../player/player';
import { Market, Wallet } from './economy';
import type { Inventory, InventorySlot, ItemDef } from './inventory';
import type { NpcAgent } from './npc';

export type WeaponType = 'melee' | 'firearm';

export interface WeaponDef extends ItemDef {
  category: 'weapon';
  stackable: false;
  weaponType: WeaponType;
  /** Daño por impacto (en escopeta, por perdigón). */
  damage: number;
  /** Alcance cuerpo a cuerpo o distancia máxima de la bala, en metros. */
  range: number;
  cooldownMs: number;
  /** Desviación máxima (radianes) de cada disparo sin apuntar. */
  spreadRad: number;
  /** Desviación máxima con click derecho mantenido. */
  aimSpreadRad: number;
  pellets: number;
  ammoId?: string;
  /** Cartuchos que caben en el arma. */
  magazine?: number;
  /** Duración del cambio de cargador; en la escopeta se carga uno a uno. */
  reloadMs?: number;
  /** Sigue disparando con el botón pulsado. */
  auto?: boolean;
  /** Solo las armas de la tienda se venden legalmente y quedan registradas. */
  shop: boolean;
  twoHanded: boolean;
  description: string;
}

export interface AmmoDef extends ItemDef {
  category: 'ammo';
  stackable: true;
  /** Unidades por caja que vende la armería. */
  packSize: number;
}

export const WEAPON_CATALOG: readonly WeaponDef[] = [
  {
    id: 'knife',
    name: 'Cuchillo de monte',
    baseValue: 25,
    stackable: false,
    category: 'weapon',
    weaponType: 'melee',
    damage: 28,
    range: 2.0,
    cooldownMs: 420,
    spreadRad: 0,
    aimSpreadRad: 0,
    pellets: 1,
    shop: true,
    twoHanded: false,
    description: 'Cuerpo a cuerpo, rápido y ligero.',
  },
  {
    id: 'bat',
    name: 'Bate de béisbol',
    baseValue: 45,
    stackable: false,
    category: 'weapon',
    weaponType: 'melee',
    damage: 45,
    range: 2.3,
    cooldownMs: 700,
    spreadRad: 0,
    aimSpreadRad: 0,
    pellets: 1,
    shop: true,
    twoHanded: true,
    description: 'Contundente y de mayor alcance.',
  },
  {
    id: 'pistol',
    name: 'Pistola 9 mm',
    baseValue: 140,
    stackable: false,
    category: 'weapon',
    weaponType: 'firearm',
    damage: 34,
    range: 70,
    cooldownMs: 320,
    spreadRad: 0.012,
    aimSpreadRad: 0.0022,
    pellets: 1,
    ammoId: 'ammo_9mm',
    magazine: 12,
    reloadMs: 1500,
    shop: true,
    twoHanded: false,
    description: 'Equilibrada a media distancia.',
  },
  {
    id: 'shotgun',
    name: 'Escopeta recortada',
    baseValue: 320,
    stackable: false,
    category: 'weapon',
    weaponType: 'firearm',
    damage: 15,
    range: 35,
    cooldownMs: 900,
    spreadRad: 0.075,
    aimSpreadRad: 0.045,
    pellets: 7,
    ammoId: 'ammo_shells',
    magazine: 5,
    shop: true,
    twoHanded: true,
    description: 'Siete perdigones por disparo; devastadora de cerca.',
  },
  {
    id: 'smg',
    name: 'Subfusil',
    baseValue: 480,
    stackable: false,
    category: 'weapon',
    weaponType: 'firearm',
    damage: 20,
    range: 85,
    cooldownMs: 110,
    spreadRad: 0.02,
    aimSpreadRad: 0.0045,
    pellets: 1,
    ammoId: 'ammo_9mm',
    magazine: 25,
    reloadMs: 1900,
    auto: true,
    shop: true,
    twoHanded: true,
    description: 'Cadencia alta; gasta mucha munición.',
  },
  {
    id: 'pistol_unregistered',
    name: 'Pistola 9 mm (sin registrar)',
    baseValue: 140,
    stackable: false,
    category: 'weapon',
    weaponType: 'firearm',
    damage: 34,
    range: 65,
    cooldownMs: 320,
    spreadRad: 0.015,
    aimSpreadRad: 0.003,
    pellets: 1,
    ammoId: 'ammo_9mm',
    magazine: 12,
    reloadMs: 1650,
    shop: false,
    twoHanded: false,
    description: 'Arma fuera de registro: poseerla es ilegal.',
  },
];

export const AMMO_CATALOG: readonly AmmoDef[] = [
  {
    id: 'ammo_9mm',
    name: 'Munición 9 mm',
    baseValue: 1,
    stackable: true,
    category: 'ammo',
    packSize: 12,
  },
  {
    id: 'ammo_shells',
    name: 'Cartuchos del 12',
    baseValue: 2,
    stackable: true,
    category: 'ammo',
    packSize: 6,
  },
];

const WEAPONS_BY_ID = new Map(WEAPON_CATALOG.map((weapon) => [weapon.id, weapon]));
const AMMO_BY_ID = new Map(AMMO_CATALOG.map((ammo) => [ammo.id, ammo]));

export const SHOP_WEAPONS: readonly WeaponDef[] = WEAPON_CATALOG.filter((weapon) => weapon.shop);
export const UNREGISTERED_PISTOL: WeaponDef = WEAPONS_BY_ID.get('pistol_unregistered')!;

export function weaponById(id: string): WeaponDef | null {
  return WEAPONS_BY_ID.get(id) ?? null;
}

export function ammoById(id: string | undefined): AmmoDef | null {
  return id ? AMMO_BY_ID.get(id) ?? null : null;
}

/** Precio de una caja de munición (baseValue es el precio por unidad). */
export function ammoPackPrice(ammo: AmmoDef, market: Market): number {
  return market.buyPrice(ammo) * ammo.packSize;
}

// ------------------------------------------------------------------ registro

export interface LicenseRecord {
  serial: string;
  weaponId: string;
  weaponName: string;
  issuedAtSec: number;
}

/**
 * Registro oficial de la armería. Solo las armas compradas aquí tienen una
 * licencia activa; cualquier otra arma que lleve el jugador es ilegal.
 */
export class WeaponRegistry {
  private nextSerial = 1;
  private readonly records = new Map<string, LicenseRecord>();

  register(weapon: WeaponDef, atSec = 0): LicenseRecord {
    const serial = `L-${String(this.nextSerial).padStart(4, '0')}`;
    this.nextSerial += 1;
    const record: LicenseRecord = {
      serial,
      weaponId: weapon.id,
      weaponName: weapon.name,
      issuedAtSec: atSec,
    };
    this.records.set(serial, record);
    return record;
  }

  revoke(serial: string): boolean {
    return this.records.delete(serial);
  }

  isLegal(serial: string | undefined): boolean {
    return Boolean(serial) && this.records.has(serial!);
  }

  list(): LicenseRecord[] {
    return [...this.records.values()].map((record) => ({ ...record }));
  }

  /** Para la partida guardada: las series no se repiten nunca. */
  save(): { next: number; list: LicenseRecord[] } {
    return { next: this.nextSerial, list: this.list() };
  }

  load({ next, list }: { next: number; list: readonly LicenseRecord[] }): void {
    this.nextSerial = Math.max(1, next);
    this.records.clear();
    for (const one of list) this.records.set(one.serial, { ...one });
  }

  get count(): number {
    return this.records.size;
  }
}

// -------------------------------------------------------------------- arsenal

export interface OwnedWeapon {
  weapon: WeaponDef;
  serial: string;
  legal: boolean;
  equipped: boolean;
}

export class Arsenal {
  equippedId: string | null = null;
  private readonly rounds = new Map<string, number>();

  constructor(private readonly registry: WeaponRegistry) {}

  owned(inv: Inventory): OwnedWeapon[] {
    const result: OwnedWeapon[] = [];
    for (const slot of inv.items()) {
      if (slot.item.category !== 'weapon') continue;
      const weapon = WEAPONS_BY_ID.get(slot.item.id) ?? (slot.item as WeaponDef);
      const serial = typeof slot.meta?.serial === 'string' ? slot.meta.serial : '';
      const legal = slot.meta?.legal === true && this.registry.isLegal(serial);
      result.push({ weapon, serial, legal, equipped: this.equippedId === weapon.id });
    }
    return result;
  }

  equipped(inv: Inventory): OwnedWeapon | null {
    if (!this.equippedId) return null;
    return this.owned(inv).find((entry) => entry.weapon.id === this.equippedId) ?? null;
  }

  equip(inv: Inventory, weaponId: string): boolean {
    if (!this.owned(inv).some((entry) => entry.weapon.id === weaponId)) return false;
    this.equippedId = weaponId;
    return true;
  }

  /** Elige el arma `index` (0..3) de las que lleva el jugador; si no hay, guarda la actual. */
  selectSlot(inv: Inventory, index: number): OwnedWeapon | null {
    const owned = this.owned(inv);
    const target = owned[index];
    if (!target) {
      this.holster();
      return null;
    }
    this.equippedId = target.weapon.id;
    return { ...target, equipped: true };
  }

  holster(): void {
    this.equippedId = null;
  }

  /** Lo que hay dentro de cada arma, para la partida guardada. */
  magazines(): Record<string, number> {
    return Object.fromEntries(this.rounds);
  }

  refill(rounds: Readonly<Record<string, number>>): void {
    this.rounds.clear();
    for (const [id, n] of Object.entries(rounds)) this.rounds.set(id, Math.max(0, Math.min(n, weaponById(id)?.magazine ?? 0)));
  }

  /** Cartuchos metidos en el arma. */
  loaded(weaponId: string): number {
    return this.rounds.get(weaponId) ?? 0;
  }

  /** Cuántos cartuchos entrarían ahora con la munición que se lleva. */
  missing(inv: Inventory, weapon: WeaponDef): number {
    if (!weapon.ammoId || !weapon.magazine) return 0;
    return Math.min(weapon.magazine - this.loaded(weapon.id), inv.count(weapon.ammoId));
  }

  /** Pasa munición del bolsillo al arma; devuelve cuántos entraron. */
  load(inv: Inventory, weapon: WeaponDef, limit = Infinity): number {
    const count = Math.min(this.missing(inv, weapon), limit);
    if (count <= 0 || !inv.remove(weapon.ammoId!, count)) return 0;
    this.rounds.set(weapon.id, this.loaded(weapon.id) + count);
    return count;
  }

  /** Gasta un cartucho del arma; false si está vacía. */
  spend(weaponId: string): boolean {
    const count = this.loaded(weaponId);
    if (count <= 0) return false;
    this.rounds.set(weaponId, count - 1);
    return true;
  }

  /** Descarga el arma al bolsillo, p. ej. antes de venderla; devuelve las balas que no han cabido y se quedan dentro. */
  unload(inv: Inventory, weapon: WeaponDef): number {
    const ammo = ammoById(weapon.ammoId);
    const count = this.loaded(weapon.id);
    const fits = ammo ? Math.min(count, inv.room(ammo)) : 0;
    if (ammo && fits > 0) inv.add(ammo, fits);
    this.rounds.set(weapon.id, count - fits);
    return count - fits;
  }

  /** Apunta en el arma las balas que tiene dentro, para dejarla en otro sitio sin perderlas. */
  pack(inv: Inventory, weaponId: string): void {
    if (inv.slot(weaponId)) inv.mark(weaponId, { rounds: this.loaded(weaponId) });
  }

  /** Al volver a cogerla, siguen dentro. */
  unpack(inv: Inventory, weaponId: string): void {
    const rounds = inv.slot(weaponId)?.meta?.rounds;
    if (typeof rounds === 'number') this.rounds.set(weaponId, rounds);
  }

  /** Quita el arma equipada si ya no está en el inventario. */
  prune(inv: Inventory): void {
    if (this.equippedId && !inv.slot(this.equippedId)) this.equippedId = null;
    for (const id of [...this.rounds.keys()]) if (!inv.slot(id)) this.rounds.delete(id);
  }
}

// ------------------------------------------------------------- transacciones

export type ShopPurchaseFailure = 'not-for-sale' | 'owned' | 'money' | 'full';

export interface ShopPurchase {
  ok: boolean;
  reason?: ShopPurchaseFailure;
  serial?: string;
  record?: LicenseRecord;
  price?: number;
}

/** Compra un arma en la armería: registra la licencia y la marca como legal. */
export function buyShopWeapon(
  wallet: Wallet,
  inv: Inventory,
  market: Market,
  registry: WeaponRegistry,
  weapon: WeaponDef,
  atSec = 0,
): ShopPurchase {
  if (!weapon.shop) return { ok: false, reason: 'not-for-sale' };
  const price = market.buyPrice(weapon);
  if (inv.slot(weapon.id)) return { ok: false, reason: 'owned', price };
  if (!wallet.canAfford(price)) return { ok: false, reason: 'money', price };
  if (!inv.canAdd(weapon)) return { ok: false, reason: 'full', price };
  wallet.spend(price);
  const record = registry.register(weapon, atSec);
  inv.add(weapon, 1, { serial: record.serial, legal: true });
  return { ok: true, serial: record.serial, record, price };
}

export interface ShopSale {
  ok: boolean;
  reason?: 'missing' | 'unregistered';
  price?: number;
  serial?: string;
}

/** La armería solo recompra armas con licencia activa; las ilegales no se aceptan. */
export function sellRegisteredWeapon(
  wallet: Wallet,
  inv: Inventory,
  market: Market,
  registry: WeaponRegistry,
  weaponId: string,
): ShopSale {
  const slot = inv.slot(weaponId);
  if (!slot || slot.item.category !== 'weapon') return { ok: false, reason: 'missing' };
  const serial = typeof slot.meta?.serial === 'string' ? slot.meta.serial : '';
  if (slot.meta?.legal !== true || !registry.isLegal(serial)) return { ok: false, reason: 'unregistered' };
  const weapon = WEAPONS_BY_ID.get(weaponId) ?? (slot.item as WeaponDef);
  const price = market.sellPrice(weapon);
  inv.remove(weaponId, 1);
  registry.revoke(serial);
  wallet.earn(price);
  return { ok: true, price, serial };
}

/** Compra una caja de munición (no requiere licencia). */
export function buyAmmoPack(
  wallet: Wallet,
  inv: Inventory,
  market: Market,
  ammo: AmmoDef,
): boolean {
  const price = ammoPackPrice(ammo, market);
  if (!wallet.canAfford(price) || !inv.canAdd(ammo, ammo.packSize)) return false;
  wallet.spend(price);
  return inv.add(ammo, ammo.packSize);
}

/** Añade un arma encontrada (sin registro) al inventario. */
export function addIllegalWeapon(inv: Inventory, weapon: WeaponDef): boolean {
  return inv.add(weapon, 1, { serial: '', legal: false });
}

/** ¿Tiene esa arma la licencia en regla? */
export const licensed = ({ meta }: InventorySlot, registry: WeaponRegistry): boolean =>
  meta?.legal === true && registry.isLegal(typeof meta.serial === 'string' ? meta.serial : '');

/** Quita todas las armas sin licencia activa; devuelve sus nombres. */
export function confiscateIllegalWeapons(inv: Inventory, registry: WeaponRegistry): WeaponDef[] {
  const taken: WeaponDef[] = [];
  for (const entry of inv.items()) {
    if (entry.item.category !== 'weapon') continue;
    if (licensed(entry, registry)) continue;
    if (inv.remove(entry.item.id, entry.qty)) {
      taken.push(WEAPONS_BY_ID.get(entry.item.id) ?? (entry.item as WeaponDef));
    }
  }
  return taken;
}

// -------------------------------------------------------------------- combate

export interface ShotOptions {
  /** A quién se señala y en qué parte; a los demás se les da en el pecho. */
  aimed?: { agent: NpcAgent; part: BodyPart; x?: number; z?: number } | undefined;
  /** Lo alto que está cada uno en su postura; sin ella, de pie. */
  tall?: (agent: NpcAgent) => number;
  ox: number;
  oz: number;
  dirX: number;
  dirZ: number;
  spreadRad: number;
  pellets: number;
  range: number;
  damage: number;
  floor: number;
  world: Pick<CollisionWorld, 'collide' | 'paneAt'> & Partial<Pick<CollisionWorld, 'groundAt'>>;
  /** Cota de la bala a cada distancia; sin ella choca con cualquier obstáculo, por bajo que sea. */
  height?: (distance: number) => number;
  agents: readonly NpcAgent[];
  rng?: () => number;
  /** La línea apunta de verdad arriba y abajo: solo da a quien cruza. */
  exact?: boolean;
  /** Radio del cuerpo de los NPC para el impacto. */
  targetRadius?: number;
}

export interface ShotPellet {
  part: BodyPart;
  angle: number;
  dx: number;
  dz: number;
  endX: number;
  endZ: number;
  /** Cota a la que acaba, si se conoce. */
  endY?: number;
  hitAgent: NpcAgent | null;
  hitWall: boolean;
  distance: number;
}

/** Daño según dónde acierta la bala: en la cabeza mata de un tiro, sea cual sea el arma. */
export const PART_HARM: Record<BodyPart, number> = { head: 100, torso: 1, legs: 0.55 };
/** Radio de la cabeza: lo que se desvíe más da en el hombro. */
export const HEAD_R = 0.16;
/** Cota a la que se apunta en cada parte de alguien de pie. */
export const PART_Y: Record<BodyPart, number> = { head: 1.6, torso: 1.15, legs: 0.5 };

/** Parte del cuerpo a esa altura, de 0 (los pies) a 1 (la coronilla). */
export const partAt = (share: number): BodyPart => (share > 0.82 ? 'head' : share < 0.46 ? 'legs' : 'torso');

/** Parte del daño con la que sale una bala de cada chapa o respaldo que cruza, y lo menos que le queda. */
export const PLATE_LEFT = 0.82;
export const PLATE_LEAST = 0.6;
/**
 * ¿Cruza una bala esa pieza de un coche? La chapa, las puertas, el maletero y los
 * asientos, sí; el bloque del motor (delante y abajo) y las ruedas, no. `at`, en los ejes del coche.
 */
export const pierces = (tyre: number, at: { y: number; z: number }): boolean => tyre < 0 && !(at.z > 0.85 && at.y < 1);

export interface ShotOutcome {
  /** Dónde ha dado a cada uno; la cabeza cuenta aunque otro perdigón dé más abajo. */
  partByAgent: Map<NpcAgent, BodyPart>;
  pellets: ShotPellet[];
  damageByAgent: Map<NpcAgent, number>;
  hitCount: number;
}

/** Boca de un arma encarada y pecho al que se apunta, en metros sobre el suelo. */
export const GUN_M = 1.35;
export const CHEST_M = 1.15;

/** Línea recta de la cota `from` a la cota `to`, a `reach` metros; más allá sigue igual. */
export const shotLine = (from: number, to: number, reach: number) => (distance: number): number => from + ((to - from) * distance) / Math.max(2, reach);

/** Zancada al seguir una bala por donde no hay nada alrededor. */
const STRIDE_M = 0.75;

/**
 * Distancia al primer obstáculo del mundo que corta la línea; `height` da su cota a cada distancia. Con `shot`, los
 * cristales no la paran. Si lo que corta está antes de `enough`, no se afina: a quien solo pregunta si hay tiro le da igual dónde.
 */
export function firstWallDistance(
  place: Pick<CollisionWorld, 'collide' | 'paneAt' | 'along'> & Partial<Pick<CollisionWorld, 'groundAt'>>,
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxRange: number,
  floor: number,
  height?: (distance: number) => number,
  shot = false,
  enough = 0,
): number {
  const world: Pick<CollisionWorld, 'collide' | 'paneAt'> & Partial<Pick<CollisionWorld, 'groundAt'>> = place.along?.(ox, oz, dx, dz, maxRange, STRIDE_M + 0.06) ?? place;
  const blocks = (d: number): boolean => {
    const [x, z, y] = [ox + dx * d, oz + dz * d, height?.(d)];
    // En la calle la línea también acaba en el suelo: en una cuesta, no lo atraviesa.
    if (shot && y !== undefined && floor === 0 && world.groundAt && y < from(y + 0.3, () => world.groundAt!(x, z)) - 0.02) return true;
    return world.collide(x, z, 0.05, floor, y) && !(shot && y !== undefined && world.paneAt?.(x, z, floor, y));
  };
  const step = 0.15;
  for (let d = step; d < maxRange; d += step) {
    // Donde no hay nada cerca se avanza a zancadas: en campo abierto son casi todas.
    let free = d - step;
    while (d + STRIDE_M < maxRange && !world.collide(ox + dx * d, oz + dz * d, STRIDE_M + 0.06, floor) && !blocks(d)) {
      free = d;
      d += STRIDE_M;
    }
    if (!blocks(d)) continue;
    if (d < enough) return d;
    // Afina el punto de impacto entre el último sitio libre y este.
    let hit = d;
    for (let i = 0; i < 8; i += 1) {
      const middle = (free + hit) / 2;
      if (blocks(middle)) hit = middle;
      else free = middle;
    }
    return hit;
  }
  return maxRange;
}

/** Intersección rayo-círculo en el plano XZ; devuelve la distancia o null. */
export function rayCircleT(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  cx: number,
  cz: number,
  radius: number,
): number | null {
  const fx = cx - ox;
  const fz = cz - oz;
  const along = fx * dx + fz * dz;
  if (along < 0) return null;
  const perpSq = fx * fx + fz * fz - along * along;
  const rSq = radius * radius;
  if (perpSq > rSq) return null;
  return Math.max(0, along - Math.sqrt(rSq - perpSq));
}

/**
 * Resuelve un disparo completo (perdigones incluidos): cada proyectil se para
 * en el primer NPC vivo de su misma planta o en el primer muro del mundo.
 */
export function resolveShot(options: ShotOptions): ShotOutcome {
  const rng = options.rng ?? Math.random;
  const len = Math.hypot(options.dirX, options.dirZ) || 1;
  const dirX = options.dirX / len;
  const dirZ = options.dirZ / len;
  const targetRadius = options.targetRadius ?? 0.3;
  const pellets: ShotPellet[] = [];
  const damageByAgent = new Map<NpcAgent, number>();
  const partByAgent = new Map<NpcAgent, BodyPart>();
  let hitCount = 0;

  for (let i = 0; i < options.pellets; i += 1) {
    const angle = options.spreadRad > 0 ? (rng() * 2 - 1) * options.spreadRad : 0;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const dx = dirX * cos - dirZ * sin;
    const dz = dirX * sin + dirZ * cos;
    const wallDist = firstWallDistance(options.world, options.ox, options.oz, dx, dz, options.range, options.floor, options.height, true);
    let hitAgent: NpcAgent | null = null;
    let bestT = wallDist;
    for (const agent of options.agents) {
      if (!agent.active || !agent.alive || agent.floor !== options.floor) continue;
      const aimed = options.aimed?.agent === agent ? options.aimed : null;
      const t = rayCircleT(options.ox, options.oz, dx, dz, aimed?.x ?? agent.x, aimed?.z ?? agent.z, targetRadius);
      // A quien queda muy por encima o muy por debajo de la línea no le da.
      const over = options.height && t !== null ? options.height(t) - agent.y : 1;
      if (t !== null && t < bestT && over > (options.exact ? -0.15 : -0.8) && over < (!options.exact ? 2.6 : options.tall && !aimed ? options.tall(agent) + 0.05 : 1.95)) {
        bestT = t;
        hitAgent = agent;
      }
    }
    const hitWall = hitAgent === null && bestT < options.range;
    let part: BodyPart = 'torso';
    if (hitAgent && options.aimed?.agent === hitAgent) {
      // Un tiro desviado a la altura de la cabeza da en el hombro.
      const off = Math.abs(((options.aimed.x ?? hitAgent.x) - options.ox) * dz - ((options.aimed.z ?? hitAgent.z) - options.oz) * dx);
      part = options.aimed.part === 'head' && off > HEAD_R ? 'torso' : options.aimed.part;
    } else if (hitAgent && options.exact && options.height && !hitAgent.seat && hitAgent.down <= 0 && hitAgent.base !== 'sit') {
      // La bala que se escapa hacia otro cuenta por la altura a la que le llega.
      part = partAt((options.height(bestT) - hitAgent.y) / (options.tall?.(hitAgent) ?? 1.78));
      if (part === 'head' && Math.abs((hitAgent.x - options.ox) * dz - (hitAgent.z - options.oz) * dx) > HEAD_R) part = 'torso';
    }
    pellets.push({
      angle,
      dx,
      dz,
      endX: options.ox + dx * bestT,
      endZ: options.oz + dz * bestT,
      endY: options.height?.(bestT),
      hitAgent,
      part,
      hitWall,
      distance: bestT,
    });
    if (hitAgent) {
      hitCount += 1;
      damageByAgent.set(hitAgent, (damageByAgent.get(hitAgent) ?? 0) + options.damage * PART_HARM[part]);
      if (part === 'head' || !partByAgent.has(hitAgent)) partByAgent.set(hitAgent, part);
    }
  }

  return { pellets, damageByAgent, partByAgent, hitCount };
}

/** Objetivo cuerpo a cuerpo más cercano dentro del cono de golpe. */
export function findMeleeTarget(
  agents: readonly NpcAgent[],
  px: number,
  pz: number,
  dirX: number,
  dirZ: number,
  range: number,
  floor: number,
  coneCos = 0.35,
): NpcAgent | null {
  const len = Math.hypot(dirX, dirZ) || 1;
  const dx = dirX / len;
  const dz = dirZ / len;
  let target: NpcAgent | null = null;
  let best = Number.POSITIVE_INFINITY;
  for (const agent of agents) {
    if (!agent.active || !agent.alive || agent.floor !== floor) continue;
    const ax = agent.x - px;
    const az = agent.z - pz;
    const dist = Math.hypot(ax, az);
    // Entre el asiento y las rodillas, a quien está sentado se le pega desde algo más lejos.
    if (dist > range + (agent.base === 'sit' || agent.seat ? 0.6 : 0.25) || dist >= best) continue;
    const facing = dist < 0.45 ? 1 : (ax * dx + az * dz) / dist;
    if (facing < coneCos) continue;
    target = agent;
    best = dist;
  }
  return target;
}

/** Pulso al apuntar, de 0 (recién encarada, corriendo o tras el retroceso) a 1 (firme). */
export function steadied(steady: number, dt: number, aiming: boolean, speed: number): number {
  const goal = aiming ? Math.max(0.5, 1 - speed * 0.12) : 0;
  const rate = goal > steady ? 4 : 5;
  return steady + Math.sign(goal - steady) * Math.min(Math.abs(goal - steady), rate * dt);
}

/** Pulso que cuesta cada disparo: en una ráfaga la mira se abre, pero no se pierde. */
export const jolt = (steady: number, kick: number): number => Math.max(0, steady - 0.05 - kick * 0.09);

/** Dispersión que tendría un disparo ahora mismo. */
export function spreadNow(weapon: WeaponDef, steady: number): number {
  return weapon.spreadRad + (weapon.aimSpreadRad - weapon.spreadRad) * steady;
}

/** Parte de los disparos que daría a alguien de `radius` metros a esa distancia. */
export function hitChance(spreadRad: number, distance: number, radius = 0.3): number {
  if (spreadRad <= 0 || distance <= radius) return 1;
  return Math.min(1, Math.asin(radius / distance) / spreadRad);
}
