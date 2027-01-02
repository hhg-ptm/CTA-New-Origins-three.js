import { mulberry32 } from '../core/rng';

/**
 * Todos los sonidos del juego, calculados por código: ruido filtrado, tonos que
 * decaen y resonancias. No se usa ninguna grabación.
 */
export const RATE = 44100;
const TAU = Math.PI * 2;

export type Wave = Float32Array<ArrayBuffer>;
const silence = (seconds: number): Wave => new Float32Array(Math.ceil(seconds * RATE));

/** Filtro de estado variable: graves, banda y agudos a la vez. */
export class Filter {
  private low = 0;
  private band = 0;
  high = 0;

  constructor(private readonly q = 0.8) {}

  run(input: number, hz: number): this {
    const f = 2 * Math.sin((Math.PI * Math.min(hz, RATE / 6.5)) / RATE);
    this.low += f * this.band;
    this.high = input - this.low - this.band / this.q;
    this.band += f * this.high;
    return this;
  }

  get lp(): number {
    return this.low;
  }

  get bp(): number {
    return this.band / this.q;
  }
}

interface Burst {
  at?: number;
  /** Tiempo en caer a un tercio y duración del ataque, en segundos. */
  decay: number;
  attack?: number;
  gain: number;
  /** Frecuencia del filtro al empezar y al acabar. */
  from: number;
  to?: number;
  q?: number;
  kind?: 'lp' | 'bp' | 'high';
}

/** Golpe de ruido filtrado. */
function burst(out: Wave, rnd: () => number, b: Burst): void {
  const filter = new Filter(b.q ?? 0.8);
  const start = Math.floor((b.at ?? 0) * RATE);
  const attack = (b.attack ?? 0.0006) * RATE;
  const to = b.to ?? b.from;
  for (let i = 0; start + i < out.length; i += 1) {
    const t = i / RATE;
    const fall = Math.exp(-t / b.decay);
    if (fall < 1e-4) break;
    const f = filter.run(rnd() * 2 - 1, to + (b.from - to) * Math.exp((-2 * t) / b.decay));
    out[start + i]! += f[b.kind ?? 'lp'] * fall * Math.min(1, i / attack) * b.gain;
  }
}

/** Tono que decae y, si se quiere, baja de altura. */
function tone(out: Wave, at: number, hz: number, decay: number, gain: number, drop = 0, dropTime = 0.03): void {
  const start = Math.floor(at * RATE);
  let phase = 0;
  for (let i = 0; start + i < out.length; i += 1) {
    const t = i / RATE;
    const fall = Math.exp(-t / decay);
    if (fall < 1e-4) break;
    phase += (TAU * (hz + drop * Math.exp(-t / dropTime))) / RATE;
    out[start + i]! += Math.sin(phase) * fall * Math.min(1, i / 40) * gain;
  }
}

/** Pieza metálica: parciales que no son múltiplos entre sí. */
function clank(out: Wave, rnd: () => number, at: number, hz: number, decay: number, gain: number): void {
  for (const [ratio, level] of [[1, 1], [1.51, 0.7], [2.27, 0.6], [3.43, 0.45], [4.9, 0.3]] as const) {
    tone(out, at, hz * ratio * (0.98 + rnd() * 0.04), decay / Math.sqrt(ratio), gain * level * 0.4);
  }
  burst(out, rnd, { at, decay: 0.004, gain: gain * 0.9, from: 4200, kind: 'bp' });
}

/** Satura con suavidad, deja el pico en `peak` y cierra los extremos. */
function finish(out: Wave, peak: number, drive = 1): Wave {
  let top = 1e-6;
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Math.tanh(out[i]! * drive);
    top = Math.max(top, Math.abs(out[i]!));
  }
  const tail = Math.min(out.length, Math.floor(0.02 * RATE));
  for (let i = 0; i < out.length; i += 1) out[i]! *= (peak / top) * Math.min(1, (out.length - 1 - i) / tail);
  return out;
}

interface Shot {
  seconds: number;
  thump: number;
  body: number;
  crack: number;
  tail: number;
  /** Brillo del chasquido y del cuerpo (Hz). */
  bright: number;
  drive: number;
}

