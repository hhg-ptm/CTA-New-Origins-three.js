import type { Vec2 } from '../core/geom';
import type { Business } from '../empire/business';
import { GOODS, goodById, placeName, priceOf, type Site } from '../empire/catalog';
import { Empire, type EmpireNews } from '../empire/empire';
import type { Wallet } from '../game/economy';
import type { Inventory } from '../game/inventory';
import { UPGRADES } from '../empire/upgrades';
import { doorTab, lawTab, upgradesTab, type UpgradeHooks } from '../ui/upgradesScreen';
import { staffTab } from '../ui/staffScreen';
import { deskScreen, goodPicture, saleScreen, shelfScreen } from '../ui/premisesScreen';
import type { ShopSpec } from '../ui/shop';
import { inHall, toHall } from '../world/halls';
import { FEED_STEPS, STAGES, STOCK_STEPS, type PremisesLook } from '../world/premises/fittings';
import { dutiesOf, type Duty } from '../world/premises/layout';
import type { World } from '../world/world';
import type { HallDef } from '../world/zone';

/** Lo que el enlace pide al juego. */
export interface DeskGame {
  world: Pick<World, 'furnish'> & { zone: { readonly halls?: readonly HallDef[] | undefined } };
  wallet: Wallet;
  inventory: Inventory;
  show(spec: ShopSpec): void;
  closed(): void;
  tell(from: string, text: string): void;
  sound(what: 'cash' | 'box' | 'door'): void;
  /** La furgoneta de empresa: por qué no puede venir, y que la traigan. */
  vanBlock(): string | null;
  van(): void;
  /** Hay agentes dentro: aún no se cierra. */
  searching(site: string): boolean;
  /** Ha cambiado algo que da sombra. */
  relit(): void;
}

type Here = { site: Site; hall: HallDef; business: Business | undefined; duty: Duty | 'sale' };

const LOOK_S = 0.5;
/** A cuánto de la puerta se lee el cartel de «se vende». */
const SIGN_M = 2.6;

/** Cómo se ve un negocio por dentro. */
export function lookOf(b: Business): PremisesLook {
  const step = (have: number, most: number, steps: number): number => (have <= 0 || most <= 0 ? 0 : Math.max(1, Math.round((have / most) * steps)));
  const most = [...GOODS].sort((x, y) => b.stock[y.id] - b.stock[x.id])[0]!;
  return {
    owned: true, stock: step(b.stored, b.room, STOCK_STEPS), tint: b.stored > 0 ? most.tint : 0, feed: step(b.feed, b.feedRoom, FEED_STEPS),
    stage: b.batch < 0 ? 0 : Math.min(STAGES, 1 + Math.floor(b.progress * STAGES)), busy: b.work === 'working', levels: b.levels, sealed: b.sealed > 0, broken: b.broken > 0,
  };
}

/**
 * Único punto de contacto entre los negocios y el juego: lleva su tiempo, viste los locales y dice qué se puede hacer
 * donde está el jugador.
 */
export class PremisesDesk {
  readonly empire: Empire;
  private readonly halls = new Map<string, HallDef>();
  private lookIn = 0;

  constructor(sites: readonly Site[], private readonly game: DeskGame) {
    for (const hall of game.world.zone.halls ?? []) if (hall.site) this.halls.set(hall.site.id, hall);
    this.empire = new Empire(sites.filter((s) => this.halls.has(s.id)));
    this.empire.onNews = (news) => this.hear(news);
    this.empire.missions.equip(game.wallet, game.inventory);
  }

  hall(site: string): HallDef | undefined {
    return this.halls.get(site);
  }

  /** Punto de la acera ante la puerta. */
  door(site: string): Vec2 | null {
    const hall = this.halls.get(site);
    if (!hall) return null;
    const u = hall.door ?? 0;
    return { x: hall.x + Math.cos(hall.angle) * u + Math.sin(hall.angle) * 1.5, z: hall.z - Math.sin(hall.angle) * u + Math.cos(hall.angle) * 1.5 };
  }

