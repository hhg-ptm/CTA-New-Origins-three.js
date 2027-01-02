import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import type { PremisesKind, Site } from '../empire/catalog';
import { SHIFT_S } from '../empire/clock';
import { Empire } from '../empire/empire';
import { Wallet } from '../game/economy';
import { Haulage } from './haulage';

const site = (kind: PremisesKind): Site => ({ id: kind, kind, name: kind.toUpperCase(), rate: 1 });
const SITES = [site('trastero'), site('cultivo'), site('procesado')];
const DOORS: Record<string, { x: number; z: number }> = { trastero: { x: 0, z: 0 }, cultivo: { x: 0, z: 0 }, procesado: { x: 300, z: 400 } };

function start() {
  const empire = new Empire(SITES, mulberry32(3));
  const wallet = new Wallet(1e6);
  for (const s of SITES) empire.buy(s, wallet);
  let roads = 0;
  // Dobla en la esquina: 300 al este y 400 al sur.
  const haulage = new Haulage({ empire, door: (id) => DOORS[id] ?? null, road: () => { roads += 1; return { points: [{ x: 300, z: 0 }], seconds: 100 }; }, depot: () => ({ x: -100, z: 0 }), beat: () => ({ x: 7, z: 8 }) });
  const pass = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 0.5) {
      empire.update(0.5);
      haulage.update(0.5);
    }
  };
  const hire = (role: 'conductor' | 'distribuidor', from: string, to: string) => empire.trade.hire(empire.trade.candidates(role, 0)[0]!, role, from, wallet, to)!;
  return { empire, wallet, haulage, pass, hire, roads: () => roads };
}

describe('transportes en el mapa', () => {
  it('el conductor sale a tiempo, sigue las calles y llega cuando la mercancía cambia de local', () => {
    const { empire, haulage, pass, hire, roads } = start();
    hire('conductor', 'cultivo', 'procesado');
    empire.of('cultivo')!.put('hierba', 20);
    empire.of('cultivo')!.deposit(5000);
    pass(SHIFT_S - 110);
    expect(haulage.marks).toEqual([]);
    pass(60);
    const [van] = haulage.marks;
    expect(van).toMatchObject({ kind: 'van', note: 'Lleva 20 de hierba a Procesado' });
    // A mitad de camino: 350 de 700 metros, ya doblada la esquina.
    expect(van!.x).toBeCloseTo(300, 0);
    expect(van!.z).toBeCloseTo(50, -1);
    expect(empire.of('procesado')!.stock.hierba).toBe(0);
    pass(49);
    expect(van!.z).toBeGreaterThan(380);
    pass(2);
    expect(empire.of('procesado')!.stock.hierba).toBe(20);
    expect(haulage.marks).toEqual([]);
    expect(roads()).toBe(1);
  });

  it('sin nada que llevar o con un precinto no sale', () => {
    const { empire, haulage, pass, hire } = start();
    hire('conductor', 'cultivo', 'procesado');
    pass(SHIFT_S - 50);
    expect(haulage.marks).toEqual([]);
    empire.of('cultivo')!.put('hierba', 20);
    empire.of('cultivo')!.sealed = 9999;
    haulage.look();
    expect(haulage.marks).toEqual([]);
  });

  it('el material pedido se acerca hasta que llega', () => {
    const { empire, haulage, pass } = start();
    empire.of('cultivo')!.order(10);
    pass(1);
    const [box] = haulage.marks;
    expect(box).toMatchObject({ kind: 'supply', note: '10 de sustrato y abono para Cultivo' });
    const from = Math.hypot(box!.x, box!.z);
    pass(20);
    expect(haulage.marks[0]).toBe(box);
    expect(box!.x === from).toBe(false);
    pass(45);
    expect(haulage.marks).toEqual([]);
    expect(empire.of('cultivo')!.feed + 6).toBeGreaterThanOrEqual(10);
  });

  it('cada distribuidor está en su barrio', () => {
    const { haulage, hire } = start();
    hire('distribuidor', 'trastero', 'Centro');
    haulage.look();
    expect(haulage.marks).toMatchObject([{ kind: 'dealer', x: 7, z: 8, note: 'Distribuidor en Centro · no le queda nada' }]);
  });
});