const SHOTS = {
  pistol: { seconds: 0.9, thump: 0.9, body: 1.1, crack: 1, tail: 0.3, bright: 3400, drive: 2.4 },
  smg: { seconds: 0.55, thump: 0.65, body: 0.9, crack: 1.1, tail: 0.2, bright: 4000, drive: 2.2 },
  shotgun: { seconds: 1.4, thump: 1.5, body: 1.6, crack: 0.8, tail: 0.5, bright: 2300, drive: 3.2 },
} satisfies Record<string, Shot>;

function shot(s: Shot, rnd: () => number): Wave {
  const out = silence(s.seconds);
  // Chasquido, cuerpo, golpe grave y la cola que devuelve la calle.
  burst(out, rnd, { decay: 0.004, gain: 1.6 * s.crack, from: s.bright * 1.6, kind: 'high', attack: 0.0001 });
  burst(out, rnd, { decay: 0.035 + s.body * 0.02, gain: 2.2 * s.body, from: s.bright, to: 500 });
  tone(out, 0, 62, 0.055 + s.thump * 0.03, 1.3 * s.thump, 130, 0.018);
  burst(out, rnd, { at: 0.012, decay: s.seconds * 0.24, attack: 0.02, gain: 1.1 * s.tail, from: 1500, to: 320 });
  for (const [delay, level] of [[0.061, 0.5], [0.098, 0.35], [0.157, 0.24]] as const) {
    burst(out, rnd, { at: delay, decay: 0.045, attack: 0.004, gain: level * s.tail, from: 1300, to: 420 });
  }
  return finish(out, 0.95, s.drive);
}

type Maker = (rnd: () => number) => Wave;

const make = (seconds: number, peak: number, drive: number, fill: (out: Wave, rnd: () => number) => void): Maker => (rnd) => {
  const out = silence(seconds);
  fill(out, rnd);
  return finish(out, peak, drive);
};

/** Pisada: talón y, un instante después, la planta. */
const step = (hz: number, grit: number, thud: number, gap: number): Maker => make(0.26, 0.6, 1.1, (out, rnd) => {
  for (const [at, level] of [[0, 1], [gap, 0.55]] as const) {
    burst(out, rnd, { at, decay: 0.012, gain: level, from: hz, to: hz * 0.45, kind: 'bp', q: 1.2 });
    burst(out, rnd, { at, decay: 0.035, attack: 0.004, gain: grit * level, from: hz * 2.2, kind: 'bp' });
    tone(out, at, 78 + rnd() * 14, 0.028, thud * level, 40);
  }
});

