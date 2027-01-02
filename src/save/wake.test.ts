import { describe, expect, it } from 'vitest';
import type { Asker, HomeScreen } from '../ui/home';
import { Armoury } from '../game/armoury';
import { Inventory } from '../game/inventory';
import { ammoById, weaponById } from '../game/weapons';
import { readSave, VERSION, type SaveGame } from './format';
import { askWhere, bedsOf } from './wake';

const save = (owned: string[], more: { heat?: number; warrant?: number; state?: 'up' | 'down' } = {}): SaveGame => ({
  estate: { domicile: null, owned: owned.map((site) => ({ site, paid: 1, decor: null })) },
  place: { x: 0, z: 0, state: more.state ?? 'up', car: -1 },
  police: { heat: more.heat ?? 0, charges: [], warrant: more.warrant ?? 0, known: null, records: [] },
}) as unknown as SaveGame;

const answers = (go: string): Asker & { asked: HomeScreen[] } => {
  const asked: HomeScreen[] = [];
  return { asked, ask: (screen) => { asked.push(screen); return Promise.resolve(go); }, wait() {}, close() {} };
};

describe('dónde se aparece al seguir la partida', () => {
  it('solo se ofrecen las casas de lujo que son suyas', () => {
    expect(bedsOf(save(['villa-mejostilla', 'casa-higuerilla'])).map((b) => b.id)).toEqual(['villa-mejostilla']);
    expect(bedsOf(save(['casa-higuerilla']))).toEqual([]);
  });

  it('ni malherido ni con la policía detrás se vuelve a casa', () => {
    expect(bedsOf(save(['villa-mejostilla'], { state: 'down' }))).toEqual([]);
    expect(bedsOf(save(['villa-mejostilla'], { heat: 30 }))).toEqual([]);
    expect(bedsOf(save(['villa-mejostilla'], { warrant: 40 }))).toEqual([]);
  });

  it('sin casa de lujo no se pregunta nada', async () => {
    const home = answers('aqui');
    expect(await askWhere(home, save([]))).toBeUndefined();
    expect(home.asked).toHaveLength(0);
  });

  it('se elige entre donde lo dejó y la casa', async () => {
    expect(await askWhere(answers('aqui'), save(['villa-mejostilla']))).toBeUndefined();
    expect(await askWhere(answers('villa-mejostilla'), save(['villa-mejostilla']))).toBe('villa-mejostilla');
  });
});

describe('el armero', () => {
  const pistol = weaponById('pistol')!;
  const nine = ammoById('ammo_9mm')!;

  it('guarda y devuelve el arma tal como estaba', () => {
    const [inv, box] = [new Inventory(), new Armoury()];
    inv.add(pistol, 1, { serial: 'A1', legal: true });
    expect(box.put('casa', inv, pistol.id)).toBe(1);
    expect(inv.count(pistol.id)).toBe(0);
    expect(box.take('casa', inv, box.in('casa')[0]!)).toBe(1);
    expect(inv.slot(pistol.id)?.meta).toEqual({ serial: 'A1', legal: true });
    expect(box.all()).toEqual([]);
  });

  it('lo que no cabe se queda encima, y nada se duplica', () => {
    const [inv, box] = [new Inventory(), new Armoury()];
    inv.add(nine, 700);
    expect(box.put('casa', inv, nine.id)).toBe(600);
    expect(inv.count(nine.id)).toBe(100);
    expect(box.take('casa', inv, box.in('casa')[0]!, 50)).toBe(50);
    expect(inv.count(nine.id) + box.in('casa')[0]!.qty).toBe(700);
  });

  it('cada casa tiene el suyo', () => {
    const [inv, box] = [new Inventory(), new Armoury()];
    inv.add(nine, 10);
    box.put('una', inv, nine.id);
    expect(box.in('otra')).toEqual([]);
  });
});

it('una partida de la versión 4 se abre con el armero vacío', () => {
  const old = {
    version: 4, at: 1, place: { x: 0, z: 0, state: 'up', car: -1 }, health: 100, hour: 9, weather: { sky: 'clear', cloud: 0, rain: 0, wet: 0 }, money: 180, moves: [],
    look: { outfit: {}, owned: [] }, arms: { items: [], rounds: {}, short: [null, null], long: [null, null], held: null, licences: { next: 1, list: [] } }, taken: [], dropped: [], cars: [],
    deals: { reserved: [], coming: [], towing: [], doctor: false, plates: 0 }, story: { ending: null, tries: 0, busy: false, first: null },
    corners: { known: [], memory: { day: 0, bag: [], corners: {} } }, people: { clock: 0, gone: [], known: [] }, swag: [], searched: {},
    police: { heat: 0, charges: [], warrant: 0, known: null, records: [] }, chats: [], empire: { seconds: 0, businesses: [] }, estate: { domicile: null, owned: [{ site: 'garaje-x', paid: 9000, decor: null }] },
  };
  const read = readSave(JSON.stringify(old));
  expect(read).toMatchObject({ ok: true, save: { version: VERSION, armoury: [], money: 180, estate: { owned: [{ site: 'garaje-x' }] } } });
});
