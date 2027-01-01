import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Quads } from '../world/quads';
import { tradeAt, TRADES } from '../world/trades';
import { mergeStatic } from './merge';
import type { Paintwork } from './paintwork';
import { indoor, lightsAt, shineIndoors, WINDOW } from './windows';

describe('Luz de dentro', () => {
  it('las casas se encienden al anochecer y se apagan de madrugada; los comercios, en su horario', () => {
    const [noon, evening, night] = [lightsAt(12), lightsAt(21), lightsAt(3)];
    expect(evening[0]).toBeGreaterThan(noon[0] * 3);
    expect(night[0]).toBeLessThan(0.1);
    expect(noon[1]).toBe(1);
    expect(lightsAt(23)[1]).toBeLessThan(0.15);
    // Los bares cierran más tarde.
    expect(lightsAt(23)[3]).toBe(1);
  });

  it('no da saltos de una hora a la siguiente, tampoco a medianoche', () => {
    for (let h = 0; h < 24; h += 0.05) {
      const [a, b] = [lightsAt(h), lightsAt(h + 0.05)];
      a.forEach((v, i) => expect(Math.abs(v - b[i]!)).toBeLessThan(0.05));
    }
  });

  it('pasa la hora al sombreador', () => {
    shineIndoors(21, 0.8, 5, new THREE.Color(1, 1, 1), 0.5);
    expect(indoor.uLife.value.x).toBeCloseTo(lightsAt(21)[0]);
    expect(indoor.uNight.value).toBe(0.8);
  });
});

describe('Cristales', () => {
  it('cada hueco guarda sus medidas y su habitación, también al fundirse con los demás', () => {
    const pane = new THREE.MeshStandardMaterial();
    const root = new THREE.Group();
    const quads = new Quads();
    quads.window(pane, 0, 2, 1, 2.5, 0.03, 'home', 0.25);
    quads.build(root);
    const other = new Quads();
    other.window(pane, 5, 6, 1, 2, 0.03, 'pub', 0.75);
    other.build(root);
    mergeStatic(root, { covers: () => false } as unknown as Paintwork);
    expect(root.children).toHaveLength(1);
    const mesh = root.children[0] as THREE.Mesh;
    const room = mesh.geometry.getAttribute('room');
    expect(room.count).toBe(8);
    expect([room.getX(0), room.getY(0), room.getZ(0), room.getW(0)]).toEqual([2, 1.5, 0.25, WINDOW.home]);
    expect(room.getW(7)).toBe(WINDOW.pub);
    expect(mesh.castShadow).toBe(false);
  });

  it('dos comercios seguidos no se llaman igual', () => {
    for (let block = 0; block < 40; block += 1) for (let bay = 0; bay < 8; bay += 1) expect(tradeAt(block, 1, bay)).not.toBe(tradeAt(block, 1, bay + 1));
    expect(new Set(TRADES.map((t) => t.name)).size).toBe(TRADES.length);
  });
});
