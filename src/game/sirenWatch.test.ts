import { describe, expect, it } from 'vitest';
import { SirenWatch, type Unit } from './sirenWatch';

const unit = (x: number, over: Partial<Unit['car']> = {}, siren = true): Unit => ({ out: true, siren, car: { kind: 'patrol', x, z: 0, beacons: true, wrecked: false, occupied: false, ...over } });
const ear = { x: 0, z: 0 };

describe('Qué sirenas se oyen', () => {
  it('las tres más cercanas, en orden, y cada servicio la suya', () => {
    const watch = new SirenWatch();
    watch.look([unit(90), unit(30, { kind: 'ambulancia' }), unit(200), unit(60), unit(5000)], ear, 0.016);
    expect(watch.list.slice(0, watch.count).map((s) => [s.x, s.service])).toEqual([[30, 'medic'], [60, 'police'], [90, 'police']]);
    expect(new Set(watch.list).size).toBe(3);
  });

  it('callan sin luces, siniestradas, aparcadas o con solo las luces puestas', () => {
    const watch = new SirenWatch();
    watch.look([unit(10, { beacons: false }), unit(11, { wrecked: true }), unit(12, {}, false), { ...unit(13), out: false }, unit(14, { kind: 'sedan' })], ear, 0.016);
    expect(watch.count).toBe(0);
  });

  it('el jugador elige el toque de la suya', () => {
    const watch = new SirenWatch();
    const mine = [unit(0, { occupied: true }, false)];
    watch.look(mine, ear, 0.016);
    expect(watch.list[0]!.call).toBe('far');
    watch.swap();
    watch.look(mine, ear, 0.016);
    expect(watch.list[0]!.call).toBe('near');
  });
});
