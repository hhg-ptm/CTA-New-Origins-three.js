import type { Wallet } from '../game/economy';
import { CAR_MODELS, isBike, type CarKind } from '../game/carModels';
import { dressedIn, GARMENTS, groomed, HAIRCUTS, OPTIONAL_SLOTS, wears, type Garment, type HairCut, type Slot } from '../game/style';
import { ARMOUR, BRAKES, CARS_ON_SALE, ENGINE, fits, fitted, GRIPS, repairPrice, resale, UPGRADES, type CarOnSale, type Tuning, type Upgrade } from '../game/tuning';
import { TOP_MS, type Vehicle } from '../game/vehicle';
import type { Outfit } from '../render/outfit';
import { icon } from './icons';
import type { Offer, ShopTab, Stat } from './shop';

const short = (wallet: Wallet, price: number): { blocked?: string } => (wallet.canAfford(price) ? {} : { blocked: 'No te llega' });

/** Lo que el jugador lleva puesto y lo que tiene en el armario. */
export interface Closet {
  outfit: Outfit;
  readonly owned: Set<string>;
  /** Enseña un conjunto sin que quede puesto. */
  show(outfit: Outfit): void;
}

// ------------------------------------------------------------------- ropa

function garmentOffer(g: Garment, closet: Closet, wallet: Wallet): Offer {
  const owned = closet.owned.has(g.id);
  const worn = owned && wears(closet.outfit, g.wear);
  const optional = OPTIONAL_SLOTS.includes(g.slot);
  const next = dressedIn(closet.outfit, g.slot, worn && optional ? null : g);
  return {
    id: g.id, name: g.name, image: icon(g.icon, g.color), price: owned ? 0 : g.price, text: g.text,
    verb: worn ? 'Quitártelo' : owned ? 'Ponértelo' : 'Comprar y ponértelo',
    ...(owned ? { tag: worn ? 'Puesto' : 'Tuyo' } : short(wallet, g.price)),
    ...(worn && !optional ? { blocked: 'Ya lo llevas puesto' } : {}),
    preview: () => closet.show(worn ? closet.outfit : next),
    run() {
      if (!owned) {
        wallet.spend(g.price);
        closet.owned.add(g.id);
      }
      closet.outfit = next;
      closet.show(next);
      return worn ? `Te quitas: ${g.name.toLowerCase()}.` : owned ? `Te pones: ${g.name.toLowerCase()}.` : `${g.name}: te lo llevas puesto.`;
    },
  };
}

export function clothesTabs(closet: Closet, wallet: Wallet): ShopTab[] {
  const tab = (title: string, slots: readonly Slot[]): ShopTab => ({
    title, empty: '', offers: () => GARMENTS.filter((g) => slots.includes(g.slot)).map((g) => garmentOffer(g, closet, wallet)),
  });
  return [tab('Arriba', ['top']), tab('Abajo', ['bottom']), tab('Calzado', ['shoes']), tab('Complementos', OPTIONAL_SLOTS)];
}

export interface Swimsuit {
  readonly on: boolean;
  readonly color: number;
  look(): Outfit;
  wear(on: boolean): void;
}

/** El armario de casa: lo que ya es suyo, sin nada en venta. */
export function wardrobeTabs(closet: Closet, wallet: Wallet, swimsuit: Swimsuit): ShopTab[] {
  const bath = (): Offer => ({
    id: 'banador', name: 'Bañador', image: icon('shorts', swimsuit.color), price: 0, text: 'Para la piscina de casa. Al salir a la calle vuelves a lo que llevabas.',
    verb: swimsuit.on ? 'Quitártelo' : 'Ponértelo', tag: swimsuit.on ? 'Puesto' : 'Tuyo',
    preview: () => closet.show(swimsuit.look()),
    run() {
      swimsuit.wear(!swimsuit.on);
      return swimsuit.on ? 'Te pones el bañador.' : 'Te quitas el bañador.';
    },
  });
  return [
    ...clothesTabs(closet, wallet).map((tab) => ({ ...tab, empty: 'No tienes nada de esto todavía.', offers: () => tab.offers().filter((o) => closet.owned.has(o.id)) })),
    { title: 'Baño', empty: '', offers: () => [bath()] },
  ];
}

// -------------------------------------------------------------- peluquería

