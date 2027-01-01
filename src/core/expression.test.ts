import { describe, expect, it } from 'vitest';
import { Countenance, mouthAt, type Feeling } from './expression';

const run = (face: Countenance, seconds: number, feeling: Feeling, watch?: () => void): void => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    face.update(1 / 60, feeling);
    watch?.();
  }
};

describe('caras', () => {
  it('parpadea cada pocos segundos y vuelve a abrir los ojos', () => {
    const face = new Countenance(5);
    let blinks = 0;
    let open = 0;
    let shut = false;
    run(face, 60, {}, () => {
      if (face.shape.closed > 0.8 && !shut) blinks += 1;
      shut = face.shape.closed > 0.8;
      if (face.shape.closed < 0.05) open += 1;
    });
    expect(blinks).toBeGreaterThan(9);
    expect(blinks).toBeLessThan(35);
    expect(open / 3600).toBeGreaterThan(0.85);
  });

  it('no todos parpadean a la vez', () => {
    const [a, b] = [new Countenance(1), new Countenance(2)];
    let both = 0;
    let any = 0;
    run(a, 60, {}, () => {
      b.update(1 / 60, {});
      if (a.shape.closed > 0.5 || b.shape.closed > 0.5) any += 1;
      if (a.shape.closed > 0.5 && b.shape.closed > 0.5) both += 1;
    });
    expect(any).toBeGreaterThan(20);
    expect(both).toBeLessThan(any * 0.3);
  });

  it('el enfado frunce el ceño, la alegría sube las comisuras y se pasa', () => {
    const face = new Countenance(3);
    run(face, 1, { mood: 'angry' });
    expect(face.shape.anger).toBeGreaterThan(0.8);
    expect(face.shape.smile).toBeLessThan(-0.3);
    run(face, 1.5, { mood: 'happy' });
    expect(face.shape.anger).toBeLessThan(0.1);
    expect(face.shape.smile).toBeGreaterThan(0.6);
  });

  it('mueve los labios mientras dura la frase y luego los cierra', () => {
    expect(mouthAt('mapa', 0)).toEqual([0, 0]);
    expect(mouthAt('mapá', 0.21)![0]).toBeGreaterThan(0.6);
    expect(mouthAt('mapa', 2)).toBeNull();
    const face = new Countenance(3);
    let most = 0;
    run(face, 1, { text: 'Hola, ¿qué tal?' }, () => { most = Math.max(most, face.shape.open); });
    expect(most).toBeGreaterThan(0.4);
    run(face, 1, { text: 'Hola, ¿qué tal?' });
    expect(face.shape.open).toBeLessThan(0.05);
  });

  it('los muertos ni parpadean ni hablan', () => {
    const face = new Countenance(4);
    run(face, 1, { mood: 'dead', text: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
    let least = 1;
    run(face, 20, { mood: 'dead' }, () => { least = Math.min(least, face.shape.closed); });
    expect(least).toBeGreaterThan(0.95);
  });
});
