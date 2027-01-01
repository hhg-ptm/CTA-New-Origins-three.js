import { describe, expect, it } from 'vitest';
import { CAR_KINDS, CAR_MODELS, isBike } from './carModels';
import type { InventorySlot } from './inventory';
import { gauge, gunGauge, Impound, inventoryText, KEPT_MAX, spaceFor, TOW_S, trunkOf } from './trunk';
import { lidOf } from './trunkShape';
import { AMMO_CATALOG, weaponById } from './weapons';

const shotgun = weaponById('shotgun')!;
const nine = AMMO_CATALOG.find((a) => a.id === 'ammo_9mm')!;
const slot = (item: InventorySlot['item'], qty = 1): InventorySlot => ({ item, qty });

describe('capacidad de los maleteros', () => {
  it('tienen todos menos las motos y el autobús, y las furgonetas son las que más llevan', () => {
    for (const kind of CAR_KINDS) {
      const size = trunkOf(kind);
      expect(size !== null, kind).toBe(!isBike(kind));
      if (size) expect([2, 4, 6], kind).toContain(CAR_MODELS[kind].hold ? size.guns / 2 : size.guns);
    }
    expect(trunkOf('van')!.guns).toBe(12);
  });

  it('cuenta las armas juntas y cada munición por su lado', () => {
    const slots = [slot(shotgun), slot(nine, 100)];
    expect(spaceFor('compact-car', slots, shotgun)).toBe(1);
    expect(spaceFor('compact-car', slots, nine)).toBe(44);
    expect(spaceFor('compact-car', [slot(shotgun), slot(shotgun)], shotgun)).toBe(0);
    expect(spaceFor('bus', [], shotgun)).toBe(0);
  });

  it('dice lo que hay y lo que se pierde', () => {
    const slots = [slot(shotgun), slot(nine, 40)];
    expect(gunGauge('compact-car', slots)).toBe('armas 1/2');
    expect(gauge('compact-car', slots)).toBe('Armas 1/2 · 9 mm 40/144 · cartuchos 0/48');
    expect(inventoryText(slots)).toBe('1 arma y 40 balas');
    expect(inventoryText(slots, ['lo robado'])).toBe('1 arma, 40 balas y lo robado');
    expect(inventoryText([])).toBe('');
  });
});

describe('corte de los portones', () => {
  it('hay uno para cada coche con maletero que no sea furgoneta', () => {
    for (const kind of CAR_KINDS) expect(lidOf(kind) !== null, kind).toBe(trunkOf(kind) !== null && !CAR_MODELS[kind].hold);
  });

  it('va de la bisagra al borde de carga, con el maletero delante y el suelo por encima del asfalto', () => {
    for (const kind of CAR_KINDS) {
      const lid = lidOf(kind);
      if (!lid) continue;
      expect(lid.front, kind).toBeGreaterThan(lid.lip[0] + 0.3);
      expect(lid.floor, kind).toBeGreaterThan(0.25);
      expect(Math.max(...lid.half), kind).toBeLessThan(0.75);
      if (lid.style === 'drop') expect(lid.edge[1], kind).toBeGreaterThan(lid.hinge[1]);
      else {
        expect(lid.hinge[1], kind).toBeGreaterThanOrEqual(lid.edge[1]);
        expect(lid.edge[1], kind).toBeGreaterThan(lid.lip[1]);
        expect(lid.lip[0], kind).toBeLessThanOrEqual(lid.hinge[0]);
      }
    }
  });
});

describe('la grúa', () => {
  const cars = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

  it('no toca nada mientras no haya demasiados', () => {
    const impound = new Impound<number>();
    for (let t = 0; t < TOW_S * 3; t += 1) expect(impound.update(1, cars(KEPT_MAX), () => true)).toEqual({});
  });

  it('avisa una vez del más antiguo y se lo lleva pasado el plazo, cuando no se ve', () => {
    const impound = new Impound<number>();
    const held = cars(KEPT_MAX + 1);
    expect(impound.update(1, held, () => true)).toEqual({ warn: 0 });
    for (let t = 1; t < TOW_S; t += 1) expect(impound.update(1, held, () => true)).toEqual({});
    expect(impound.update(1, held, () => false)).toEqual({});
    expect(impound.update(1, held, () => true)).toEqual({ tow: 0 });
  });

  it('se olvida si se vacía antes', () => {
    const impound = new Impound<number>();
    impound.update(1, cars(KEPT_MAX + 1), () => true);
    expect(impound.update(TOW_S, cars(KEPT_MAX + 1).slice(1), () => true)).toEqual({});
    expect(impound.update(1, cars(KEPT_MAX + 1), () => true)).toEqual({ warn: 0 });
  });
});