function cutOffer(cut: HairCut, closet: Closet, wallet: Wallet): Offer {
  const next = groomed(closet.outfit, cut);
  const worn = cut.part === 'beard' && cut.wear.beard === false ? !closet.outfit.beard : wears(closet.outfit, cut.wear);
  // Los dibujos de pelo y barba van del color que lleva.
  const color = cut.part === 'dye' || cut.icon === 'bald' || cut.icon === 'razor' ? cut.color : closet.outfit.hair;
  return {
    id: cut.id, name: cut.name, image: icon(cut.icon, color), price: cut.price, text: cut.text, verb: 'Hacértelo',
    ...(worn ? { tag: 'Lo llevas', blocked: 'Ya lo llevas así' } : short(wallet, cut.price)),
    preview: () => closet.show(next),
    run() {
      wallet.spend(cut.price);
      closet.outfit = next;
      closet.show(next);
      return `${cut.name}: listo.`;
    },
  };
}

export function barberTabs(closet: Closet, wallet: Wallet): ShopTab[] {
  const tab = (title: string, part: HairCut['part']): ShopTab => ({ title, empty: '', offers: () => HAIRCUTS.filter((c) => c.part === part).map((c) => cutOffer(c, closet, wallet)) });
  return [tab('Peinado', 'style'), tab('Tinte', 'dye'), tab('Barba', 'beard')];
}

// ------------------------------------------------------------------ coches

/** Punta en km/h pisando a fondo. */
const topSpeed = (kind: Vehicle['kind'], t: Tuning): number => TOP_MS * 3.6 * CAR_MODELS[kind].top * ENGINE[t.engine]!.top;

export function carStats(kind: Vehicle['kind'], t: Tuning): Stat[] {
  const { pull, tough } = CAR_MODELS[kind];
  const push = pull * ENGINE[t.engine]!.pull;
  const hard = tough * ARMOUR[t.armour]!;
  const times = (v: number): string => `× ${v.toFixed(2).replace('.', ',')}`;
  return [
    { label: 'Velocidad', value: Math.min(1, topSpeed(kind, t) / 268), text: `${Math.round(topSpeed(kind, t))} km/h` },
    { label: 'Empuje', value: Math.min(1, push / 3), text: times(push) },
    { label: 'Frenada', value: BRAKES[t.brakes]! / 1.65, text: times(BRAKES[t.brakes]!) },
    { label: 'Agarre', value: (GRIPS[t.tyres]! - 0.6) / 0.6, text: t.tyres === 2 ? 'Antibalas' : times(GRIPS[t.tyres]!) },
    { label: 'Dureza', value: hard / 5.8, text: times(hard) },
  ];
}

/** Las secciones que cambian cómo va el coche enseñan sus números, con lo que se gana. */
const DRIVEN: ReadonlySet<string> = new Set(['engine', 'brakes', 'tyres', 'armour']);
const SWATCHED: ReadonlySet<string> = new Set(['paint', 'rim', 'caliper', 'glow', 'smoke']);

export type CarAngle = 'front' | 'rear' | 'side' | 'wheel';

export interface Workshop {
  look?(from: CarAngle): void;
  car: Vehicle;
  /** Preparación pagada. */
  tuning: Tuning;
  /** El coche queda así: pasa a ser su estado normal. */
  keep(tuning: Tuning): void;
  /** ¿Tiene golpes o cristales rotos, aunque el motor vaya bien? */
  marked(): boolean;
  repair(): void;
}

function upgradeOffer(up: Upgrade, shop: Workshop, wallet: Wallet): Offer {
  const parts = Object.keys(up.set);
  const before = carStats(shop.car.kind, shop.tuning);
  const on = fitted(shop.tuning, up.set);
  const next = { ...shop.tuning, ...up.set };
  return {
    id: up.id, name: up.name, image: icon(up.icon === 'paint' && isBike(shop.car.kind) ? 'moto' : up.icon, up.color), price: up.price, text: up.text, verb: up.price === 0 ? 'Dejarlo así' : 'Montar',
    ...(parts.some((k) => DRIVEN.has(k)) ? { stats: carStats(shop.car.kind, next).map((s, i) => ({ ...s, was: before[i]!.value })) } : {}),
    ...(parts.some((k) => SWATCHED.has(k)) && !(up.price === 0 && up.set.paint === undefined) ? { swatch: up.second === undefined ? [up.color] : [up.color, up.second] } : {}),
    ...(on ? { tag: 'Puesto', blocked: 'Ya lo lleva' } : short(wallet, up.price)),
    preview: () => shop.car.tune(next),
    run() {
      wallet.spend(up.price);
      shop.tuning = next;
      shop.keep(next);
      return `${up.name}: montado.`;
    },
  };
}

/** Desde dónde se mira el coche en cada sección; en las demás, de tres cuartos. */
const ANGLES: Record<string, CarAngle> = { Escape: 'rear', Alerón: 'rear', Llantas: 'wheel', 'Pinzas de freno': 'wheel', Neumáticos: 'wheel', Frenos: 'wheel', Lunas: 'side', Vinilos: 'side' };
/** «Llantas negras», dentro de Llantas, se queda en «Negras». */
const brief = (name: string): string => name.replace(/^(Llantas|Pinzas|Lunas|Humo|Motor|Frenos|Neumáticos|Escape|Luz) /, '').replace(/^./, (c) => c.toUpperCase());