export const RECIPES = {
  pistol: (rnd) => shot(SHOTS.pistol, rnd),
  smg: (rnd) => shot(SHOTS.smg, rnd),
  shotgun: (rnd) => shot(SHOTS.shotgun, rnd),
  empty: make(0.12, 0.5, 1, (out, rnd) => clank(out, rnd, 0, 2100, 0.012, 1)),
  magOut: make(0.22, 0.5, 1.2, (out, rnd) => {
    clank(out, rnd, 0, 1500, 0.016, 0.8);
    burst(out, rnd, { at: 0.03, decay: 0.05, attack: 0.02, gain: 0.5, from: 2600, kind: 'bp' });
  }),
  magIn: make(0.22, 0.65, 1.5, (out, rnd) => {
    burst(out, rnd, { decay: 0.03, attack: 0.015, gain: 0.4, from: 2200, kind: 'bp' });
    clank(out, rnd, 0.045, 1150, 0.02, 1.1);
    tone(out, 0.045, 190, 0.025, 0.7);
  }),
  rack: make(0.3, 0.65, 1.4, (out, rnd) => {
    burst(out, rnd, { decay: 0.025, attack: 0.012, gain: 0.7, from: 3000, kind: 'bp' });
    clank(out, rnd, 0.03, 1700, 0.018, 0.8);
    clank(out, rnd, 0.115, 1350, 0.026, 1.2);
    tone(out, 0.115, 230, 0.02, 0.5);
  }),
  pump: make(0.42, 0.75, 1.6, (out, rnd) => {
    burst(out, rnd, { decay: 0.045, attack: 0.02, gain: 0.8, from: 1700, kind: 'bp' });
    clank(out, rnd, 0.055, 880, 0.03, 1.1);
    burst(out, rnd, { at: 0.17, decay: 0.04, attack: 0.018, gain: 0.8, from: 2100, kind: 'bp' });
    clank(out, rnd, 0.225, 1050, 0.032, 1.3);
    tone(out, 0.225, 165, 0.03, 0.8);
  }),
  shell: make(0.2, 0.55, 1.3, (out, rnd) => {
    burst(out, rnd, { decay: 0.03, attack: 0.012, gain: 0.5, from: 1500, kind: 'bp' });
    clank(out, rnd, 0.05, 980, 0.018, 1);
  }),
  casing: make(0.5, 0.35, 1, (out, rnd) => {
    // Vaina de latón: tres botes cada vez más juntos.
    let at = 0;
    for (const level of [1, 0.55, 0.3, 0.16]) {
      clank(out, rnd, at, 3300 + rnd() * 500, 0.035, level);
      at += 0.075 + level * 0.09;
    }
  }),
  hull: make(0.4, 0.35, 1, (out, rnd) => {
    for (const [at, level] of [[0, 1], [0.13, 0.5], [0.21, 0.25]] as const) {
      burst(out, rnd, { at, decay: 0.014, gain: level, from: 1400, kind: 'bp', q: 2.5 });
      tone(out, at, 420, 0.012, level * 0.5);
    }
  }),
  hitStone: make(0.4, 0.7, 1.6, (out, rnd) => {
    burst(out, rnd, { decay: 0.012, gain: 1.6, from: 3600, to: 900, kind: 'bp' });
    burst(out, rnd, { at: 0.02, decay: 0.07, attack: 0.01, gain: 0.35, from: 2600, to: 900, kind: 'bp' });
    tone(out, 0, 210, 0.02, 0.6);
  }),
  hitMetal: make(0.6, 0.7, 1.4, (out, rnd) => {
    clank(out, rnd, 0, 620, 0.11, 1.2);
    burst(out, rnd, { decay: 0.02, gain: 0.8, from: 2600, kind: 'bp' });
    tone(out, 0, 140, 0.05, 0.8);
  }),
  hitWood: make(0.3, 0.7, 1.5, (out, rnd) => {
    burst(out, rnd, { decay: 0.014, gain: 1.1, from: 1600, to: 500, kind: 'bp' });
    tone(out, 0, 310, 0.03, 0.8);
    tone(out, 0, 540, 0.018, 0.5);
  }),
  hitEarth: make(0.3, 0.6, 1.2, (out, rnd) => {
    burst(out, rnd, { decay: 0.035, gain: 1.3, from: 900, to: 260 });
    burst(out, rnd, { at: 0.03, decay: 0.06, attack: 0.02, gain: 0.25, from: 3000, kind: 'bp' });
  }),
  hitGlass: make(0.7, 0.7, 1.2, (out, rnd) => {
    burst(out, rnd, { decay: 0.02, gain: 1.2, from: 5200, kind: 'high' });
    for (let i = 0; i < 16; i += 1) tone(out, rnd() * rnd() * 0.3, 2400 + rnd() * 4200, 0.02 + rnd() * 0.05, 0.12 + rnd() * 0.2);
  }),
  hitBody: make(0.25, 0.7, 1.6, (out, rnd) => {
    burst(out, rnd, { decay: 0.022, gain: 1.4, from: 1100, to: 260 });
    tone(out, 0, 95, 0.04, 0.9, 60);
  }),
  whoosh: make(0.3, 0.35, 1, (out, rnd) => {
    const filter = new Filter(1.4);
    for (let i = 0; i < out.length; i += 1) {
      const t = i / out.length;
      const swell = Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 3;
      out[i]! += filter.run(rnd() * 2 - 1, 420 + 1500 * swell).bp * swell;
    }
  }),
  punch: make(0.24, 0.8, 2, (out, rnd) => {
    burst(out, rnd, { decay: 0.018, gain: 1.6, from: 1700, to: 350 });
    tone(out, 0, 105, 0.045, 1, 90);
  }),
  blade: make(0.3, 0.6, 1.4, (out, rnd) => {
    burst(out, rnd, { decay: 0.03, attack: 0.006, gain: 0.8, from: 3800, to: 1500, kind: 'bp' });
    burst(out, rnd, { at: 0.02, decay: 0.03, gain: 0.9, from: 800, to: 300 });
  }),
  fall: make(0.5, 0.8, 1.6, (out, rnd) => {
    for (const [at, level] of [[0, 1], [0.13, 0.6]] as const) {
      burst(out, rnd, { at, decay: 0.05, attack: 0.004, gain: level, from: 600, to: 180 });
      tone(out, at, 62, 0.06, level, 50);
    }
    burst(out, rnd, { at: 0.03, decay: 0.09, attack: 0.03, gain: 0.25, from: 2200, kind: 'bp' });
  }),
  heart: make(0.5, 0.8, 1.2, (out) => {
    tone(out, 0, 46, 0.06, 1, 22);
    tone(out, 0.2, 40, 0.07, 0.7, 18);
  }),
  stepStone: step(1500, 0.35, 0.5, 0.055),
  stepEarth: step(650, 0.7, 0.45, 0.05),
  stepWood: step(820, 0.15, 1.1, 0.05),
  stepWater: make(0.42, 0.7, 1.5, (out, rnd) => {
    burst(out, rnd, { decay: 0.05, attack: 0.012, gain: 0.8, from: 1500, to: 500, kind: 'bp', q: 0.9 });
    burst(out, rnd, { at: 0.07, decay: 0.09, attack: 0.03, gain: 0.35, from: 3200, to: 1400, kind: 'bp', q: 1 });
    // Gotas que vuelven a caer.
    for (let i = 0; i < 4; i += 1) tone(out, 0.1 + rnd() * 0.2, 700 + rnd() * 900, 0.012, 0.12);
  }),
  splash: make(0.9, 0.8, 1.6, (out, rnd) => {
    burst(out, rnd, { decay: 0.16, attack: 0.015, gain: 1.1, from: 900, to: 300, kind: 'bp', q: 0.7 });
    burst(out, rnd, { at: 0.05, decay: 0.3, attack: 0.06, gain: 0.55, from: 3600, to: 1500, kind: 'bp', q: 0.8 });
    tone(out, 0, 90, 0.06, 0.6, 50);
  }),
  // Agua de la ducha: un tramo que se solapa con el siguiente.
  shower: make(1.5, 0.4, 1, (out, rnd) => {
    const [low, high] = [new Filter(0.7), new Filter(0.8)];
    for (let i = 0; i < out.length; i += 1) {
      const t = i / RATE;
      const n = rnd() * 2 - 1;
      out[i]! += (low.run(n, 1100).bp * 0.5 + high.run(n, 4200).bp * 0.8) * Math.min(1, t / 0.35, (1.5 - t) / 0.35);
    }
  }),
  // Un chorro que va llenando el vaso: sube de tono.
  pour: make(1.1, 0.4, 1, (out, rnd) => {
    const run = new Filter(0.25);
    for (let i = 0; i < out.length; i += 1) {
      const t = i / RATE;
      out[i]! += run.run(rnd() * 2 - 1, 500 + 900 * t).bp * 0.5 * Math.min(1, t / 0.08, (1.1 - t) / 0.15);
    }
    for (let i = 0; i < 12; i += 1) tone(out, 0.08 + i * 0.08, 380 + i * 45 + rnd() * 120, 0.02, 0.16);
  }),
  sip: make(0.4, 0.35, 0.7, (out, rnd) => {
    burst(out, rnd, { decay: 0.1, attack: 0.05, gain: 0.3, from: 1500, to: 2600, kind: 'bp', q: 2 });
    tone(out, 0.2, 210, 0.04, 0.5, 130);
  }),
  // Timbre del ascensor: dos notas limpias.
  ding: make(1, 0.4, 1, (out) => {
    tone(out, 0, 1046, 0.22, 0.6);
    tone(out, 0.2, 784, 0.3, 0.6);
  }),
  // Hojas que corren por su guía y topan.
  liftDoors: make(1.05, 0.45, 1.2, (out, rnd) => {
    const run = new Filter(0.8);
    for (let i = 0; i < out.length; i += 1) {
      const t = i / RATE;
      out[i]! += run.run(rnd() * 2 - 1, 420 + 200 * Math.sin(t * 3)).bp * 0.35 * Math.min(1, t / 0.15, Math.max(0, (0.95 - t) / 0.1));
    }
    tone(out, 0.92, 90, 0.04, 0.7, 70);
  }),
  // Motor y viento del hueco durante todo el viaje.
  liftRun: make(6, 0.35, 1, (out, rnd) => {
    const air = new Filter(0.6);
    let phase = 0;
    for (let i = 0; i < out.length; i += 1) {
      const t = i / RATE;
      const pace = Math.min(1, t / 0.9, Math.max(0, (6 - t) / 0.9));
      phase += (48 + 46 * pace) / RATE;
      out[i]! += (Math.sin(TAU * phase) * 0.35 + Math.sin(TAU * phase * 2.01) * 0.12 + air.run(rnd() * 2 - 1, 260 + 240 * pace).bp * 0.5) * pace;
    }
  }),
  doorOpen: make(0.35, 0.6, 1.4, (out, rnd) => {
    clank(out, rnd, 0, 760, 0.02, 0.9);
    burst(out, rnd, { at: 0.05, decay: 0.08, attack: 0.04, gain: 0.25, from: 900, kind: 'bp', q: 3 });
    tone(out, 0.01, 150, 0.03, 0.5);
  }),
  doorShut: make(0.5, 0.85, 1.8, (out, rnd) => {
    tone(out, 0, 74, 0.07, 1.2, 60);
    burst(out, rnd, { decay: 0.035, gain: 1.2, from: 900, to: 260 });
    clank(out, rnd, 0.012, 540, 0.03, 0.5);
  }),
  starter: make(0.95, 0.55, 1.5, (out, rnd) => {
    // Motor de arranque: gira a golpes hasta que prende.
    const filter = new Filter(1.6);
    let phase = 0;
    for (let i = 0; i < out.length; i += 1) {
      const t = i / RATE;
      const hz = 150 + 50 * t + 34 * Math.sin(TAU * 8.5 * t);
      phase += hz / RATE;
      const saw = 2 * (phase % 1) - 1;
      const pull = 0.55 + 0.45 * Math.sin(TAU * 8.5 * t);
      out[i]! += filter.run(saw * 0.8 + (rnd() - 0.5) * 0.7, 1150).bp * pull * Math.min(1, t / 0.03, (0.95 - t) / 0.12);
    }
  }),
  crash: make(1.2, 0.95, 2.6, (out, rnd) => {
    tone(out, 0, 56, 0.1, 1.6, 70);
    burst(out, rnd, { decay: 0.09, gain: 2, from: 2400, to: 380 });
    clank(out, rnd, 0.004, 310, 0.16, 1.1);
    clank(out, rnd, 0.05, 470, 0.13, 0.7);
    for (let i = 0; i < 9; i += 1) clank(out, rnd, 0.08 + rnd() * 0.45, 900 + rnd() * 2400, 0.03, 0.12 + rnd() * 0.2);
  }),
  carHit: make(0.5, 0.9, 2, (out, rnd) => {
    tone(out, 0, 70, 0.08, 1.4, 60);
    burst(out, rnd, { decay: 0.04, gain: 1.3, from: 1000, to: 260 });
    clank(out, rnd, 0.01, 280, 0.06, 0.5);
  }),
  alarm: make(1.04, 0.6, 1.8, (out) => {
    // Alarma de coche: dos subidas rápidas y una pausa, en bucle desde fuera.
    let phase = 0;
    for (let i = 0; i < out.length; i += 1) {
      const t = i / RATE;
      const u = (t % 0.42) / 0.42;
      phase += (980 + 1150 * u) / RATE;
      const on = t > 0.84 ? 0 : Math.min(1, u / 0.03, (1 - u) / 0.05);
      for (const k of [1, 3, 5]) out[i]! += (Math.sin(TAU * k * phase) / k) * 0.55 * on;
    }
  }),
  horn: make(0.62, 0.7, 1.8, (out) => {
    // Dos bocinas a una tercera, con el timbre áspero de un claxon viejo.
    for (let i = 0; i < out.length; i += 1) {
      const t = i / RATE;
      const on = Math.min(1, t / 0.012, (0.6 - t) / 0.05);
      if (on <= 0) continue;
      for (const hz of [392, 494]) for (let k = 1; k <= 6; k += 1) out[i]! += (Math.sin(TAU * hz * k * t + k) / k) * 0.4 * on;
    }
  }),
  whistle: make(0.95, 0.5, 1, (out, rnd) => {
    // Silbato con bolita: dos tonos muy juntos que trinan.
    const filter = new Filter(4);
    let a = 0;
    let b = 0;
    for (let i = 0; i < out.length; i += 1) {
      const t = i / RATE;
      const long = t > 0.26;
      const on = long ? Math.min(1, (t - 0.26) / 0.015, (0.93 - t) / 0.06) : Math.min(1, t / 0.012, (0.19 - t) / 0.02);
      if (on <= 0) continue;
      const trill = 0.5 + 0.5 * Math.sin(TAU * 34 * t);
      a += (2730 + 90 * trill) / RATE;
      b += (2960 + 90 * trill) / RATE;
      const breath = filter.run(rnd() * 2 - 1, 2850).bp * 0.25;
      out[i]! += (Math.sin(TAU * a) * 0.6 + Math.sin(TAU * b) * 0.45 + breath) * on * (0.45 + 0.55 * trill);
    }
  }),
  // Móvil: tono de llamada, aviso y pulsación.
  ring: make(1.1, 0.4, 1, (out) => {
    for (const [at, hz] of [[0, 659], [0.14, 784], [0.28, 988], [0.42, 784], [0.56, 988], [0.7, 1175]] as const) { tone(out, at, hz, 0.11, 0.6); tone(out, at, hz * 2, 0.05, 0.2); }
  }),
  ping: make(0.5, 0.35, 1, (out) => { tone(out, 0, 1047, 0.09, 0.6); tone(out, 0.09, 1568, 0.13, 0.5); }),
  tap: make(0.06, 0.35, 1, (out, rnd) => burst(out, rnd, { decay: 0.006, gain: 1, from: 2600, kind: 'bp' })),
  cuffs: make(0.7, 0.5, 1.2, (out, rnd) => {
    for (const start of [0, 0.34]) for (let i = 0; i < 6; i += 1) clank(out, rnd, start + i * 0.026, 2300 + i * 60, 0.012, 0.5 + i * 0.1);
  }),
} satisfies Record<string, Maker>;

