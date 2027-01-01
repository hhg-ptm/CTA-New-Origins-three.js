import type { Call, Service } from './sirenWave';

export type { Call, Service } from './sirenWave';

/** Una sirena en marcha: de qué servicio, dónde y con qué toque. */
export interface Blare {
  /** Quién es: mientras no cambie, sigue sonando sin cortarse. */
  id: object;
  service: Service;
  call: Call;
  x: number;
  z: number;
}

/** Más de tres a la vez son ruido. */
export const MAX_SIRENS = 3;
/** Distancia a la que se oye a la mitad y a partir de la que ya no. */
const REACH_M = 42;
export const HEARD_M = 320;
const SOUND_MS = 343;

/** Cómo llega una sirena: la distancia la baja y le quita brillo antes que fuerza. */
export function carried(dist: number): { gain: number; dull: number } {
  if (dist >= HEARD_M) return { gain: 0, dull: 700 };
  return { gain: (1 / (1 + (dist / REACH_M) ** 1.5)) * Math.min(1, (HEARD_M - dist) / 60), dull: 700 + 11000 * Math.exp(-dist / 75) };
}

/** Doppler: sube al acercarse y baja al alejarse. `closing`, m/s hacia quien escucha. */
export const doppler = (closing: number): number => SOUND_MS / (SOUND_MS - Math.max(-60, Math.min(60, closing)));

/** Toque de quien va solo: aullido de camino y corto cerca de la gente, cambiando de vez en cuando. */
export const callAt = (clock: number, dist: number): Call => (dist < 45 ? clock % 9 < 5 : clock % 17 > 14.5) ? 'near' : 'far';

interface Voice {
  id: object | null;
  service: Service;
  call: Call;
  source: AudioBufferSourceNode;
  fade: GainNode;
}

interface Seat {
  voice: Voice | null;
  dist: number;
  closing: number;
  filter: BiquadFilterNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

/** Hasta tres sirenas a la vez, cada una con su sitio, su distancia y su Doppler. */
export class Sirens {
  private readonly seats: Seat[] = [];

  constructor(private readonly ctx: AudioContext, out: AudioNode, street: AudioNode, private readonly wave: (service: Service, call: Call) => AudioBuffer | undefined) {
    for (let i = 0; i < MAX_SIRENS; i += 1) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const pan = ctx.createStereoPanner();
      filter.connect(gain).connect(pan);
      pan.connect(out);
      pan.connect(street);
      this.seats.push({ voice: null, dist: 0, closing: 0, filter, gain, pan });
    }
  }

  /** Cuántas suenan ahora. */
  get sounding(): number {
    return this.seats.reduce((n, s) => n + (s.voice ? 1 : 0), 0);
  }

  /** Cada paso, con las `count` primeras de `list`, de la más cercana a la más lejana. */
  update(list: readonly Blare[], count: number, ear: { x: number; z: number }, right: { x: number; z: number }, indoors: boolean, dt: number): void {
    const now = this.ctx.currentTime;
    for (const seat of this.seats) {
      let still = false;
      for (let i = 0; i < count; i += 1) if (seat.voice && list[i]!.id === seat.voice.id) still = true;
      if (seat.voice && !still) this.release(seat);
    }
    for (let i = 0; i < count; i += 1) {
      const at = list[i]!;
      let seat = this.seats.find((s) => s.voice?.id === at.id);
      const dx = at.x - ear.x;
      const dz = at.z - ear.z;
      const dist = Math.hypot(dx, dz);
      if (!seat) {
        seat = this.seats.find((s) => !s.voice);
        if (!seat) continue;
        Object.assign(seat, { dist, closing: 0 });
      }
      if (seat.voice?.call !== at.call || seat.voice.service !== at.service) {
        this.release(seat);
        this.start(seat, at);
      }
      if (!seat.voice) continue;
      // Un salto (taxi, teletransporte) no es velocidad.
      const speed = dt > 0 ? (seat.dist - dist) / dt : 0;
      seat.closing += ((Math.abs(speed) < 90 ? speed : 0) - seat.closing) * (1 - Math.exp(-6 * dt));
      seat.dist = dist;
      const heard = carried(dist);
      seat.gain.gain.setTargetAtTime(heard.gain * (indoors ? 0.2 : 0.42), now, 0.06);
      seat.filter.frequency.setTargetAtTime(indoors ? Math.min(900, heard.dull) : heard.dull, now, 0.08);
      seat.pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, (dx * right.x + dz * right.z) / Math.max(14, dist))), now, 0.06);
      seat.voice.source.playbackRate.setTargetAtTime(doppler(seat.closing), now, 0.05);
    }
  }

  /** Calla todas: pausa, mapa abierto o fin de la partida. */
  hush(): void {
    for (const seat of this.seats) this.release(seat);
  }

  private start(seat: Seat, { id, service, call }: Blare): void {
    const buffer = this.wave(service, call);
    if (!buffer) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const fade = this.ctx.createGain();
    fade.gain.value = 0;
    fade.gain.setTargetAtTime(1, this.ctx.currentTime, 0.03);
    source.connect(fade).connect(seat.filter);
    source.start();
    seat.voice = { id, service, call, source, fade };
  }

  private release(seat: Seat): void {
    if (!seat.voice) return;
    const { source, fade } = seat.voice;
    const now = this.ctx.currentTime;
    fade.gain.setTargetAtTime(0, now, 0.05);
    source.onended = () => fade.disconnect();
    source.stop(now + 0.4);
    seat.voice = null;
  }
}
