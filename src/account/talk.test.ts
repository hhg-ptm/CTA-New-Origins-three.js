// @ts-expect-error -- el proyecto no lleva los tipos de Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Asker, HomeScreen } from '../ui/home';
import type { Reading, SaveGame } from '../save/format';
import { configured } from './project';
import { welcome, type Accounts, type Doorway, type Player, type Vault } from './talk';

const fail = (code: string): Error => Object.assign(new Error(code), { code });
const game = { money: 50, at: 0 } as SaveGame;
const ana: Player = { id: 'ana', name: 'Ana' };

/** Contesta por orden. Con `…` no contesta: es una espera. */
function table(answers: string[], { session = null as Player | null, known = null as string | null, reading = { ok: true, save: game } as Reading | null, more = {} as Partial<Accounts>, vault = {} as Partial<Vault>, open = undefined as (() => Promise<Vault>) | undefined, straight = false } = {}) {
  const seen: HomeScreen[] = [];
  const log: string[] = [];
  const home: Asker = {
    ask: (screen) => {
      seen.push(screen);
      // Las esperas solo llevan un texto con puntos suspensivos y una salida.
      if (screen.text?.endsWith('…') && answers[0] !== 'left') return new Promise(() => {});
      const next = answers.shift();
      return Promise.resolve(next === 'left' ? screen.options[0]!.id : next!);
    },
    wait() {}, close() {},
  };
  const say = <T>(what: string, value: T) => async (): Promise<T> => { log.push(what); return value; };
  const accounts: Accounts = { current: say('current', session), signIn: say('signIn', ana), signOut: say('signOut', undefined), confirm: say('confirm', undefined), remove: say('remove', undefined), ...more };
  const held: Vault = {
    clash: () => null, pick() {}, read: () => reading, previous: () => null, backUp: () => void log.push('backUp'), setAside() {}, startOver: () => void log.push('startOver'),
    play: (save) => ({ as: 'account', save, shelf: { put: () => true }, uplink: null }), leave: say('leave', true), forget: () => void log.push('forget'), erase: say('erase', undefined), ...vault,
  };
  const door: Doorway = {
    load: async () => { log.push('load'); return accounts; }, open: open ?? (async () => held), openHere: () => ({ ...held, read: () => null }), straight, reload() {},
    known: { get: () => known, set: (id) => { known = id; log.push(`known:${id}`); } },
  };
  return { seen, log, run: () => welcome(home, door), known: () => known };
}

describe('pantalla de inicio con cuentas', () => {
  it('quien juega sin cuenta no descarga Firebase', async () => {
    const t = table(['guest']);
    expect(await t.run()).toEqual({ as: 'guest' });
    expect(t.log).toEqual([]);
    expect(t.seen[0]!.options.map((o) => o.label)).toEqual(['Iniciar sesión con Google', 'Jugar sin cuenta']);
  });

  it('entra con Google y continúa', async () => {
    const t = table(['google', 'continue']);
    expect(await t.run()).toMatchObject({ as: 'account', save: game });
    expect(t.known()).toBe('ana');
    expect(t.seen.at(-1)!.options.map((o) => o.label)).toEqual(['Continuar', 'Partida nueva', 'Jugar sin cuenta', 'Cerrar sesión', 'Privacidad y borrar la cuenta']);
  });

  it('con la sesión abierta no vuelve a preguntar quién es', async () => {
    const t = table(['continue'], { known: 'ana', session: ana });
    expect(await t.run()).toMatchObject({ as: 'account' });
    expect(t.log).not.toContain('signIn');
  });

  it('cerrar la ventana de Google no es un error; que la bloqueen, sí', async () => {
    const t = table(['google', 'google', 'guest'], { more: { signIn: (() => { let n = 0; return async () => { throw fail((n += 1) === 1 ? 'auth/popup-closed-by-user' : 'auth/popup-blocked'); }; })() } });
    expect(await t.run()).toEqual({ as: 'guest' });
    const asked = t.seen.filter((s) => s.options.length === 2);
    expect(asked.map((s) => s.wrong)).toEqual([undefined, undefined, expect.stringMatching(/bloqueado/)]);
  });

  it('sin conexión avisa y deja jugar sin cuenta', async () => {
    const t = table(['guest'], { known: 'ana', more: { current: async () => { throw fail('auth/network-request-failed'); } } });
    expect(await t.run()).toEqual({ as: 'guest' });
    expect(t.seen.at(-1)!.wrong).toMatch(/conexión/);
    // Y no olvida que tenía sesión: la próxima vez se vuelve a intentar.
    expect(t.known()).toBe('ana');
  });

  it('si la nube no admite partidas lo dice, y se puede jugar guardando en el navegador', async () => {
    const t = table(['local', 'new'], { known: 'ana', session: ana, open: async () => { throw fail('permission-denied'); } });
    expect(await t.run()).toMatchObject({ as: 'account', save: null });
    const asked = t.seen.find((s) => s.wrong)!;
    expect(asked.wrong).toMatch(/fallo nuestro/);
    expect(asked.options.map((o) => o.id)).toEqual(['again', 'local', 'guest', 'out']);
  });

  it('si tarda, se puede jugar sin cuenta sin esperar', async () => {
    const t = table(['left'], { known: 'ana', more: { current: () => new Promise(() => {}) } });
    expect(await t.run()).toEqual({ as: 'guest' });
  });

  it('cerrar sesión con algo sin subir pide confirmación', async () => {
    const t = table(['out', 'no', 'out', 'yes', 'guest'], { known: 'ana', session: ana, vault: { leave: async () => false } });
    await t.run();
    expect(t.log.filter((l) => l === 'signOut')).toHaveLength(1);
    expect(t.log.indexOf('forget')).toBeLessThan(t.log.indexOf('signOut'));
  });

  it('borrar la cuenta: confirma Google, y luego partida y cuenta, en ese orden', async () => {
    const t = table(['account', 'erase', 'yes', 'guest'], { known: 'ana', session: ana });
    await t.run();
    expect(t.log.filter((l) => ['confirm', 'erase', 'remove'].includes(l))).toEqual(['confirm', 'erase', 'remove']);
    expect(t.known()).toBeNull();
  });

  it('si no confirma que es él, no se borra nada', async () => {
    const t = table(['account', 'erase', 'yes', 'continue'], { known: 'ana', session: ana, more: { confirm: async () => { throw fail('auth/user-mismatch'); } } });
    await t.run();
    expect(t.log).not.toContain('erase');
    expect(t.seen.at(-1)!.wrong).toMatch(/otra cuenta/);
  });

  it('al salir del modo creativo sigue la partida sin preguntar', async () => {
    const t = table([], { known: 'ana', session: ana, straight: true });
    expect(await t.run()).toMatchObject({ as: 'account', save: game });
  });
});

it('con las cuentas puestas en marcha, el aviso de privacidad dice quién responde', () => {
  const page = readFileSync('public/privacidad.html', 'utf8');
  expect(configured && page.includes('[[')).toBe(false);
});