export function garageTabs(shop: Workshop, wallet: Wallet): ShopTab[] {
  return [
    ...UPGRADES.flatMap(({ title, items }): ShopTab[] => {
      const suited = items.filter((up) => fits(shop.car.kind, up));
      if (suited.length === 0) return [];
      return [{ title, empty: '', brief: () => brief(suited.find((up) => fitted(shop.tuning, up.set) && (up.price > 0 || suited.every((o) => o === up || !fitted(shop.tuning, o.set)) || up.set.exhaust === null))?.name ?? ''),
        enter: () => shop.look?.(ANGLES[title] ?? 'front'), offers: () => suited.map((up) => upgradeOffer(up, shop, wallet)) }];
    }),
    {
      title: 'Reparar', brief: () => (shop.car.health > 99.5 && !shop.car.flat.some(Boolean) && !shop.marked() ? 'Como nuevo' : `Al ${Math.round(shop.car.health)} %`), empty: 'Está como nuevo: no hay nada que arreglar.',
      offers() {
        const flats = shop.car.flat.filter(Boolean).length;
        if (shop.car.health > 99.5 && flats === 0 && !shop.marked()) return [];
        const price = Math.max(20, repairPrice(shop.car.health, flats));
        return [{
          id: 'reparar', name: 'Chapa, lunas y mecánica', image: icon('wrench', 0xc08a2e), price, verb: 'Reparar', ...short(wallet, price),
          text: flats > 0 ? `Todo, con ${flats === 1 ? 'una rueda nueva' : `${flats} ruedas nuevas`}.` : 'Abolladuras, cristales y lo que haga falta en el motor.',
          stats: [{ label: 'Estado', value: shop.car.health / 100, text: `${Math.round(shop.car.health)} %` }],
          run() {
            wallet.spend(price);
            shop.repair();
            return 'Como nuevo.';
          },
        }];
      },
    },
  ];
}

/** Lo que se ofrece por un vehículo robado antes de tocarle nada. */
export interface Claim {
  name: string;
  bike: boolean;
  colour: number;
  health: number;
  fee: number;
  plate: string;
  /** Por qué no se puede ahora, o `null`. Se vuelve a leer al cobrar. */
  readonly barred: string | null;
  /** Ya está pagado: pasa a ser del jugador. */
  take(fee: number): void;
}

export function claimTab(claim: Claim, wallet: Wallet): ShopTab {
  const { fee } = claim;
  return {
    title: 'Papeles', empty: '',
    offers: () => [{
      id: 'papeles', name: claim.name, image: icon(claim.bike ? 'moto' : 'paint', claim.colour), price: fee, verb: claim.bike ? 'Hacerla mía' : 'Hacerlo mío',
      text: `Matrícula ${claim.plate}, bastidor nuevo y papeles a tu nombre. Saldrá en tu móvil y en el mapa, y ya se podrá arreglar y tunear.`,
      ...short(wallet, fee), ...(claim.barred ? { blocked: claim.barred } : {}),
      stats: [{ label: 'Estado', value: claim.health / 100, text: `${Math.round(claim.health)} %` }],
      run() {
        // Nada cambia si en este momento ya no se puede o no se cobra.
        if (claim.barred) return claim.barred;
        if (!wallet.spend(fee)) return 'No te llega';
        claim.take(fee);
        return claim.bike ? 'Lista: ya es tuya.' : 'Listo: ya es tuyo.';
      },
    }],
  };
}

export interface OwnCar {
  car: Vehicle;
  name: string;
  /** Lo que costó; el primero no se vende. */
  price: number;
  /** Matrícula que le puso el taller, si era robado. */
  plate?: string;
  /** Plaza a la que vuelve si queda siniestrado. */
  home: { x: number; z: number; heading: number };
  /** Garaje del jugador en el que está guardado, si lo está. */
  lockup?: string;
}

export interface Showroom {
  /** Lo que se vende en este; si falta, de todo. */
  sales?: readonly CarOnSale[];
  own(): readonly OwnCar[];
  /** Por qué no se puede entregar otro, o `null`. */
  full(): string | null;
  preview(sale: CarOnSale): void;
  deliver(sale: CarOnSale): void;
  takeBack(own: OwnCar): void;
  /** Por qué no se puede vender todavía: guarda algo dentro. */
  loaded?(own: OwnCar): string | null;
  image(id: string): string;
  /** Lo que falta por pagar, si se dio una señal. */
  left?(sale: CarOnSale): number;
  /** Lo reservado desde el móvil que espera aquí. */
  kept?(): readonly CarOnSale[];
  /** Otra cosa que se puede hacer con él: probarlo o reservarlo. */
  also?(sale: CarOnSale): Offer['also'];
}

