import { mulberry32 } from './rng';

/** Lo que mueve la cara. Todo va de 0 a 1 salvo lo que se indica. */
export interface Shape {
  /** Párpado de arriba caído. */
  closed: number;
  wide: number;
  /** Párpado de abajo subido. */
  squint: number;
  /** 1, ceño fruncido; −1, cejas de pena. */
  anger: number;
  /** Cejas arriba (−1, abajo). */
  raise: number;
  /** Comisuras: −1 abajo, 1 arriba. */
  smile: number;
  open: number;
  pucker: number;
  teeth: number;
  flush: number;
}

export type Mood =
  | 'happy' | 'amused' | 'angry' | 'annoyed' | 'afraid' | 'worried' | 'sad' | 'surprised'
  | 'pain' | 'effort' | 'focus' | 'drunk' | 'dead';

/** Cada ánimo, exagerado para que se lea desde la cámara de juego. */
export const MOODS: Record<Mood, Partial<Shape>> = {
  happy: { smile: 0.9, squint: 0.45, raise: 0.3, open: 0.2, teeth: 0.4, flush: 0.15 },
  amused: { smile: 0.5, squint: 0.2, raise: 0.15 },
  angry: { anger: 1, raise: -0.35, squint: 0.4, smile: -0.6, teeth: 0.6, flush: 0.5 },
  annoyed: { anger: 0.6, raise: -0.15, squint: 0.3, smile: -0.45 },
  afraid: { anger: -0.85, raise: 0.8, wide: 1, open: 0.8, smile: -0.5, teeth: 0.2 },
  worried: { anger: -0.7, raise: 0.35, wide: 0.3, smile: -0.4 },
  sad: { anger: -1, raise: 0.1, closed: 0.28, smile: -0.85 },
  surprised: { raise: 1, wide: 1, open: 0.9, pucker: 0.6 },
  pain: { anger: 0.8, raise: -0.5, closed: 0.8, squint: 0.9, smile: -0.4, teeth: 1, flush: 0.35 },
  effort: { anger: 0.3, squint: 0.25, open: 0.45, flush: 0.35 },
  focus: { anger: 0.55, raise: -0.25, squint: 0.55, smile: -0.1 },
  drunk: { closed: 0.45, raise: 0.35, smile: 0.4, flush: 1 },
  dead: { closed: 1, open: 0.25 },
};

const CALM: Shape = { closed: 0, wide: 0, squint: 0, anger: 0, raise: 0, smile: 0, open: 0, pucker: 0, teeth: 0, flush: 0 };
const KEYS = Object.keys(CALM) as (keyof Shape)[];
const SIGNED: ReadonlySet<keyof Shape> = new Set(['anger', 'raise', 'smile']);

const LETTERS_S = 15;
const BLINK_S = 0.17;
/** Abertura y morro de cada vocal; las demás letras casi cierran la boca. */
const VOWELS: Record<string, readonly [number, number]> = { a: [0.85, 0], e: [0.5, 0], i: [0.28, 0], o: [0.6, 0.7], u: [0.32, 1] };

/** Boca al decir la letra que toca a los `t` segundos; `null` cuando ha terminado. */
export function mouthAt(text: string, t: number): readonly [open: number, pucker: number] | null {
  const letter = text[Math.floor(t * LETTERS_S)];
  if (letter === undefined) return null;
  const plain = letter.normalize('NFD')[0]!.toLowerCase();
  return VOWELS[plain] ?? (/[^a-z]|[mbp]/.test(plain) ? [0, 0] : [0.18, 0]);
}

export interface Feeling {
  mood?: Mood | undefined;
  /** Frase en curso: mueve los labios letra a letra. */
  text?: string | undefined;
  /** Hacia dónde mira respecto a la cara, de −1 a 1 (+ a su derecha, + arriba). */
  look?: readonly [number, number] | undefined;
}

