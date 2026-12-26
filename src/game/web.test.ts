import { describe, expect, it } from 'vitest';
import { clicks, FLIRT, horoscope, JOKES, matches, QUIZ, quote, SEATS, SIGNS, SINGLES, TRIPS, verdict } from './web';

describe('Webs del móvil', () => {
  it('un viaje cuesta más con más noches y mejor asiento', () => {
    for (const trip of TRIPS) {
      expect(quote(trip, 3, SEATS[1]!)).toBeGreaterThan(quote(trip, 1, SEATS[1]!));
      expect(quote(trip, 2, SEATS[2]!)).toBeGreaterThan(quote(trip, 2, SEATS[0]!));
    }
  });

  it('en las citas todos son adultos y ligar mejor ayuda', () => {
    expect(SINGLES.every((s) => s.age >= 25)).toBe(true);
    expect(new Set(SINGLES.map((s) => s.id)).size).toBe(SINGLES.length);
    expect(SINGLES.every((s) => s.replies.length === 3)).toBe(true);
    expect(matches(SINGLES[0]!, 0)).toBe(true);
    expect(matches(SINGLES[0]!, 0.99)).toBe(false);
    expect(clicks(2, 0.8)).toBe(true);
    expect(clicks(-2, 0.1)).toBe(false);
  });

  it('el horóscopo no cambia en el día, y el cuestionario tiene respuesta', () => {
    SIGNS.forEach((_, i) => {
      expect(horoscope(i, 4)).toEqual(horoscope(i, 4));
      expect(horoscope(i, 4).stars).toBeLessThanOrEqual(5);
    });
    expect(QUIZ.every((q) => q.options[q.right] !== undefined)).toBe(true);
    expect(verdict(QUIZ.length)).not.toBe(verdict(0));
    expect(JOKES.length + FLIRT.length).toBeGreaterThan(12);
  });
});
