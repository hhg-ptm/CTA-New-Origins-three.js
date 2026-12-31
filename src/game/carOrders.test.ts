import { describe, expect, it } from 'vitest';
import { BACK_M, CarOrders, depositOf, GRACE_S, Trial, TRIAL_S } from './carOrders';
import { CARS_ON_SALE } from './tuning';
import { CACERES } from '../world/zones/caceres';

const stocks = CACERES.dealers.map(({ stock = [], order = [] }) => [...stock, ...order].map((id) => CARS_ON_SALE.find((s) => s.id === id)!));

describe('Reservas del móvil', () => {
  it('todo lo que vende la aplicación está en algún concesionario', () => {
    const orders = new CarOrders(stocks);
    expect(CARS_ON_SALE.filter((s) => orders.dealerOf(s) < 0).map((s) => s.id)).toEqual([]);
  });

  it('la señal se descuenta y no se reserva dos veces', () => {
    const orders = new CarOrders(stocks);
    const sale = CARS_ON_SALE.find((s) => s.id === 'novanta')!;
    expect(orders.left(sale)).toBe(sale.price);
    expect(orders.reserve(sale)).toMatchObject({ dealer: 0, paid: depositOf(sale.price) });
    expect(orders.reserve(sale)).toBeNull();
    expect(orders.left(sale) + depositOf(sale.price)).toBe(sale.price);
    orders.settle(sale);
    expect([orders.list.length, orders.left(sale)]).toEqual([0, sale.price]);
  });
});

describe('Probar un coche', () => {
  const at = (x: number, speed = 0) => ({ x, z: 0, speed });
  it('cuenta desde que se sube y acaba al dejarlo donde estaba', () => {
    const trial = new Trial({ x: 0, z: 0 });
    expect(trial.step(60, at(0), false, 5)).toBe('none');
    expect(trial.step(1, at(0), true, 0)).toBe('start');
    expect(trial.step(20, at(400, 12), true, 0)).toBe('none');
    // Bajarse lejos no es devolverlo; cerca, sí.
    expect(trial.step(1, at(400), false, 9)).toBe('none');
    expect(trial.step(1, at(BACK_M - 5), false, 1)).toBe('none');
    expect(trial.step(1, at(BACK_M - 5), false, 6)).toBe('back');
  });

  it('avisa, espera un poco y lo da por robado', () => {
    const trial = new Trial({ x: 0, z: 0 });
    trial.step(0.1, at(0), true, 0);
    const news: string[] = [];
    for (let t = 0; t < TRIAL_S + GRACE_S + 2; t += 1) { const n = trial.step(1, at(900, 9), true, 0); if (n !== 'none') news.push(n); }
    expect(news.slice(0, 3)).toEqual(['hurry', 'late', 'gone']);
  });

  it('si no llega a subirse y se marcha, se guarda', () => {
    expect(new Trial({ x: 0, z: 0 }).step(1, at(0), false, 100)).toBe('back');
  });
});