export type SoundName = keyof typeof RECIPES;

/** Variantes de un sonido: el mismo golpe nunca suena dos veces igual. */
export function render(name: SoundName, variant = 0): Wave {
  let seed = 17 + variant * 7919;
  for (const letter of name) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  return RECIPES[name](mulberry32(seed));
}

/** Vueltas por minuto a las que está hecho el bucle del motor. */
export const ENGINE_RPM = 1500;

/**
 * Bucle de un motor de cuatro cilindros: cada explosión excita las resonancias
 * del escape. `load` 0 en vacío, 1 acelerando.
 */
export function engineLoop(load: number): Wave {
  const rnd = mulberry32(load > 0.5 ? 401 : 97);
  const cycles = 10;
  const cycle = Math.round((120 / ENGINE_RPM) * RATE);
  const out: Wave = new Float32Array(cycle * cycles);
  const uneven = [1, 0.86, 0.95, 0.8];
  const modes: readonly (readonly [number, number, number])[] = load > 0.5
    ? [[72, 0.02, 1], [148, 0.013, 0.8], [290, 0.008, 0.6], [610, 0.004, 0.4], [1250, 0.002, 0.25]]
    : [[66, 0.022, 1], [131, 0.013, 0.6], [270, 0.006, 0.3], [560, 0.003, 0.14]];
  for (let c = 0; c < cycles; c += 1) {
    for (let k = 0; k < 4; k += 1) {
      const start = Math.round((c + k / 4) * cycle + (rnd() - 0.5) * 40);
      const force = uneven[k]! * (0.92 + rnd() * 0.16);
      const length = Math.floor(0.09 * RATE);
      const filter = new Filter(0.9);
      for (let i = 0; i < length; i += 1) {
        const t = i / RATE;
        let v = 0;
        for (const [hz, decay, level] of modes) v += Math.sin(TAU * hz * t) * Math.exp(-t / decay) * level;
        v += filter.run(rnd() * 2 - 1, 900 + 900 * load).lp * Math.exp(-t / 0.006) * (0.25 + 0.45 * load);
        // El final del bucle se mezcla con el principio: no se oye la costura.
        const at = (((start + i) % out.length) + out.length) % out.length;
        out[at]! += v * force * Math.min(1, (length - i) / 400);
      }
    }
  }
  return loudness(out, 0.8, 1.2 + load);
}

