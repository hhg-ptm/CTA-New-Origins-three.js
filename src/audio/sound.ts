import { store } from '../core/storage';
import { ENGINE_RPM, RATE, type SoundName } from './synth';
import { Sirens, type Blare } from './siren';
import type { Rendered } from './worker';

export interface At {
  x: number;
  z: number;
}

export interface PlayOptions {
  gain?: number;
  /** Altura del sonido; se le suma una variación pequeña. */
  rate?: number;
  /** Retraso en segundos. */
  delay?: number;
  /** Distancia a la que se oye a la mitad, en metros. */
  reach?: number;
}

export interface CarSound {
  running: boolean;
  x: number;
  z: number;
  speed: number;
  /** Pedal: 0 suelto, 1 a fondo. */
  throttle: number;
  /** Deslizamiento de los neumáticos, 0..1. */
  slip: number;
  cobbles: boolean;
  /** Tono del motor: 1, el de un coche. */
  pitch?: number;
}

const VARIANTS = 3;
const MAX_VOICES = 28;
/** Pocos sonidos importan más: estos entran aunque no queden voces. */
const LOUD: ReadonlySet<SoundName> = new Set(['pistol', 'smg', 'shotgun', 'crash', 'carHit', 'whistle']);
/** Velocidad a la que se cambia de marcha (m/s). */
const GEARS = [0, 3.4, 6.2, 9, 14, 21, 30, 44, 60] as const;
const STORE_KEY = 'cta-sound-muted';

/** Vueltas del motor según la marcha en la que iría a esa velocidad. */
export function engineRpm(speed: number, throttle: number): number {
  const v = Math.abs(speed);
  let gear = 0;
  while (gear < GEARS.length - 2 && v > GEARS[gear + 1]!) gear += 1;
  const low = GEARS[gear]!;
  const t = Math.min(1, (v - low) / (GEARS[gear + 1]! - low));
  const base = gear === 0 ? 850 : 1700;
  return base + (3300 - base) * t + throttle * (v < 0.5 ? 500 : 250);
}

/** Atenuación y paneo de una fuente respecto a quien escucha. */
export function hear(listener: At, right: At, source: At, reach: number): { gain: number; pan: number; dull: number } {
  const dx = source.x - listener.x;
  const dz = source.z - listener.z;
  const dist = Math.hypot(dx, dz);
  const gain = 1 / (1 + (dist / reach) ** 1.6);
  const pan = Math.max(-0.85, Math.min(0.85, ((dx * right.x + dz * right.z) / 14)));
  return { gain, pan, dull: Math.max(900, 16000 * Math.exp(-dist / 22)) };
}

interface Loop {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** Reproduce los sonidos sintetizados; no hace nada hasta el primer clic o tecla. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private meter: AnalyserNode | null = null;
  private street: GainNode | null = null;
  private room: GainNode | null = null;
  private readonly bank = new Map<string, AudioBuffer>();
  private voices = 0;
  private listener: At = { x: 0, z: 0 };
  private right: At = { x: 1, z: 0 };
  private car: { idle: Loop; load: Loop; tyre: Loop; cobbles: Loop; skid: Loop; tone: BiquadFilterNode; pan: StereoPannerNode; send: GainNode } | null = null;
  private sirens: Sirens | null = null;
  private indoors = false;
  private rpm = 850;
  private started = -1;
  private wasRunning = false;
  muted = false;
  /** Cuántas veces ha sonado cada cosa, para las pruebas. */
  readonly played = new Map<SoundName, number>();

