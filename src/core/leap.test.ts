import { describe, expect, it } from 'vitest';
import { atPace, mountAhead, mountPose, moveOf, plants, supportAt, vaultAhead, vaultAt, VAULT_TOP } from './leap';

/** Valla en z = 1, de `thick` de grueso y `top` de alto. */
const fence = (top: number, thick = 0.1, ground = (_x: number, _z: number): number => 0) => ({
  collide: (_x: number, z: number, r: number, _floor: number, y?: number) => z + r > 1 && z - r < 1 + thick && (y === undefined || y < top),
  contains: () => false,
  groundAt: ground,
});

describe('saltar vallas', () => {
  it('salta una valla baja y cae limpio al otro lado', () => {
    const world = fence(1);
    const v = vaultAhead(world, 0, 0.5, 0, 1)!;
    expect(v.to.z).toBeGreaterThan(1.3);
    expect(world.collide(v.to.x, v.to.z, 0.24, 0)).toBe(false);
    expect(v.top).toBeGreaterThanOrEqual(1);
    expect(vaultAt(v, 0)).toEqual(v.from);
    expect(vaultAt(v, 1).y).toBeCloseTo(0, 5);
  });

  it('no salta un muro alto, uno muy ancho ni de espaldas a la valla', () => {
    expect(vaultAhead(fence(2.8), 0, 0.5, 0, 1)).toBeNull();
    expect(vaultAhead(fence(1, 4), 0, 0.5, 0, 1)).toBeNull();
    expect(vaultAhead(fence(1), 0, 0.5, 0, -1)).toBeNull();
  });

  it('trepa a una tapia de dos metros sin atravesarla', () => {
    const v = vaultAhead(fence(2.05), 0, 0.5, 0, 1)!;
    expect(v.top).toBeGreaterThan(VAULT_TOP);
    expect(vaultAt(v, 0)).toEqual(v.from);
    expect(vaultAt(v, 1).y).toBeCloseTo(0, 5);
    expect(vaultAt(v, 1).z).toBeCloseTo(v.to.z, 5);
    for (let t = 0; t <= 1; t += 0.02) {
      const at = vaultAt(v, t);
      if (at.z > 1 && at.z < 1.1) expect(at.y + 0.5).toBeGreaterThan(2);
    }
  });

  it('el salto no da tirones: ni frena de golpe ni pega brincos', () => {
    for (const [top, thick] of [[0.5, 0.4], [1, 0.1], [1.2, 0.3]] as const) {
      const v = vaultAhead(fence(top, thick), 0, 0.5, 0, 1)!;
      const at = Array.from({ length: 41 }, (_, i) => vaultAt(v, i / 40));
      const step = at.slice(1).map((p, i) => ({ y: p.y - at[i]!.y, z: p.z - at[i]!.z }));
      const run = step.reduce((sum, s) => sum + s.z, 0) / step.length;
      for (const s of step) expect(s.z).toBeGreaterThanOrEqual(-1e-6);
      for (const s of step) expect(s.z).toBeLessThan(run * 3);
      for (let i = 1; i < step.length; i += 1) expect(Math.abs(step[i]!.y - step[i - 1]!.y)).toBeLessThan(0.08);
    }
  });

  it('no se tira por un desnivel grande, pero sí por uno pequeño', () => {
    expect(vaultAhead(fence(1, 0.1, (_x, z) => (z > 1 ? -4 : 0)), 0, 0.5, 0, 1)).toBeNull();
    expect(vaultAhead(fence(1, 0.1, (_x, z) => (z > 1 ? -1 : 0)), 0, 0.5, 0, 1)?.to.y).toBe(-1);
  });
});