/** Bucle de ruido filtrado: rodadura, derrape. */
export function noiseLoop(kind: 'tyre' | 'cobbles' | 'skid'): Wave {
  const rnd = mulberry32(kind.length * 131);
  const seconds = 2;
  const blend = Math.floor(0.2 * RATE);
  const size = seconds * RATE;
  const raw = new Float32Array(size + blend);
  const filter = new Filter(kind === 'skid' ? 7 : 0.7);
  const second = new Filter(5);
  let knock = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const n = rnd() * 2 - 1;
    if (kind === 'tyre') raw[i] = filter.run(n, 420).lp;
    else if (kind === 'cobbles') {
      // Golpeteo irregular de los adoquines.
      if (rnd() < 26 / RATE) knock = 0.6 + rnd() * 0.8;
      knock *= 0.9988;
      raw[i] = filter.run(n, 240).lp * (0.35 + knock * 1.6);
    } else {
      const t = i / RATE;
      const wobble = 1 + 0.03 * Math.sin(TAU * 11 * t) + 0.02 * Math.sin(TAU * 27 * t);
      raw[i] = filter.run(n, 930 * wobble).bp + second.run(n, 1480 * wobble).bp * 0.6 + n * 0.02;
    }
  }
  const out: Wave = new Float32Array(size);
  for (let i = 0; i < size; i += 1) {
    const w = i < blend ? i / blend : 1;
    out[i] = raw[i]! * Math.sqrt(w) + (i < blend ? raw[size + i]! * Math.sqrt(1 - w) : 0);
  }
  return loudness(out, 0.7, 1);
}

