import { describe, expect, it } from 'vitest';
import { AGAIN_S, FORGET_S, GRACE_S, type Notice, OpenCarry, type Shown, TRUCE_S, unease } from './openCarry';

function walk(first: Shown = 'legal') {
  const now = { shown: first, seen: 1, asked: 0 };
  const carry = new OpenCarry(() => now.shown, () => { now.asked += 1; return now.seen; });
  const run = (seconds: number, wanted = 0, out = true): Notice[] => {
    const told: Notice[] = [];
    for (let i = 0; i < seconds * 60; i += 1) {
      const said = carry.update(1 / 60, out, wanted);
      if (said) told.push(said.notice);
    }
    return told;
  };
  return { now, carry, run };
}

describe('armas largas a la vista', () => {
  it('con licencia, primero avisa y solo multa si sigue a la vista al acabar el plazo', () => {
    const { run } = walk();
    expect(run(GRACE_S - 1)).toEqual(['warn']);
    expect(run(3)).toEqual(['fine']);
  });

  it('si la guarda a tiempo no hay multa, y al rato el aviso se olvida', () => {
    const { now, run } = walk();
    expect(run(5)).toEqual(['warn']);
    now.shown = null;
    expect(run(FORGET_S + 1)).toEqual([]);
    now.shown = 'legal';
    expect(run(2)).toEqual(['warn']);
  });

  it('esconderla un momento no reinicia el plazo', () => {
    const { now, run } = walk();
    run(GRACE_S - 2);
    now.shown = null;
    run(3);
    now.shown = 'legal';
    expect(run(4)).toEqual(['fine']);
  });

  it('sin agentes delante no pasa nada', () => {
    const { now, run } = walk();
    now.seen = 0;
    expect(run(60)).toEqual([]);
  });

  it('tras la multa deja un respiro antes de volver a avisar', () => {
    const { run } = walk();
    run(GRACE_S + 1);
    expect(run(TRUCE_S - 3)).toEqual([]);
    expect(run(5)).toEqual(['warn']);
  });

  it('con estrellas no avisa ni multa', () => {
    expect(walk().run(40, 2)).toEqual([]);
  });

  it('sin licencia es delito desde que la ven, también con estrellas, pero no en cada fotograma', () => {
    const { run } = walk('illegal');
    expect(run(AGAIN_S - 1, 1)).toEqual(['illegal']);
    expect(run(2, 1)).toEqual(['illegal']);
  });

  it('dentro de un coche no se ve', () => {
    const { carry, run } = walk();
    expect(run(20, 0, false)).toEqual([]);
    expect(carry.shown).toBeNull();
  });

  it('no mira si lo ven en cada fotograma', () => {
    const { now, run } = walk();
    now.seen = 0;
    run(10);
    expect(now.asked).toBeLessThan(45);
  });
});

describe('lo que hace un vecino', () => {
  it('el miedoso se va por otro lado, el valiente mira y quien trabaja no deja su puesto', () => {
    expect(unease({ courage: 0.1, elder: true, posted: false }, 0.5)).toBe('cross');
    expect(unease({ courage: 0.5, elder: false, posted: false }, 0.5)).toBe('step');
    expect(unease({ courage: 0.9, elder: false, posted: false }, 0.5)).toBe('look');
    expect(unease({ courage: 0, elder: true, posted: true }, 1)).toBe('look');
  });
});