describe('subirse a las cosas', () => {
  it('se queda encima de un banco, un coche o un muro', () => {
    for (const [top, thick] of [[0.5, 0.5], [0.9, 1.8], [1.45, 1.8], [2.2, 0.3]] as const) {
      const v = mountAhead(fence(top, thick), 0, 0.5, 0, 1, 0, 0)!;
      expect(v.onto).toBe(true);
      expect(v.to.y).toBeCloseTo(top, 1);
      expect(v.to.z).toBeGreaterThan(1);
      expect(v.to.z).toBeLessThan(1 + thick);
      expect(vaultAt(v, 0)).toEqual(v.from);
      const end = vaultAt(v, 1);
      expect(end.y).toBeCloseTo(v.to.y, 5);
      expect(end.z).toBeCloseTo(v.to.z, 5);
    }
  });

  it('no se sube a una valla fina, a una pared ni a lo que no tiene delante', () => {
    expect(mountAhead(fence(1), 0, 0.5, 0, 1, 0, 0)).toBeNull();
    expect(mountAhead(fence(3, 2), 0, 0.5, 0, 1, 0, 0)).toBeNull();
    expect(mountAhead(fence(1, 1), 0, 0.5, 0, -1, 0, 0)).toBeNull();
  });

  /** Banco con el asiento entre z = 1 y z = 1,5 y el respaldo detrás; con `arm`, un reposabrazos en x = 0. */
  const bench = (arm = false) => ({
    ...fence(0),
    collide: (x: number, z: number, r: number, _floor: number, y = 0) => (z + r > 1 && z - r < 1.5 && y < 0.46) || (z + r > 1.475 && z - r < 1.615 && y < 0.92)
      || (arm && Math.abs(x) - r < 0.025 && z + r > 1.05 && z - r < 1.45 && y < 0.78),
  });

  it('en un banco no se mete en el respaldo ni en el reposabrazos', () => {
    const v = mountAhead(bench(), 0, 0.5, 0, 1, 0, 0)!;
    expect(v.to.y).toBeCloseTo(0.46, 1);
    expect(v.to.z).toBeLessThan(1.475 - 0.15);
    expect(supportAt(bench(), 0, v.to.z, 0.24, 0, 0, 0.46)).toBeCloseTo(0.46, 1);
    expect(Math.abs(mountAhead(bench(true), 0, 0.5, 0, 1, 0, 0)!.to.x)).toBeGreaterThan(0.17);
    // Por detrás salta el respaldo entero.
    const back = mountAhead(bench(), 0, 2.1, 0, -1, 0, 0)!;
    expect(back.to.z).toBeLessThan(1.33);
    expect(back.clear).toBeGreaterThan(0.9);
  });

  it('se sube a lo bajo con los dos pies a la vez, sin dar una zancada', () => {
    const v = mountAhead(bench(), 0, 0.5, 0, 1, 0, 0)!;
    expect(moveOf(v)).toBe('bound');
    for (let t = 0; t <= 1; t += 0.05) {
      const { bones } = mountPose(v, t);
      expect(Math.abs(bones.LegLeft![0] - bones.LegRight![0])).toBeLessThan(0.2);
    }
    expect(mountPose(v, 0.45).bones.KneeRight![0]).toBeLessThan(-1);
    expect(mountPose(v, 1).bones.KneeRight![0]).toBeCloseTo(0, 2);
  });

  it('elige cómo pasar según lo que tiene delante y a qué ritmo llega', () => {
    const way = (top: number, thick: number, pace: number) => moveOf(atPace(vaultAhead(fence(top, thick), 0, 0.5, 0, 1)!, pace));
    expect(way(0.45, 0.05, 1.5)).toBe('step');
    expect(way(0.45, 0.5, 1.5)).toBe('hop');
    expect(way(0.45, 0.5, 5)).toBe('hurdle');
    expect(way(0.95, 0.15, 1.5)).toBe('side');
    expect(way(0.95, 0.15, 5)).toBe('kong');
    expect(way(0.9, 1.9, 1.5)).toBe('slide');
    expect(way(1.8, 0.2, 1.5)).toBe('climb');
    // Un techo no se cruza: es demasiado alto para resbalar por él.
    expect(vaultAhead(fence(1.45, 1.9), 0, 0.5, 0, 1)).toBeNull();
  });

  it('no trepa por un tronco, que no da para las dos manos', () => {
    const post = (top: number) => ({ ...fence(0), collide: (x: number, z: number, r: number, _floor: number, y = 0) => Math.hypot(x, z - 1.2) < r + 0.15 && y < top });
    expect(vaultAhead(post(2), 0, 0.5, 0, 1)).toBeNull();
    expect(mountAhead(post(2), 0, 0.5, 0, 1, 0, 0)).toBeNull();
    // Un bolardo sí se salta.
    expect(vaultAhead(post(0.9), 0, 0.5, 0, 1)).not.toBeNull();
  });

  it('apoya las manos en lo alto de lo que salta', () => {
    const v = atPace(vaultAhead(bench(), 0, 0.5, 0, 1)!, 1.5);
    const { Left } = plants(v, 0.35);
    // En el respaldo, no en el asiento.
    expect(Left!.y).toBeGreaterThan(0.8);
    expect(Left!.along).toBeGreaterThan(0.9);
    expect(Left!.weight).toBeCloseTo(1, 1);
    expect(plants(v, 1).Left!.weight).toBe(0);
  });

  it('lo sostiene lo que tiene debajo, no lo que tiene al lado', () => {
    const wall = fence(1.2, 0.4);
    expect(supportAt(wall, 0, 1.2, 0.2, 0, 0, 1.6)).toBeCloseTo(1.2, 1);
    expect(supportAt(wall, 0, 1.2, 0.2, 0, 0, 0.5)).toBe(0);
    expect(supportAt(wall, 0, 0.5, 0.2, 0, 0, 1.6)).toBe(0);
  });
});
