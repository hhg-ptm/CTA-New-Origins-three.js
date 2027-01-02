import { describe, expect, it } from 'vitest';
import { safeStore, type Store } from '../core/storage';
import type { Reading, SaveGame } from '../save/format';
import { LocalSlot } from '../save/slot';
import { Cloud, GAP_S, HOURLY } from '../save/uplink';
import { localVault, openVault, type CloudSave, type Shelves, type Spare } from './vault';

const fail = (code: string): Error => Object.assign(new Error(code), { code });
const settle = async (): Promise<void> => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };

/** La nube, con la misma regla que las de verdad: cada escritura lleva el número siguiente. */
function sky() {
  const state = { game: null as (CloudSave & { session: string }) | null, spares: {} as Partial<Record<Spare, string>>, writes: 0, down: '' };
  const up = (): void => { if (state.down) throw fail(state.down); };
  const shelves: Shelves = {
    read: async () => { up(); return state.game && { ...state.game }; },
    peek: async () => { up(); return state.game && { rev: state.game.rev, session: state.game.session }; },
    write: async (text, rev, session) => {
      up();
      if (rev !== (state.game?.rev ?? 0) + 1) throw fail('permission-denied');
      state.writes += 1;
      state.game = { text, rev, session };
    },
    readSpare: async (what) => state.spares[what] ?? null,
    writeSpare: async (what, text) => { up(); state.spares[what] = text; },
    erase: async () => { up(); Object.assign(state, { game: null, spares: {} }); },
  };
  return { state, shelves };
}

describe('subir la partida', () => {
  const setup = () => {
    const { state, shelves } = sky();
    const clock = { ms: 0 };
    const told: string[] = [];
    const cloud = new Cloud({ remote: shelves, session: 'a', rev: 0, synced: () => {}, now: () => clock.ms });
    cloud.tell = { saved: () => void told.push('saved'), warn: () => void told.push('warn'), lost: () => void told.push('lost') };
    /** `each`, lo que pasa en cada cuarto de segundo. */
    const run = async (s: number, each: (t: number) => void = () => {}): Promise<void> => {
      for (let t = 0; t < s; t += 0.25) {
        each(t);
        clock.ms += 250;
        cloud.update(0.25);
        await settle();
      }
    };
    return { state, shelves, cloud, told, run };
  };

  it('jugando tranquilo, una vez cada tres minutos', async () => {
    const { state, cloud, run } = setup();
    let n = 0;
    await run(3600, (t) => { if (t % 15 === 0) cloud.offer(`{"n":${n += 1}}`, 'time'); });
    expect(state.writes).toBeGreaterThanOrEqual(18);
    expect(state.writes).toBeLessThanOrEqual(20);
  });

  it('ni con una compra por segundo y huyendo todo el rato pasa del tope', async () => {
    const { state, cloud, run } = setup();
    let n = 0;
    await run(3600, (t) => { if (t % 1 === 0) cloud.offer(`${n += 1}`, t % 20 === 0 ? 'urgent' : 'moment'); });
    expect(state.writes).toBe(HOURLY);
  });

  it('agrupa: sube lo último, no todo', async () => {
    const { state, cloud, run } = setup();
    cloud.offer('1', 'urgent');
    await run(0.25);
    cloud.offer('2', 'moment');
    cloud.offer('3', 'moment');
    await run(GAP_S.moment + 1);
    expect(state).toMatchObject({ writes: 2, game: { text: '3', rev: 2 } });
  });

  it('sin conexión avisa una vez, y al volver sube lo último', async () => {
    const { state, cloud, told, run } = setup();
    state.down = 'unavailable';
    cloud.offer('1', 'urgent');
    await run(200);
    cloud.offer('2', 'urgent');
    await run(70);
    expect(told).toEqual(['warn']);
    state.down = '';
    await run(70);
    expect(state.game).toMatchObject({ text: '2', rev: 1 });
    expect(told).toEqual(['warn', 'saved']);
  });

  it('si llegó pero se perdió la respuesta, no se cree que es otro', async () => {
    const { state, shelves, cloud, told, run } = setup();
    const { write } = shelves;
    let first = true;
    shelves.write = async (...a) => {
      await write(...a);
      if (first) {
        first = false;
        throw fail('unavailable');
      }
    };
    cloud.offer('1', 'urgent');
    await run(70);
    expect(told).toEqual(['warn', 'saved']);
    cloud.offer('2', 'urgent');
    await run(20);
    expect(state.game).toMatchObject({ text: '2', session: 'a' });
    expect(told).not.toContain('lost');
  });

  it('si la nube no la admite, avisa y sigue: no es que se haya abierto en otro sitio', async () => {
    const { state, shelves, cloud, told, run } = setup();
    shelves.write = async () => { throw fail('permission-denied'); };
    cloud.offer('1', 'urgent');
    await run(1);
    expect(told).toEqual(['warn']);
    shelves.write = async (text, rev, session) => { state.game = { text, rev, session }; };
    await run(70);
    expect(told).toEqual(['warn', 'saved']);
  });

  it('si se ha abierto en otro ordenador, para y no lo pisa', async () => {
    const { state, shelves, cloud, told, run } = setup();
    cloud.offer('1', 'urgent');
    await run(1);
    await shelves.write('de otro', 2, 'b');
    cloud.offer('2', 'urgent');
    await run(20);
    cloud.offer('3', 'urgent');
    await run(200);
    expect(told).toEqual(['saved', 'lost']);
    expect(state.game!.text).toBe('de otro');
  });
});

