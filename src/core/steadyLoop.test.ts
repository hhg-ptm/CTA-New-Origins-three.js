import { expect, it, vi } from 'vitest';
import { SteadyLoop, STREAK } from './steadyLoop';

it('un error suelto no para el bucle ni se repite en la consola', () => {
  const [rescue, report] = [vi.fn(), vi.fn()];
  const loop = new SteadyLoop(rescue, report);
  for (let i = 0; i < 60; i += 1) loop.run(() => { if (i % 3 === 0) throw new Error('uy'); });
  expect(report).toHaveBeenCalledTimes(1);
  expect(rescue).not.toHaveBeenCalled();
});

it('si no se quita solo, pide socorro, y aguanta que el socorro también falle', () => {
  const rescue = vi.fn(() => { throw new Error('peor'); });
  const loop = new SteadyLoop(rescue, vi.fn());
  for (let i = 0; i < STREAK * 2; i += 1) expect(loop.run(() => { throw new Error('uy'); })).toBe(false);
  expect(rescue).toHaveBeenCalledTimes(2);
  expect(loop.run(() => {})).toBe(true);
});