/** Como `finish`, pero sin cerrar los extremos: para bucles. */
function loudness(out: Wave, peak: number, drive: number): Wave {
  let top = 1e-6;
  for (const v of out) top = Math.max(top, Math.abs(v));
  let after = 1e-6;
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Math.tanh((out[i]! / top) * drive);
    after = Math.max(after, Math.abs(out[i]!));
  }
  for (let i = 0; i < out.length; i += 1) out[i]! *= peak / after;
  return out;
}

/** Respuesta de la calle o de una habitación, un canal por oído. */
export function echo(room: boolean, side: number): Wave {
  const rnd = mulberry32(room ? 55 + side : 77 + side);
  const out = silence(room ? 0.45 : 1.3);
  burst(out, rnd, { decay: room ? 0.09 : 0.26, attack: room ? 0.003 : 0.02, gain: 0.5, from: room ? 3800 : 2400, to: room ? 1400 : 600 });
  // Primeros rebotes en las fachadas.
  const walls = room ? [0.007, 0.013, 0.021] : [0.034, 0.052, 0.083, 0.121];
  walls.forEach((at, i) => burst(out, rnd, { at: at * (1 + side * 0.13), decay: 0.003, gain: 0.8 / (i + 1), from: 3000 }));
  return finish(out, 0.5);
}