  update(dt: number): void {
    this.empire.update(dt);
    this.lookIn -= dt;
    if (this.lookIn <= 0) this.dress();
  }

  /** Pone los locales como están. Los que no han cambiado no cuestan nada. */
  dress(): void {
    this.lookIn = LOOK_S;
    let changed = false;
    for (const [id, hall] of this.halls) {
      const business = this.empire.of(id);
      if (business) changed = this.game.world.furnish(hall, business.sealed > 0 && this.game.searching(id) ? { ...lookOf(business), sealed: false } : lookOf(business)) || changed;
      else if (this.lent.delete(id)) changed = this.game.world.furnish(hall, null) || changed;
      if (business) this.lent.add(id);
    }
    if (changed) this.game.relit();
  }

  /** Los que ya se han vestido, para vaciarlos si al cargar otra partida no son suyos. */
  private readonly lent = new Set<string>();

  private here(x: number, z: number): Here | null {
    for (const site of this.empire.sites) {
      const hall = this.halls.get(site.id)!;
      if (Math.abs(hall.x - x) > 32 || Math.abs(hall.z - z) > 32) continue;
      const business = this.empire.of(site.id);
      const p = toHall(hall, x, z);
      if (!business) {
        if (p.z > 0 && p.z < SIGN_M && Math.abs(p.x - (hall.door ?? 0)) < (hall.gate ?? 3) / 2 + 0.6) return { site, hall, business, duty: 'sale' };
        continue;
      }
      if (!inHall(hall, x, z)) continue;
      const near = dutiesOf(site.kind, hall).map((o) => ({ o, far: Math.hypot(o.x - p.x, o.duty === 'stock' ? Math.max(0, Math.abs(o.z - p.z) - o.reach + 0.6) : o.z - p.z) })).filter(({ o, far }) => far < (o.duty === 'stock' ? 0.8 : o.reach)).sort((a, b) => a.far - b.far)[0];
      if (near) return { site, hall, business, duty: near.o.duty };
    }
    return null;
  }

  prompt(x: number, z: number): string | null {
    const here = this.here(x, z);
    if (!here) return null;
    return { sale: `Local en venta · ${priceOf(here.site).toLocaleString('es-ES')} €`, desk: 'Usar el ordenador', stock: 'Abrir la estantería', feed: `Ver el material · ${here.business?.feed ?? 0}` }[here.duty];
  }

  /** Atiende la tecla de usar; devuelve si aquí había algo que hacer. */
  interact(x: number, z: number): boolean {
    const here = this.here(x, z);
    if (!here) return false;
    if (here.duty === 'sale') this.offer(here.site);
    else if (here.duty === 'stock') this.shelf(here.business!);
    else this.computer(here.business!);
    return true;
  }

  private offer(site: Site): void {
    const { game, empire } = this;
    game.show(saleScreen(site, empire.refusal(site, game.wallet), {
      money: () => game.wallet.balance, close: game.closed,
      buy: () => {
        game.wallet.concept = `Local · ${placeName(site)}`;
        const business = empire.buy(site, game.wallet);
        game.wallet.concept = '';
        if (!business) return 'No ha podido ser.';
        game.sound('cash');
        this.dress();
        // El cartel ya no dice lo mismo: se vuelve a la calle, con la puerta abierta.
        game.closed();
        return 'Es tuyo. La llave, debajo del felpudo.';
      },
    }));
  }

