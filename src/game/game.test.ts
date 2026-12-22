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
import { PROTOTIPO } from '../world/zones/prototipo';
import { CrimeTracker } from './crime';
import { Market, Wallet } from './economy';
import { Inventory, type ItemDef } from './inventory';
import { NpcManager } from './npc';

const BAT: ItemDef = { id: 'bat', name: 'Bate', baseValue: 40, stackable: false, category: 'weapon' };
const SHELLS: ItemDef = { id: 'shells', name: 'Cartuchos', baseValue: 8, stackable: true, category: 'ammo' };

describe('Core gameplay systems', () => {
  it('apila munición, no repite armas y no tiene límite de peso', () => {
    const inv = new Inventory();
    expect(inv.add(BAT)).toBe(true);
    expect(inv.add(BAT)).toBe(false);
    expect(inv.add(SHELLS, 500)).toBe(true);
    expect(inv.add(SHELLS, 500)).toBe(true);
    expect(inv.count('shells')).toBe(1000);
  });

  it('compra y vende en el mercado con escasez', () => {
    const wallet = new Wallet(100);
    const inv = new Inventory();
    const market = new Market();
    market.setScarcity('shells', 1.5); // 8 * 1.5 = 12
    expect(market.buy(wallet, inv, SHELLS, 2)).toBe(true);
    expect(wallet.balance).toBe(76);
    expect(market.sell(wallet, inv, SHELLS, 1)).toBe(true);
    expect(inv.count('shells')).toBe(1);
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
    const world = new World(mats, PROTOTIPO);
    const npcs = new NpcManager();
    const npc = npcs.spawn(1, [
      { x: 0, z: -2 },
      { x: 6, z: -2 },
    ]);

    for (let i = 0; i < 30; i += 1) npcs.update(1 / 60, world);
    expect(npc.x).toBeGreaterThan(0);
    // Camina sobre la placita alta, no a cota 0.
    expect(npc.y).toBeCloseTo(3, 3);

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
