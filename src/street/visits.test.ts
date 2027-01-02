import { beforeEach, describe, expect, it } from 'vitest';
import type { Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import { goodById } from '../empire/catalog';
import { Empire } from '../empire/empire';
import { Flats, shellOf } from '../flats/flats';
import { LISTINGS } from '../flats/listings';
import { threshold } from '../flats/plan';
import { restsOf } from '../flats/rests';
import { Wallet } from '../game/economy';
import { Inventory } from '../game/inventory';
import { roomFor } from '../game/loadout';
import type { Mind, Presence } from '../game/mind';
import { Visits, type VisitsGame } from './visits';

const DT = 1 / 20;
const WHO = 20_500;

/** Un piso de verdad y un vecino que anda en línea recta hacia donde le digan. */
function home(friends: number[] = [WHO], rnd = mulberry32(2)) {
  const listing = LISTINGS[0]!;
  const shell = shellOf(listing);
  const flats = new Flats();
  flats.buy(listing, () => true);
  const { items } = flats.decorOf(listing);
  const loft = { shell, y: 12, angle: 0, toWorld: (x: number, z: number): Vec2 => ({ x, z }), toPlan: (x: number, z: number): Vec2 => ({ x, z }) };
  const desk = {
    here: listing, mine: true, busy: false, interior: { loft }, chairs: restsOf(shell, items).filter((r) => r.use === 'sofa' || r.use === 'seat'),
    furniture: items, toDoor: () => 0.5, taken: null as Vec2 | null, flats,
  };
  let guest: Mind | null = null;
  const favours: number[] = [];
  const notes: string[] = [];
  const empire = new Empire([], mulberry32(4));
  const inventory = new Inventory(roomFor);
  const wallet = new Wallet(0);
  const p: Presence = { x: 1, z: 1, floor: 9, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12 };
  const state = { occupied: false, free: true };
  const visits = new Visits({
    desk: desk as unknown as VisitsGame['desk'], trade: empire.trade, wallet, inventory,
    crowd: {
      friends: () => friends, lost: () => false, ailing: () => false, favour: (who: number) => void favours.push(who),
      usher: (who: number, at: Vec2) => (state.free ? (guest = { act: 'deal', self: { who, ...at, y: 0, face: 0, alive: true } } as unknown as Mind) : null),
      dismiss: () => void (guest = null), guest: () => guest,
    } as unknown as VisitsGame['crowd'],
    engaged: () => false, occupied: () => state.occupied, note: (t) => void notes.push(t), sound() {}, rnd,
  });
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += DT) {
      visits.update(DT, p);
      if (!guest) continue;
      const a = guest.self;
      a.goal = undefined;
      visits.perform(guest, p, DT);
      if (!guest || !a.goal) continue;
      const { x, z, speed } = a.goal as Vec2 & { speed: number };
      const far = Math.hypot(x - a.x, z - a.z);
      const step = Math.min(far, speed * DT);
      if (far > 0) Object.assign(a, { x: a.x + ((x - a.x) / far) * step, z: a.z + ((z - a.z) / far) * step });
    }
  };
  /** Se pone al lado de la visita. */
  const near = (): void => void Object.assign(p, { x: guest!.self.x + 1, z: guest!.self.z });
  return { visits, run, near, p, state, desk, flats, empire, inventory, wallet, favours, notes, listing, guest: () => guest };
}

describe('Visitas en casa', () => {
  let h: ReturnType<typeof home>;
  beforeEach(() => { h = home(); });

  it('un vecino con trato llama, entra por la puerta, se sienta, charla y se va', () => {
    h.run(26);
    expect(h.visits.prompt(h.p)).toMatch(/^Abrir a /);
    expect(h.guest()).toBeNull();
    h.visits.interact(h.p);
    const door = threshold(h.listing.plan, 0.5);
    expect(Math.hypot(h.guest()!.self.x - door.x, h.guest()!.self.z - door.z)).toBeLessThan(0.01);
    expect(h.guest()!.self.y).toBe(12);
    h.run(15);
    expect(h.guest()!.self.base).toBe('sit');
    expect(h.desk.taken).not.toBeNull();
    h.near();
    expect(h.visits.prompt(h.p)).toMatch(/^Hablar con /);
    h.visits.interact(h.p);
    h.visits.answer(0);
    h.visits.answer(0);
    expect(h.favours).toEqual([WHO]);
    h.visits.answer(h.visits.card!.replies.length - 1);
    h.run(15);
    expect(h.guest()).toBeNull();
    expect(h.desk.taken).toBeNull();
    expect(h.flats.lull).toBeGreaterThan(800);
    h.run(60);
    expect(h.visits.prompt(h.p)).toBeNull();
  });

  it('si no se abre, se cansa; si no acude nadie, no pasa nada', () => {
    h.run(26);
    h.run(31);
    expect(h.visits.prompt(h.p)).toBeNull();
    expect(h.flats.lull).toBeGreaterThan(300);
    h = home();
    h.state.free = false;
    h.run(26);
    h.visits.interact(h.p);
    h.run(5);
    expect(h.visits.prompt(h.p)).toBeNull();
  });

  it('no viene nadie sin amigos, de madrugada ni con la policía detrás', () => {
    const alone = home([]);
    alone.run(60);
    expect(alone.visits.prompt(alone.p)).toBeNull();
    h.p.hour = 3;
    h.run(60);
    expect(h.visits.prompt(h.p)).toBeNull();
    h.p.hour = 12;
    h.state.occupied = true;
    h.run(60);
    expect(h.visits.prompt(h.p)).toBeNull();
  });

  it('a un cliente se le vende una vez, de lo que se lleva encima', () => {
    h = home([]);
    const client = h.empire.trade.welcome(40)!;
    h.inventory.add(goodById('hierba')!, 20);
    h.run(26);
    h.visits.interact(h.p);
    h.run(15);
    h.near();
    h.visits.interact(h.p);
    const offer = (): number => h.visits.card!.replies.findIndex((r) => /algo de lo tuyo/.test(r.say));
    h.visits.answer(offer());
    const sold = 20 - h.inventory.count('hierba');
    expect(sold).toBeGreaterThan(0);
    expect(h.wallet.balance).toBe(h.empire.trade.income);
    expect(client.deals).toBe(1);
    expect(offer()).toBe(-1);
  });

  it('al salir de casa, la visita se acaba y su sitio queda libre', () => {
    h.run(26);
    h.visits.interact(h.p);
    h.run(15);
    h.desk.mine = false;
    h.run(1);
    expect(h.guest()).toBeNull();
    expect(h.desk.taken).toBeNull();
  });
});