  private computer(b: Business): void {
    const { game, empire } = this;
    const pay = (concept: string, run: () => string): string => {
      game.wallet.concept = `${concept} · ${b.type.name}`;
      const said = run();
      game.wallet.concept = '';
      game.sound('cash');
      this.dress();
      return said;
    };
    const better: UpgradeHooks = {
      wallet: game.wallet, vanBlock: game.vanBlock,
      improve: (id) => pay(UPGRADES[id].name, () => {
        if (!empire.improve(b, id, game.wallet)) return 'No ha podido ser.';
        if (id === 'furgoneta') game.van();
        return id === 'furgoneta' ? 'Comprada. Te la acercan en un momento.' : 'Hecho. Ya se nota.';
      }),
      advise: () => pay('Abogada', () => (!empire.law.lawyerBusy(b) && game.wallet.spend(empire.law.lawyerPrice(b)) && empire.law.advise(b) ? 'Ya está hablado.' : 'Ahora no puede hacer nada.')),
    };
    game.show(deskScreen(b, {
      money: () => game.wallet.balance, close: () => { this.dress(); game.closed(); },
      supply: (qty) => pay('Material', () => (empire.supply(b, qty, game.wallet) > 0 ? 'Pedido. En un minuto lo tienes en la entrada.' : 'No ha podido ser.')),
      deposit: (n) => pay('A la caja', () => {
        if (!game.wallet.spend(n)) return 'No te llega.';
        b.deposit(n);
        return b.debt > 0 ? 'Algo es algo, pero aún se debe.' : 'En la caja.';
      }),
      withdraw: () => pay('De la caja', () => {
        game.wallet.earn(b.withdraw());
        return 'Al bolsillo.';
      }),
    }, empire, [...(b.broken > 0 ? [doorTab(empire, b, { wallet: game.wallet, repair: () => pay('Cerrajero', () => (empire.repair(b, game.wallet) ? 'Como nueva.' : 'No te llega.')) })] : []), staffTab(empire, b, {
      money: () => game.wallet.balance,
      hire: (who, role, to) => pay('Adelanto', () => (empire.trade.hire(who, role, b.site.id, game.wallet, to) ? 'sí' : '')) !== '',
    }), upgradesTab(empire, b, better), lawTab(empire, b, better)]));
  }

  private shelf(b: Business): void {
    const { game } = this;
    const { inventory } = game;
    game.show(shelfScreen(b, {
      stored: () => GOODS.filter((g) => b.stock[g.id] > 0).map((item) => ({ item, qty: b.stock[item.id] })),
      carried: () => inventory.items().filter((s) => s.item.category === 'goods'),
      space: () => b.space, pocket: (item) => inventory.room(item), has: (id) => inventory.count(id) > 0, image: goodPicture,
      lies: (item) => `${goodById(item.id)?.text ?? ''} Te caben ${inventory.room(item)} más encima.`,
      note: () => `Quedan ${b.space} huecos en el local.`,
      store: (id, most) => {
        const good = goodById(id);
        const qty = Math.min(inventory.count(id), most, b.space);
        if (!good || qty <= 0 || !inventory.remove(id, qty)) return 'No cabe.';
        b.put(good.id, qty);
        game.sound('box');
        this.dress();
        return `Dejas ${qty}.`;
      },
      take: (slot, most) => {
        const good = goodById(slot.item.id);
        const qty = good ? Math.min(b.stock[good.id], most, inventory.room(good)) : 0;
        if (!good || qty <= 0 || !inventory.add(good, qty)) return 'No te cabe.';
        b.take(good.id, qty);
        game.sound('box');
        this.dress();
        return `Coges ${qty}.`;
      },
    }, { money: () => game.wallet.balance, close: game.closed }));
  }

  private hear(news: EmpireNews): void {
    const { tell } = this.game;
    const { type, site } = news.business;
    const place = `${type.name}, ${placeName(site)}`;
    if (news.what === 'bought') tell('Gestoría Encina', `Ya está a tu nombre: ${place}. Deja dinero en la caja: cada jornada se cobran ${type.upkeep} €.`);
    else if (news.what === 'arrived') tell('Repartos Tajo', `${place}: entregadas ${news.qty} unidades de ${type.feed?.name.toLowerCase() ?? 'material'}.`);
    else if (news.what === 'stopped') {
      const why = { full: 'no cabe nada más en el almacén', feed: 'se ha acabado el material', input: 'se ha acabado la hierba', debt: 'hay recibos sin pagar' }[news.why as 'full' | 'feed' | 'input' | 'debt'];
      if (why) tell('Gestoría Encina', `${place}: parado, ${why}.`);
    }
  }
}
