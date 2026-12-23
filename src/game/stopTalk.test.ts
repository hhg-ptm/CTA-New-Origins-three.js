import { describe, expect, it } from 'vitest';
import { stopAnswer, stopLine, stopTalk, type StopNews } from './stopTalk';

const news: StopNews = { lines: ['L1', 'L3'], next: { ref: 'L3', seconds: 40 }, gone: null };

describe('conversación en la parada', () => {
  it('contesta con el próximo de verdad y con la hora del último', () => {
    expect(stopAnswer(news, 12, 1)).toContain('L3');
    expect(stopAnswer(news, 12, 2)).toContain('once');
    expect(stopAnswer(news, 23.2, 1)).toContain('Ya no pasan');
  });

  it('quien acaba de perderlo lo comenta', () => {
    const said = stopLine({ ...news, gone: 'L1' }, 12, () => 0.1);
    expect(said).toContain('L1');
    expect(said).toContain('se me ha ido');
  });

  it('nunca deja una frase vacía', () => {
    for (const hour of [7, 12, 22, 23.5]) {
      for (const n of [news, { ...news, next: null }, { ...news, gone: 'L1' }]) {
        for (let r = 0; r < 1; r += 0.05) {
          expect(stopLine(n, hour, () => r)).toBeTruthy();
          expect(stopTalk(n, hour, () => r).every(Boolean)).toBe(true);
        }
      }
    }
  });
});
