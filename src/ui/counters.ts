import type { Wallet } from '../game/economy';
import { CAR_MODELS, isBike } from '../game/carModels';
import { dressedIn, GARMENTS, groomed, HAIRCUTS, OPTIONAL_SLOTS, wears, type Garment, type HairCut, type Slot } from '../game/style';
import { ARMOUR, BRAKES, CARS_ON_SALE, ENGINE, fitsBike, fitted, GRIPS, repairPrice, resale, UPGRADES, type CarOnSale, type Tuning, type Upgrade } from '../game/tuning';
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

export interface Workshop {
  car: Vehicle;
  /** Preparación pagada. */
  tuning: Tuning;
  /** El coche queda así: pasa a ser su estado normal. */
  keep(tuning: Tuning): void;
  /** ¿Tiene golpes o cristales rotos, aunque el motor vaya bien? */
  marked(): boolean;
  repair(): void;
}

function upgradeOffer(up: Upgrade, shop: Workshop, wallet: Wallet, stats: boolean): Offer {
  const on = fitted(shop.tuning, up.set);
  const next = { ...shop.tuning, ...up.set };
  return {
    id: up.id, name: up.name, image: icon(up.icon === 'paint' && isBike(shop.car.kind) ? 'moto' : up.icon, up.color), price: up.price, text: up.text, verb: up.price === 0 ? 'Dejarlo así' : 'Montar',
    ...(stats ? { stats: carStats(shop.car.kind, next) } : {}),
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

export function garageTabs(shop: Workshop, wallet: Wallet): ShopTab[] {
  return [
    ...UPGRADES.map(({ title, items }): ShopTab => ({ title, empty: '', offers: () => items.filter((up) => !shop.car.model.bike || fitsBike(up)).map((up) => upgradeOffer(up, shop, wallet, title === 'Mecánica')) })),
    {
      title: 'Reparar', empty: 'Está como nuevo: no hay nada que arreglar.',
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

export interface OwnCar {
  car: Vehicle;
  name: string;
  /** Lo que costó; el primero no se vende. */
  price: number;
  /** Plaza a la que vuelve si queda siniestrado. */
  home: { x: number; z: number; heading: number };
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
  image(id: string): string;
}

export function dealerTabs(room: Showroom, wallet: Wallet): ShopTab[] {
  return [
    {
      title: 'Comprar', empty: '',
      offers: () => (room.sales ?? CARS_ON_SALE).map((sale) => {
        const full = room.full();
        return {
          id: sale.id, name: sale.name, image: room.image(sale.id), price: sale.price, text: sale.text, verb: 'Comprar', stats: carStats(sale.kind, sale.tuning),
          ...short(wallet, sale.price), ...(full ? { blocked: full } : {}),
          preview: () => room.preview(sale),
          run() {
            wallet.spend(sale.price);
            room.deliver(sale);
            return `${sale.name}: tuyo. Te espera aparcado en la calle; lo tienes marcado en el mapa.`;
          },
        };
      }),
    },
    {
      title: 'Vender', empty: 'Solo recompramos coches comprados aquí, y no tienes ninguno.',
      offers: () => room.own().filter((o) => o.price > 0).map((own, i) => {
        const tuning = own.car.tuning!;
        const price = resale(own.price, tuning, own.car.health);
        return {
          id: `venta-${i}`, name: own.name, image: icon(isBike(own.car.kind) ? 'moto' : 'paint', tuning.paint), price, verb: 'Vender', text: 'Pagamos la mitad de lo que costó, y algo más por lo que le hayas puesto.', stats: carStats(own.car.kind, tuning),
          ...(own.car.wrecked || own.car.fuse >= 0 ? { blocked: 'Así no lo queremos' } : {}),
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