/** Cara viva de una persona: parpadea, mueve los ojos, habla y cambia de ánimo poco a poco. */
export class Countenance {
  readonly shape: Shape = { ...CALM };
  readonly gaze: [number, number] = [0, 0];
  private readonly rnd: () => number;
  private readonly rest: Partial<Shape>;
  private nextBlink: number;
  private blink = -1;
  private nextDart = 0;
  private dart: [number, number] = [0, 0];
  private nextTwitch = 3;
  private twitch: Partial<Shape> = {};
  private text: string | undefined;
  private spoken = 0;
  /** Párpado sin contar el parpadeo. */
  private lid = 0;

  /** `temper` y `chatty`, de 0 a 1, marcan la cara que tiene sin hacer nada. */
  constructor(seed: number, temper = 0.5, chatty = 0.5) {
    this.rnd = mulberry32(seed * 7919 + 13);
    this.rest = { anger: Math.max(0, temper - 0.6) * 0.7, smile: (chatty - 0.5) * 0.7 - Math.max(0, temper - 0.6) * 0.5, raise: 0.12 };
    this.nextBlink = this.rnd() * 4;
  }

  update(dt: number, { mood, text, look }: Feeling): void {
    const { rnd, shape } = this;
    if ((this.nextTwitch -= dt) <= 0) {
      // Gestos pequeños para que una cara en reposo no sea una máscara.
      const still = Object.keys(this.twitch).length > 0;
      this.nextTwitch = still ? 3 + rnd() * 5 : 0.6 + rnd() * 0.9;
      const pick = rnd();
      this.twitch = still ? {} : pick < 0.35 ? { raise: 0.55 } : pick < 0.6 ? { smile: 0.3 } : pick < 0.8 ? { pucker: 0.45 } : { squint: 0.4, anger: 0.25 };
    }
    if (text !== this.text) {
      this.text = text;
      this.spoken = 0;
    }
    const speech = text === undefined || mood === 'dead' ? null : mouthAt(text, this.spoken);
    this.spoken += dt;

    const felt = mood ? MOODS[mood] : this.twitch;
    for (const key of KEYS) {
      let goal = (felt[key] ?? 0) + (mood === 'dead' ? 0 : (this.rest[key] ?? 0) * (mood ? 0.4 : 1));
      let rate = mood === 'pain' || mood === 'surprised' || mood === 'afraid' ? 18 : 8;
      if (speech && (key === 'open' || key === 'pucker')) {
        goal = speech[key === 'open' ? 0 : 1];
        rate = 26;
      } else if (speech && key === 'teeth') goal *= 0.5;
      goal = Math.min(1, Math.max(SIGNED.has(key) ? -1 : 0, goal));
      const now = key === 'closed' ? this.lid : shape[key];
      const next = now + (goal - now) * (1 - Math.exp(-rate * dt));
      if (key === 'closed') this.lid = next;
      else shape[key] = next;
    }

    this.nextBlink -= dt * (mood === 'afraid' || mood === 'worried' ? 1.8 : 1);
    if (this.nextBlink <= 0 && this.blink < 0) {
      this.blink = 0;
      this.nextBlink = rnd() < 0.15 ? 0.3 : 1.8 + rnd() * 4;
    }
    let shut = 0;
    if (this.blink >= 0) {
      this.blink += dt / (mood === 'drunk' ? BLINK_S * 2.5 : BLINK_S);
      if (this.blink >= 1) this.blink = -1;
      else shut = Math.min(1, this.blink < 0.35 ? this.blink / 0.25 : (1 - this.blink) / 0.45);
    }
    shape.closed = mood === 'dead' ? this.lid : Math.max(this.lid, shut);

    if ((this.nextDart -= dt) <= 0) {
      this.nextDart = 0.5 + rnd() * 2.4;
      const wander = look ? 0.18 : 0.7;
      this.dart = rnd() < 0.4 ? [0, 0] : [(rnd() * 2 - 1) * wander, (rnd() * 2 - 1) * wander * 0.6];
    }
    const quick = 1 - Math.exp(-30 * dt);
    for (const i of [0, 1] as const) {
      const goal = mood === 'dead' ? 0 : Math.min(1, Math.max(-1, (look?.[i] ?? 0) + this.dart[i]));
      this.gaze[i] += (goal - this.gaze[i]) * quick;
    }
  }
}