describe('juntar la nube con este navegador', () => {
  /** Partidas que se abren: se reutiliza una de verdad, escrita por el juego, cambiando el dinero. */
  const money = (euros: number): string => JSON.stringify({ ...BASE, money: euros });
  const disk = (): Store => {
    const kept = new Map<string, string>();
    return safeStore(() => ({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) }));
  };
  const saveIn = (reading: Reading | null): SaveGame => {
    if (!reading?.ok) throw new Error('no se abre');
    return reading.save;
  };
  const euros = (reading: Reading | null): number => saveIn(reading).money;
  const flow = async (store: Store, shelves: Shelves, id = 's') => {
    const slot = new LocalSlot(store, 'ana');
    return { slot, vault: await openVault(slot, shelves, () => id) };
  };

  it('en un ordenador nuevo sale la de la nube', async () => {
    const { shelves } = sky();
    await shelves.write(money(7), 1, 'x');
    const { vault } = await flow(disk(), shelves);
    expect(euros(vault.read())).toBe(7);
    expect(vault.clash()).toBeNull();
  });

  it('si subió al cerrarse y no llegó a saberlo, no pregunta entre dos partidas', async () => {
    const { state, shelves } = sky();
    const store = disk();
    const { slot, vault } = await flow(store, shelves, 'mia');
    vault.play(null);
    slot.put(money(50));
    // Llega a la nube con la página ya cerrada: nadie apunta aquí que está arriba.
    await shelves.write(money(50), 1, 'mia');
    const again = await flow(store, shelves, 'otra');
    expect(again.vault.clash()).toBeNull();
    expect(euros(again.vault.read())).toBe(50);
    // Pero si lo último es de otro ordenador, sí.
    state.game = { text: money(9), rev: 2, session: 'ajena' };
    expect((await flow(store, shelves, 'otra')).vault.clash()).not.toBeNull();
  });

  it('jugado sin nube, se sube cuando la nube vuelve', async () => {
    const { state, shelves } = sky();
    const store = disk();
    const slot = new LocalSlot(store, 'ana');
    const alone = localVault(slot, () => 'sola');
    expect(alone.read()).toBeNull();
    alone.play(null);
    slot.put(money(70));
    expect(await alone.leave()).toBe(false);
    expect(euros(localVault(new LocalSlot(store, 'ana')).read())).toBe(70);
    const { vault } = await flow(store, shelves);
    expect(vault.clash()).toBeNull();
    expect(euros(vault.read())).toBe(70);
    expect(await vault.leave()).toBe(true);
    expect(state.game).toMatchObject({ rev: 1, text: money(70) });
  });

  it('lo que no llegó a subir sigue aquí, y se sube', async () => {
    const { state, shelves } = sky();
    const store = disk();
    await shelves.write(money(1), 1, 'x');
    const first = await flow(store, shelves);
    first.vault.play(saveIn(first.vault.read()));
    first.slot.put(money(2));
    const { vault } = await flow(store, shelves);
    expect(euros(vault.read())).toBe(2);
    expect(await vault.leave()).toBe(true);
    expect(state.game).toMatchObject({ rev: 2, text: money(2) });
  });

  it('con dos distintas se pregunta, y la otra queda de copia', async () => {
    const { state, shelves } = sky();
    const store = disk();
    await shelves.write(money(1), 1, 'x');
    const first = await flow(store, shelves);
    first.vault.play(saveIn(first.vault.read()));
    first.slot.put(money(2));
    await shelves.write(money(3), 2, 'otro');
    const { vault } = await flow(store, shelves);
    expect([vault.clash()!.here.money, vault.clash()!.there.money]).toEqual([2, 3]);
    vault.pick('here');
    expect(euros(vault.read())).toBe(2);
    await vault.backUp();
    expect(state.spares.copias).toBe(money(3));
    vault.play(saveIn(vault.read()));
    // Y la próxima vez ya no hay dos.
    expect((await flow(store, shelves)).vault.clash()).toBeNull();
  });

  it('una que no se abre se aparta, y su copia buena no se toca', async () => {
    const { state, shelves } = sky();
    await shelves.write('{rota', 1, 'x');
    await shelves.writeSpare('copias', money(5));
    const { vault } = await flow(disk(), shelves);
    expect(vault.read()).toMatchObject({ ok: false, why: 'broken' });
    expect(euros(vault.previous())).toBe(5);
    await vault.backUp();
    await vault.setAside();
    expect(state.spares).toEqual({ copias: money(5), rotas: '{rota' });
  });

  it('dos pestañas: la que se abrió antes deja de guardar', async () => {
    const { shelves } = sky();
    const store = disk();
    const one = await flow(store, shelves, 'uno');
    one.vault.play(null);
    expect(one.slot.put(money(1))).toBe(true);
    const two = await flow(store, shelves, 'dos');
    two.vault.play(saveIn(two.vault.read()));
    expect(one.slot.put(money(9))).toBe(false);
    expect(euros(two.slot.read())).toBe(1);
  });

  it('sin nube no se cierra la sesión perdiendo nada', async () => {
    const { state, shelves } = sky();
    const store = disk();
    const one = await flow(store, shelves);
    one.vault.play(null);
    one.slot.put(money(1));
    const { vault, slot } = await flow(store, shelves);
    state.down = 'unavailable';
    expect(await vault.leave()).toBe(false);
    expect(slot.text).toBe(money(1));
  });

  it('borrar lo quita de todas partes', async () => {
    const { state, shelves } = sky();
    const store = disk();
    await shelves.write(money(1), 1, 'x');
    const { vault, slot } = await flow(store, shelves);
    await vault.erase();
    expect(state.game).toBeNull();
    expect(slot.text).toBeNull();
  });
});

const BASE = {
  version: 1, at: 0, place: { x: 0, z: 0, state: 'up', car: -1 }, health: 100, hour: 1, weather: { sky: 'clear', cloud: 0, rain: 0, wet: 0 }, money: 0, moves: [], look: { outfit: {}, owned: [] },
  arms: { items: [], rounds: {}, short: [], long: [], held: null, licences: { next: 1, list: [] } }, taken: [], dropped: [], cars: [], deals: { reserved: [], coming: [], towing: [], doctor: false, plates: 0 },
  story: { ending: null, tries: 0, busy: false, first: null }, corners: { known: [], memory: { day: 0, bag: [], corners: {} } }, people: { clock: 0, gone: [], known: [] }, swag: [], searched: {},
  police: { heat: 0, charges: [], warrant: 0, known: null, records: [] }, chats: [],
};
