import { describe, expect, it } from 'vitest';
import { LINES } from './lines';
import { moodOfLine, moodShown } from './moods';
import { NpcManager } from './npc';

describe('ánimo en la cara', () => {
  const one = () => new NpcManager().spawn(1, [{ x: 0, z: 0 }]);

  it('la frase manda sobre lo que hacía', () => {
    const a = one();
    expect(moodShown(a)).toBeUndefined();
    a.gesture = 'fist';
    expect(moodShown(a)).toBe('angry');
    a.say = { text: LINES.thanks[0], left: 2, loud: false };
    expect(moodShown(a)).toBe('happy');
  });

  it('el dolor y la muerte mandan sobre todo', () => {
    const a = one();
    a.say = { text: LINES.friend[0], left: 2, loud: false };
    a.down = 1;
    expect(moodShown(a)).toBe('pain');
    a.alive = false;
    expect(moodShown(a)).toBe('dead');
  });

  it('una frase cualquiera no cambia la cara', () => {
    expect(moodOfLine('Vivo de bocadillos.')).toBeUndefined();
    expect(moodOfLine(LINES.panic[0])).toBe('afraid');
  });
});
