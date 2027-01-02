import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import { Wallet } from '../game/economy';
import { Business } from './business';
import { PREMISES, type PremisesKind, type Site } from './catalog';
import { SHIFT_S } from './clock';
import { Empire } from './empire';
import { fits, levelsOf, soundLevels, UPGRADE_LIST, upgradePrice } from './upgrades';

const site = (kind: PremisesKind): Site => ({ id: kind, kind, name: kind, rate: 1 });
function start() {
  const empire = new Empire([site('trastero'), site('cultivo'), site('procesado')], mulberry32(1));
  const wallet = new Wallet(1e6);
  for (const s of empire.sites) empire.buy(s, wallet);
  return { empire, wallet, grow: empire.of('cultivo')!, shed: empire.of('trastero')! };
}

describe('mejoras', () => {
  it('se pagan, suben de nivel y no pasan del último', () => {
    const { empire, wallet, grow } = start();
    const before = wallet.balance;
    expect(empire.improve(grow, 'seguridad', wallet)).toBe(true);
    expect(before - wallet.balance).toBe(upgradePrice('seguridad', 1, 'cultivo'));
    expect(empire.improve(grow, 'seguridad', wallet)).toBe(true);
    expect(empire.improve(grow, 'seguridad', wallet)).toBe(false);
    expect(grow.levels.seguridad).toBe(levelsOf('seguridad'));
  });

  it('sin dinero no hay mejora ni se cobra', () => {
    const { empire, wallet, grow } = start();
    wallet.balance = 10;
    expect(empire.improve(grow, 'almacen', wallet)).toBe(false);
    expect(wallet.balance).toBe(10);
    expect(grow.levels.almacen).toBeUndefined();
  });

  it('ampliar deja guardar más, también material, y da un puesto más', () => {
    const { empire, wallet, grow } = start();
    const [room, feed, posts] = [grow.room, grow.feedRoom, empire.trade.vacancies('cultivo', 'encargado')];
    empire.improve(grow, 'ampliacion', wallet);
    expect(grow.room).toBe(room * 1.5);
    expect(grow.feedRoom).toBe(feed * 1.5);
    expect(empire.trade.vacancies('cultivo', 'encargado')).toBe(posts + 1);
    expect(grow.put('hierba', 1e4)).toBe(grow.room);
  });

  it('el equipo fabrica más en el mismo tiempo', () => {
    const made = (level: number): number => {
      const b = new Business(site('cultivo'));
      if (level) b.levels.equipo = level;
      b.cash = 1000;
      for (let t = 0; t < 4 * SHIFT_S; t += 5) {
        b.feed = b.feedRoom;
        b.tick(5);
      }
      return b.made;
    };
    expect(made(1)).toBeGreaterThan(made(0));
    expect(made(2)).toBeGreaterThan(made(1));
  });

  it('el equipo de primera pide haber arreglado lo del proveedor', () => {
    const { empire, wallet, grow } = start();
    expect(empire.improve(grow, 'equipo', wallet)).toBe(true);
    expect(empire.improve(grow, 'equipo', wallet)).toBe(false);
    empire.missions.done.proveedor = 1;
    expect(empire.improve(grow, 'equipo', wallet)).toBe(true);
  });

  it('la gestión baja el gasto, y la furgoneta se compra una sola vez', () => {
    const { empire, wallet, grow, shed } = start();
    empire.improve(grow, 'gestion', wallet);
    expect(grow.upkeep).toBeLessThan(PREMISES.cultivo.upkeep);
    expect(empire.improve(shed, 'furgoneta', wallet)).toBe(true);
    expect(empire.improve(grow, 'furgoneta', wallet)).toBe(false);
  });

  it('en un almacén no se pone equipo, y lo guardado que no exista se descarta', () => {
    expect(fits('equipo', 'trastero')).toBe(false);
    expect(soundLevels({ equipo: 2, almacen: 9, piscina: 1, aspecto: -3 }, 'trastero')).toEqual({ almacen: 1 });
  });

  it('todas cuestan algo en cualquier local', () => {
    for (const id of UPGRADE_LIST) for (const kind of Object.keys(PREMISES) as PremisesKind[]) for (let l = 1; l <= levelsOf(id); l += 1) expect(upgradePrice(id, l, kind)).toBeGreaterThan(0);
  });
});