/** Pasillos del concesionario, en el orden en que se enseñan. */
const AISLES: readonly [string, ReadonlySet<CarKind>][] = [
  ['Deportivos', new Set<CarKind>(['novanta', 'vendaval', 'hypercar', 'turbo', 'albor-coupe', 'albor-cabrio', 'albor-gran', 'coupe', 'muscle'])],
  ['Lujo', new Set<CarKind>(['bastion', 'limousine', 'pimienta', 'grandtour'])],
  ['Todoterrenos', new Set<CarKind>(['halcon', 'umbra', 'yama', 'suv', 'pickup', 'offroad', 'encina'])],
  ['Clásicos', new Set<CarKind>(['centella', 'tora', 'classic', 'bubble', 'sixties'])],
  ['Furgonetas', new Set<CarKind>(['van', 'arroyo', 'tajo', 'romera'])],
];
const aisleOf = (kind: CarKind): string => (isBike(kind) ? 'Motos' : AISLES.find(([, kinds]) => kinds.has(kind))?.[0] ?? 'Turismos');

/** Coches a la venta, sin repartir. */
export function carOffers(room: Pick<Showroom, 'full' | 'preview' | 'deliver' | 'image' | 'left' | 'also'>, sales: readonly CarOnSale[], wallet: Wallet): Offer[] {
  return sales.map((sale) => {
    const full = room.full();
    const price = room.left?.(sale) ?? sale.price;
    const also = room.also?.(sale);
    return {
      id: sale.id, name: sale.name, image: room.image(sale.id), price, text: price < sale.price ? `${sale.text} Reservado: ya has pagado ${(sale.price - price).toLocaleString('es-ES')} €.` : sale.text,
      verb: 'Comprar', stats: carStats(sale.kind, sale.tuning), ...(also ? { also } : {}),
      ...short(wallet, price), ...(full ? { blocked: full } : {}),
      preview: () => room.preview(sale),
      run() {
        wallet.spend(price);
        room.deliver(sale);
        return `${sale.name}: tuyo. Te espera aparcado en la calle; lo tienes marcado en el mapa.`;
      },
    };
  });
}

/** Lo que hay a la venta, por pasillos y de más caro a más barato. */
export const aislesOf = (sales: readonly CarOnSale[]): (readonly [string, readonly CarOnSale[]])[] =>
  [...AISLES.map(([title]) => title), 'Turismos', 'Motos'].map((title) => [title, sales.filter((s) => aisleOf(s.kind) === title).sort((a, b) => b.price - a.price)] as const).filter(([, some]) => some.length > 0);

export function dealerTabs(room: Showroom, wallet: Wallet): ShopTab[] {
  const kept = room.kept?.() ?? [];
  return [
    ...(kept.length > 0 ? [{
      title: 'Lo que has reservado', brief: () => `${room.kept!().length}`, empty: 'Ya te lo has llevado.', offers: () => carOffers(room, room.kept!(), wallet).map((o) => ({ ...o, verb: 'Pagar el resto y llevártelo' })),
    }] : []),
    ...aislesOf(room.sales ?? CARS_ON_SALE).map(([title, some]): ShopTab => ({
      title, empty: '', brief: () => `desde ${some.at(-1)!.price.toLocaleString('es-ES')} €`, offers: () => carOffers(room, some, wallet),
    })),
    {
      title: 'Vender el tuyo', brief: () => '', empty: 'No tienes ninguno que podamos recomprarte.',
      offers: () => room.own().filter((o) => o.price > 0).map((own, i) => {
        const tuning = own.car.tuning!;
        const price = resale(own.price, tuning, own.car.health);
        const loaded = room.loaded?.(own);
        return {
          id: `venta-${i}`, name: own.name, image: icon(isBike(own.car.kind) ? 'moto' : 'paint', tuning.paint), price, verb: 'Vender', text: 'Pagamos la mitad de lo que costó, y algo más por lo que le hayas puesto.', stats: carStats(own.car.kind, tuning),
          ...(own.car.wrecked || own.car.fuse >= 0 ? { blocked: 'Así no lo queremos' } : loaded ? { blocked: loaded } : {}),
          run() {
            wallet.earn(price);
            room.takeBack(own);
            return `Vendido por ${price.toLocaleString('es-ES')} €.`;
          },
        };
      }),
    },
  ];
}
