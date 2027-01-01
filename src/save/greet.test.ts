import { describe, expect, it } from 'vitest';
import type { Asker, HomeScreen } from '../ui/home';
import { forgetOldProgress, greet } from './greet';

/** Contesta por orden y apunta lo que se le ha enseñado. */
const scripted = (...answers: string[]): Asker & { seen: HomeScreen[] } => {
  const seen: HomeScreen[] = [];
  return { seen, ask: async (screen) => { seen.push(screen); return answers.shift()!; }, wait() {}, close() {} };
};

describe('entrada', () => {
  it('sin cuenta se entra como invitado, sabiendo que no se guarda', async () => {
    const home = scripted('guest');
    expect(await greet(home)).toEqual({ as: 'guest' });
    expect(home.seen[0]!.small).toMatch(/no se guarda/);
  });

  it('el invitado no hereda progreso, pero sí sus ajustes', () => {
    const kept = new Map(Object.entries({ 'cta-historia': 'rosario', 'cta-rincones': 'a,b', 'cta-rincones-memoria': '{}', 'cta-creativo': '1', 'cta-teclas': '{}', 'cta-camara': 'third' }));
    forgetOldProgress({ removeItem: (key) => void kept.delete(key) });
    expect([...kept.keys()]).toEqual(['cta-teclas', 'cta-camara']);
  });
});
