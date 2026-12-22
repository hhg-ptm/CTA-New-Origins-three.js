import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../render/textures', () => {
  const tex = () => new THREE.Texture();
  return {
    ashlarTexture: tex,
    asphaltTexture: tex,
    ceilingTexture: tex,
    cobbleTexture: tex,
    concreteTexture: tex,
    grassTexture: tex,
    plasterTexture: tex,
    roofTileTexture: tex,
    woodFloorTexture: tex,
  };
});

import { Materials } from '../render/materials';
import { World } from '../world/world';
import { CrimeTracker } from './crime';
import { Market, Wallet } from './economy';
import { Inventory, type ItemDef } from './inventory';
import { NpcManager } from './npc';

const CROWBAR: ItemDef = {
  id: 'crowbar',
  name: 'Palanca',
  weightKg: 2.5,
  baseValue: 40,
  stackable: false,
  category: 'tool',
};

const CANNED_FOOD: ItemDef = {
  id: 'canned_food',
  name: 'Conserva',
  weightKg: 0.4,
  baseValue: 8,
  stackable: true,
  category: 'supply',
};

describe('Core gameplay systems', () => {
  it('gestiona inventario por peso y apilado', () => {
    const inv = new Inventory(3.0);
    expect(inv.add(CROWBAR, 1)).toBe(true);
    expect(inv.add(CROWBAR, 1)).toBe(false); // no apilable
    expect(inv.add(CANNED_FOOD, 1)).toBe(true);
    expect(inv.add(CANNED_FOOD, 1)).toBe(false); // excede 3.0 kg (2.5 + 0.8 = 3.3)
    expect(inv.totalWeight()).toBeCloseTo(2.9, 2);
  });

  it('compra y vende en el mercado con escasez', () => {
    const wallet = new Wallet(100);
    const inv = new Inventory(10);
    const market = new Market();
    market.setScarcity('canned_food', 1.5); // 8 * 1.5 = 12

    expect(market.buy(wallet, inv, CANNED_FOOD, 2)).toBe(true);
    expect(wallet.balance).toBe(76);
    expect(inv.count('canned_food')).toBe(2);

    expect(market.sell(wallet, inv, CANNED_FOOD, 1)).toBe(true);
    expect(inv.count('canned_food')).toBe(1);
    expect(wallet.balance).toBe(84); // sellPrice = round(12 * 0.65) = 8
  });

  it('registra crímenes con testigos y decae la búsqueda', () => {
    const crime = new CrimeTracker();
    expect(crime.report('theft', 0, 0, 0, 1)).toBe(0);
    expect(crime.wantedLevel).toBe(0);

    crime.report('assault', 2, 1, -2, 5);
    expect(crime.wantedLevel).toBeGreaterThanOrEqual(3);

    crime.decay(30, 2);
    expect(crime.heat).toBe(0);
    expect(crime.wantedLevel).toBe(0);
  });

  it('patrulla NPCs por la calle y huye ante alertas', () => {
    const mats = new Materials();
    const world = new World(mats);
    const npcs = new NpcManager();
    const npc = npcs.spawn(1, [
      { x: -2, z: -2 },
      { x: 4, z: -2 },
    ]);

    for (let i = 0; i < 30; i += 1) npcs.update(1 / 60, world);
    expect(npc.x).toBeGreaterThan(-2);

    const alerted = npcs.alertNear(npc.x, npc.z, 5, 'flee');
    expect(alerted).toBe(1);
    const beforeX = npc.x;
    for (let i = 0; i < 30; i += 1) npcs.update(1 / 60, world, beforeX - 1, -2);
    expect(npc.x).toBeGreaterThan(beforeX);

    const cop = npcs.spawn(2, [{ x: 10, z: -2 }], 0, 1.8, 'police');
    cop.behavior = 'chase';
    for (let i = 0; i < 30; i += 1) npcs.update(1 / 60, world, 0, -2);
    expect(cop.x).toBeLessThan(10);
  });
});
