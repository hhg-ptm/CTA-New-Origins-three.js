import { Filter, RATE, type Wave } from './synth';

/** Quién lleva la sirena. Cada servicio suena distinto y se le reconoce sin verlo. */
export type Service = 'police' | 'medic' | 'fire';
/** `far`, de camino; `near`, abriéndose paso. */
export type Call = 'far' | 'near';

interface Siren {
  /** Vueltas del dibujo en el bucle, para que no se note que se repite. */
  turns: number;
  /** Segundos de cada vuelta. */
  period: number;
  /** Tono en Hz a lo largo de una vuelta, `u` de 0 a 1. */
  pitch(u: number): number;
  /** Cuánto satura el altavoz. */
  drive: number;
  /** Resonancias de la bocina del techo: frecuencia, estrechez y peso. */
  horn: readonly (readonly [number, number, number])[];
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Sube deprisa y cae despacio, como un rotor al que se le quita la corriente. */
const wail = (low: number, high: number, rise: number) => (u: number): number =>
  low * (high / low) ** (u < rise ? 1 - (1 - u / rise) ** 2.2 : (1 - smooth((u - rise) / (1 - rise))));
/** Dos notas; el paso de una a otra dura unas milésimas. */
const twoTone = (a: number, b: number, slide: number) => (u: number): number => {
  const up = Math.min(1, u / slide);
  const down = Math.min(1, Math.max(0, (u - 0.5) / slide));
  return a + (b - a) * (smooth(up) - smooth(down));
};

const LOUDSPEAKER = [[760, 2.2, 0.8], [1480, 2.6, 1], [2650, 3, 0.75]] as const;
const BIG_HORN = [[430, 1.8, 1], [980, 2.4, 0.9], [1900, 2.6, 0.5]] as const;

export const SIRENS: Record<Service, Record<Call, Siren>> = {
  // Policía: aullido largo y, cerca, el ladrido corto.
  police: {
    far: { turns: 1, period: 4.4, pitch: wail(610, 1480, 0.38), drive: 2.4, horn: LOUDSPEAKER },
    near: { turns: 8, period: 0.34, pitch: wail(640, 1520, 0.45), drive: 2.6, horn: LOUDSPEAKER },
  },
  // Ambulancia: las dos notas de siempre y, cerca, las mismas más seguidas y más altas.
  medic: {
    far: { turns: 2, period: 1.24, pitch: twoTone(448, 598, 0.02), drive: 1.7, horn: LOUDSPEAKER },
    near: { turns: 5, period: 0.46, pitch: twoTone(560, 840, 0.09), drive: 1.9, horn: LOUDSPEAKER },
  },
  // Bomberos: más grave, con la bocina grande. Aún no hay camión que la lleve.
  fire: {
    far: { turns: 2, period: 1.9, pitch: twoTone(330, 440, 0.03), drive: 2.8, horn: BIG_HORN },
    near: { turns: 1, period: 3.2, pitch: wail(300, 860, 0.42), drive: 3, horn: BIG_HORN },
  },
};

/** Servicios con algún vehículo en la calle. Solo se generan sus sirenas: al añadir un camión de bomberos, va aquí. */
export const ON_DUTY = ['police', 'medic'] as const satisfies readonly Service[];
export type OnDuty = typeof ON_DUTY[number];

const TOP_HZ = 6500;

/** Bucle de una sirena, sin costura: el tono da un número entero de vueltas y el altavoz ya viene sonando. */
export function sirenLoop(service: Service, call: Call): Wave {
  const s = SIRENS[service][call];
  const size = Math.round(s.turns * s.period * RATE);
  const step = new Float64Array(size);
  let cycles = 0;
  for (let i = 0; i < size; i += 1) {
    step[i] = s.pitch(((i * s.turns) / size) % 1) / RATE;
    cycles += step[i]!;
  }
  const fit = Math.round(cycles) / cycles;
  const horn = s.horn.map(([hz, q, level]) => ({ filter: new Filter(q), hz, level }));
  const out: Wave = new Float32Array(size);
  let top = 1e-6;
  // La primera pasada solo pone a vibrar la bocina.
  for (let pass = 0; pass < 2; pass += 1) {
    let phase = 0;
    for (let i = 0; i < size; i += 1) {
      const hz = step[i]! * RATE;
      // Onda casi cuadrada, con algún armónico par: así salen de un amplificador forzado.
      let raw = 0;
      for (let k = 1; k * hz < TOP_HZ && k <= 13; k += 1) {
        // Los de arriba entran y salen poco a poco según sube el tono.
        const edge = Math.min(1, (TOP_HZ - k * hz) / 900);
        raw += (Math.sin(2 * Math.PI * k * phase) / k) * (k % 2 ? 1 : 0.35) * edge;
      }
      phase = (phase + step[i]! * fit) % 1;
      const pushed = Math.tanh(raw * s.drive);
      let v = pushed * 0.16;
      for (const h of horn) v += h.filter.run(pushed, h.hz).bp * h.level;
      if (pass === 0) continue;
      out[i] = v;
      top = Math.max(top, Math.abs(v));
    }
  }
  for (let i = 0; i < size; i += 1) out[i]! *= 0.8 / top;
  return out;
}