  constructor() {
    this.muted = store.getItem(STORE_KEY) === '1';
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Rendered>) => {
      if (data.key === 'done') {
        worker.terminate();
        return;
      }
      const buffer = new AudioBuffer({ length: data.channels[0]!.length, numberOfChannels: data.channels.length, sampleRate: RATE });
      data.channels.forEach((wave, i) => buffer.copyToChannel(wave, i));
      this.bank.set(data.key, buffer);
    };
    worker.postMessage(null);
    const wake = (): void => this.unlock();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  /** El navegador no deja sonar nada hasta que el usuario toca algo. */
  private unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE });
    this.ctx = ctx;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.14;
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.66;
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 2048;
    this.out.connect(limiter).connect(this.meter).connect(ctx.destination);
    this.street = ctx.createGain();
    this.street.gain.value = 0.5;
    this.room = ctx.createGain();
    this.room.gain.value = 0;
    this.wire();
  }

  /** Conecta ecos y bucles cuando ya están calculados. */
  private wire(): void {
    const { ctx } = this;
    if (!ctx || this.car || !['street', 'room', 'idle', 'load', 'tyre', 'cobbles', 'skid'].every((key) => this.bank.has(key))) return;
    for (const [key, send] of [['street', this.street!], ['room', this.room!]] as const) {
      const hall = ctx.createConvolver();
      hall.buffer = this.bank.get(key)!;
      send.connect(hall).connect(this.out!);
    }
    this.startCar(ctx);
    this.sirens = new Sirens(ctx, this.out!, this.street!, (service, call) => this.bank.get(`siren-${service}-${call}`));
  }

  /** Sirenas que se oyen, de la más cercana a la más lejana. */
  blare(list: readonly Blare[], count: number, dt: number): void {
    this.sirens?.update(list, count, this.listener, this.right, this.indoors, dt);
  }

  /** En pausa el juego no avanza: que no se queden sonando. */
  hush(): void {
    this.sirens?.hush();
  }

  get sirensOn(): number {
    return this.sirens?.sounding ?? 0;
  }

  /** Quién escucha, el eje derecho de la pantalla y si está bajo techo. */
  listen(x: number, z: number, right: At, indoors: boolean): void {
    this.listener = { x, z };
    this.right = { x: right.x, z: right.z };
    this.indoors = indoors;
    if (!this.ctx || !this.street || !this.room) return;
    const now = this.ctx.currentTime;
    this.street.gain.setTargetAtTime(indoors ? 0.12 : 0.5, now, 0.15);
    this.room.gain.setTargetAtTime(indoors ? 0.6 : 0, now, 0.15);
  }

  /** Suena una vez; sin `at`, junto a quien escucha. */
  play(name: SoundName, at: At | null = null, options: PlayOptions = {}): void {
    const { ctx, out } = this;
    if (!ctx || !out || ctx.state !== 'running') return;
    const heard = at ? hear(this.listener, this.right, at, options.reach ?? 9) : { gain: 1, pan: 0, dull: 16000 };
    const level = heard.gain * (options.gain ?? 1);
    if (level < 0.012 || (this.voices >= MAX_VOICES && !LOUD.has(name))) return;
    const buffer = this.bank.get(`${name}${Math.floor(Math.random() * VARIANTS)}`) ?? this.bank.get(`${name}0`);
    if (!buffer) return;
    this.played.set(name, (this.played.get(name) ?? 0) + 1);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = (options.rate ?? 1) * (0.96 + Math.random() * 0.08);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = heard.dull;
    const pan = ctx.createStereoPanner();
    pan.pan.value = heard.pan;
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(pan);
    pan.connect(out);
    pan.connect(this.street!);
    pan.connect(this.room!);
    this.voices += 1;
    source.onended = () => {
      this.voices -= 1;
      pan.disconnect();
    };
    source.start(ctx.currentTime + (options.delay ?? 0));
  }

  // --------------------------------------------------------------------- coche

  private loop(ctx: AudioContext, key: string, into: AudioNode): Loop {
    const source = ctx.createBufferSource();
    source.buffer = this.bank.get(key)!;
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(into);
    source.start();
    return { source, gain };
  }

  private startCar(ctx: AudioContext): void {
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 900;
    const pan = ctx.createStereoPanner();
    const send = ctx.createGain();
    send.gain.value = 0.25;
    tone.connect(pan);
    pan.connect(this.out!);
    pan.connect(send).connect(this.street!);
    this.car = {
      idle: this.loop(ctx, 'idle', tone),
      load: this.loop(ctx, 'load', tone),
      tyre: this.loop(ctx, 'tyre', pan),
      cobbles: this.loop(ctx, 'cobbles', pan),
      skid: this.loop(ctx, 'skid', pan),
      tone, pan, send,
    };
  }

  /** Motor, rodadura y derrape, cada fotograma. */
  drive(state: CarSound, dt: number): void {
    this.wire();
    const { ctx, car } = this;
    if (!ctx || !car) {
      this.wasRunning = state.running;
      return;
    }
    const now = ctx.currentTime;
    if (state.running && !this.wasRunning) {
      // Primero se cierra la puerta.
      this.play('starter', state, { gain: 0.55, delay: 0.4 });
      this.started = now + 1.15;
      this.rpm = 1900;
    }
    this.wasRunning = state.running;
    const alive = state.running && now >= this.started ? 1 : 0;
    const target = engineRpm(state.speed, state.throttle);
    // Sube deprisa y baja con inercia; el cambio de marcha se oye como una caída.
    this.rpm += (target - this.rpm) * (1 - Math.exp(-(target > this.rpm ? 7 : 5) * dt));
    const rate = (this.rpm / ENGINE_RPM) * (state.pitch ?? 1);
    const heard = hear(this.listener, this.right, state, 9);
    const set = (param: AudioParam, value: number, time = 0.04): void => {
      param.setTargetAtTime(value, now, time);
    };
    const rolling = Math.min(1, Math.abs(state.speed) / 9);
    set(car.idle.source.playbackRate, rate);
    set(car.load.source.playbackRate, rate);
    set(car.idle.gain.gain, alive * heard.gain * 0.34 * (1 - state.throttle * 0.6), alive ? 0.04 : 0.09);
    set(car.load.gain.gain, alive * heard.gain * 0.36 * state.throttle, 0.07);
    set(car.tone.frequency, 650 + rate * 500 + state.throttle * 1100);
    set(car.tyre.gain.gain, heard.gain * rolling * 0.22);
    set(car.tyre.source.playbackRate, 0.7 + rolling * 0.7);
    set(car.cobbles.gain.gain, state.cobbles ? heard.gain * rolling * 0.42 : 0);
    set(car.cobbles.source.playbackRate, 0.55 + rolling);
    set(car.skid.gain.gain, heard.gain * state.slip * 0.3, 0.05);
    set(car.skid.source.playbackRate, 0.85 + 0.25 * rolling);
    set(car.pan.pan, heard.pan);
  }

  /** Cambia entre con y sin sonido; se recuerda para la próxima vez. */
  toggle(): boolean {
    this.muted = !this.muted;
    store.setItem(STORE_KEY, this.muted ? '1' : '0');
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.66, this.ctx.currentTime, 0.02);
    return this.muted;
  }

  /** Volumen que sale ahora mismo (pico y eficaz), para comprobarlo sin oído. */
  level(): { state: string; peak: number; rms: number } {
    if (!this.ctx || !this.meter) return { state: 'locked', peak: 0, rms: 0 };
    const data = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(data);
    let peak = 0;
    let sum = 0;
    for (const v of data) {
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
    }
    return { state: this.ctx.state, peak, rms: Math.sqrt(sum / data.length) };
  }
}
