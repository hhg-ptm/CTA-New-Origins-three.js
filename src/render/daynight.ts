import * as THREE from 'three';

/** Minutos reales que dura un día completo. */
export const DAY_MINUTES = 12;

interface Key {
  hour: number;
  sun: number;
  sunPower: number;
  sky: number;
  zenith: number;
  hemi: number;
  hemiPower: number;
  /** 0 de día, 1 de noche: farolas y reflejos. */
  night: number;
}

const NIGHT: Omit<Key, 'hour'> = { sun: 0x9db4ff, sunPower: 1.15, sky: 0x1a2340, zenith: 0x070b1c, hemi: 0x6078bc, hemiPower: 0.95, night: 1 };
const KEYS: readonly Key[] = [
  { hour: 0, ...NIGHT },
  { hour: 5.5, ...NIGHT },
  { hour: 7, sun: 0xffa060, sunPower: 2.4, sky: 0xe8b496, zenith: 0x4c6fae, hemi: 0x8c9cc8, hemiPower: 0.9, night: 0.2 },
  { hour: 12, sun: 0xfff1d8, sunPower: 3.3, sky: 0xc6d0ea, zenith: 0x1f62c4, hemi: 0xbcd6ff, hemiPower: 1.1, night: 0 },
  { hour: 18.5, sun: 0xffa648, sunPower: 4.1, sky: 0xd8c6dc, zenith: 0x2a5cb4, hemi: 0x7d92e0, hemiPower: 1.0, night: 0 },
  { hour: 20.5, sun: 0xff6a3c, sunPower: 1.2, sky: 0x7a4a68, zenith: 0x1c2450, hemi: 0x6470b0, hemiPower: 0.85, night: 0.7 },
  { hour: 22, ...NIGHT },
  { hour: 24, ...NIGHT },
];

export class DayNight {
  hour = 11;
  night = 0;
  sunPower = 0;
  hemiPower = 0;
  readonly sunColor = new THREE.Color();
  readonly sky = new THREE.Color();
  readonly zenith = new THREE.Color();
  readonly hemiColor = new THREE.Color();
  /** Desplazamiento del sol (o de la luna) respecto al punto que ilumina. */
  readonly sunOffset = new THREE.Vector3();
  /** Hacia dónde se ve el sol o la luna: sale y se pone por el horizonte. La luz no baja tanto, para que las sombras no lo tapen todo. */
  readonly orb = new THREE.Vector3(0, 1, 0);
  /** Lo que hay en el cielo es la luna. */
  moon = false;
  private readonly other = new THREE.Color();

  get label(): string {
    const h = Math.floor(this.hour);
    const m = Math.floor((this.hour - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  update(dt: number): void {
    this.hour = (this.hour + (dt * 24) / (DAY_MINUTES * 60)) % 24;
    const next = KEYS.findIndex((k) => k.hour > this.hour);
    const a = KEYS[next - 1]!;
    const b = KEYS[next]!;
    const t = (this.hour - a.hour) / (b.hour - a.hour);
    const color = (out: THREE.Color, from: number, to: number): void => {
      out.set(from).lerp(this.other.set(to), t);
    };
    color(this.sunColor, a.sun, b.sun);
    color(this.sky, a.sky, b.sky);
    color(this.zenith, a.zenith, b.zenith);
    color(this.hemiColor, a.hemi, b.hemi);
    this.sunPower = THREE.MathUtils.lerp(a.sunPower, b.sunPower, t);
    this.hemiPower = THREE.MathUtils.lerp(a.hemiPower, b.hemiPower, t);
    this.night = THREE.MathUtils.lerp(a.night, b.night, t);

    // De 6 a 21 h cruza el sol de este a oeste; el resto, la luna.
    const day = this.hour >= 6 && this.hour < 21;
    const arc = day ? (this.hour - 6) / 15 : ((this.hour + 3) % 24) / 9;
    const angle = arc * Math.PI;
    this.sunOffset.set(Math.cos(angle) * 22, 8 + Math.sin(angle) * 22, 16).setLength(60);
    this.moon = !day;
    const up = THREE.MathUtils.degToRad(56 * Math.sin(angle) - 2.5);
    const flat = Math.hypot(this.sunOffset.x, this.sunOffset.z);
    this.orb.set((this.sunOffset.x / flat) * Math.cos(up), Math.sin(up), (this.sunOffset.z / flat) * Math.cos(up));
  }
}
