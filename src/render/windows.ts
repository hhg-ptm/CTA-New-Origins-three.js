import * as THREE from 'three';
import { mist } from './mist';

/**
 * Cristales con algo detrás. Cada hueco dibuja en el sombreador una habitación
 * en perspectiva: paredes, muebles, cortinas, una lámpara, a veces alguien. No
 * hay ni una malla dentro, y todos los de un edificio son una sola.
 */
export const WINDOW = { home: 0, shop: 1, office: 2, hall: 3, band: 4, pub: 5, clothes: 6, market: 7 } as const;
export type WindowKind = keyof typeof WINDOW;

/** Luz de dentro según la hora: parte de casas encendidas, comercios y oficinas. */
export const indoor = {
  /** Casas, comercios, oficinas y bares: de 0 a 1. */
  uLife: { value: new THREE.Vector4() },
  /** Luz del cielo que entra de la calle. */
  uDaylight: { value: new THREE.Color() },
  uNight: { value: 0 },
  uClock: { value: 0 },
};

/** [hora, casas, comercios, oficinas, bares] */
const HOURS: readonly (readonly [number, number, number, number, number])[] = [
  [0, 0.3, 0.05, 0.02, 1], [1.5, 0.14, 0.05, 0.02, 1], [3, 0.05, 0.05, 0.02, 0.4], [6, 0.08, 0.05, 0.02, 0.1], [7.3, 0.4, 0.12, 0.15, 0.3],
  [8.5, 0.24, 0.6, 0.75, 0.6], [9.5, 0.1, 1, 0.9, 0.8], [17, 0.12, 1, 0.8, 1], [19, 0.34, 1, 0.5, 1], [20.5, 0.62, 1, 0.24, 1],
  [21.2, 0.7, 0.62, 0.14, 1], [22, 0.7, 0.16, 0.07, 1], [23, 0.52, 0.08, 0.03, 1], [24, 0.3, 0.05, 0.02, 1],
];

/** Parte de luces encendidas a una hora: casas, comercios, oficinas y bares. */
export function lightsAt(hour: number): [homes: number, shops: number, offices: number, bars: number] {
  const h = ((hour % 24) + 24) % 24;
  const i = HOURS.findIndex((row) => row[0] > h);
  const [a, b] = [HOURS[i - 1]!, HOURS[i]!];
  const t = (h - a[0]) / (b[0] - a[0]);
  const at = (k: 1 | 2 | 3 | 4): number => a[k] + (b[k] - a[k]) * t;
  return [at(1), at(2), at(3), at(4)];
}

const SUNLIT = new THREE.Color(0xffe9cc);
/** Resplandor de los escaparates en la acera. */
let glow: THREE.MeshBasicMaterial | null = null;

export function shineIndoors(hour: number, night: number, clock: number, sky: THREE.Color, power: number): void {
  const [homes, shops, offices, bars] = lightsAt(hour);
  indoor.uLife.value.set(homes, shops, offices, bars);
  // Lo que entra de la calle es cielo más pared soleada: menos azul que el cielo solo.
  indoor.uDaylight.value.copy(sky).lerp(SUNLIT, 0.55).multiplyScalar(power);
  indoor.uNight.value = night;
  indoor.uClock.value = clock;
  if (glow) glow.opacity = night * 0.62;
}

/** Mancha de luz delante de un escaparate; `uv.y` se aleja del cristal. */
export function spillMaterial(): THREE.MeshBasicMaterial {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    const [u, v] = [((i % size) + 0.5) / size, (Math.floor(i / size) + 0.5) / size];
    const side = Math.min(1, Math.min(u, 1 - u) / 0.24);
    const k = 255 * (1 - v) ** 1.7 * side * side * (3 - 2 * side) * Math.min(1, v * 14);
    data.set([k, k, k, 255], i * 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  glow = new THREE.MeshBasicMaterial({ color: 0xffb765, map, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  glow.customProgramCacheKey = () => 'charco';
  // Se apaga a la vez que su escaparate.
  glow.onBeforeCompile = (shader) => {
    shader.uniforms.uLife = indoor.uLife;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 room;\nuniform vec4 uLife;\nvarying float vShine;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvShine = max(0.12, step(fract(room.z * 7.0), room.w == ${WINDOW.pub}.0 ? uLife.w : room.w == ${WINDOW.office}.0 ? uLife.z : uLife.y));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShine;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vShine;');
  };
  return glow;
}

const HEAD = `
varying vec2 vPane;
flat varying vec4 vRoom;
varying vec3 vPaneAt;
varying vec3 vPaneOut;
uniform vec4 uLife;
uniform vec3 uDaylight;
uniform float uNight;
uniform float uClock;
float die(float seed, float n) { return fract(sin(seed * 517.3 + n * 78.233) * 43758.5453); }
/** A qué hora enciende y apaga cada uno, de 0 (siempre de los primeros) a 1. */
float habit(float seed) { return fract(seed * 7.0); }
vec3 pick5(float k, vec3 a, vec3 b, vec3 c, vec3 d, vec3 e) { return k < 0.2 ? a : k < 0.4 ? b : k < 0.6 ? c : k < 0.8 ? d : e; }
/** Entrada en una caja: distancia, y eje de la cara en \`face\`. */
float crate(vec3 at, vec3 dir, vec3 mid, vec3 size, out float face) {
  vec3 inv = 1.0 / dir;
  vec3 a = (mid - size - at) * inv;
  vec3 b = (mid + size - at) * inv;
  vec3 lo = min(a, b);
  vec3 hi = max(a, b);
  float near = max(lo.x, max(lo.y, lo.z));
  float far = min(hi.x, min(hi.y, hi.z));
  face = near == lo.y ? 1.0 : near == lo.x ? 0.78 : 0.62;
  return near < far && near > 0.0 ? near : 1e5;
}
/** Silueta de alguien de pie, en metros desde los pies. */
float figure(vec2 q) {
  float head = length((q - vec2(0.0, 1.62)) * vec2(1.15, 1.0)) - 0.115;
  vec2 b = abs(q - vec2(0.0, 0.94)) - vec2(0.13 + 0.05 * smoothstep(0.5, 1.35, q.y), 0.42);
  float body = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.07;
  vec2 l = abs(vec2(abs(q.x) - 0.09, q.y - 0.3)) - vec2(0.035, 0.3);
  return min(min(head, body), length(max(l, 0.0)) - 0.03);
}
/** Color de lo que se ve por el hueco, ya iluminado. */
vec3 indoors(vec2 p, vec3 d, vec2 size, float seed, float kind, float blur) {
  bool wear = kind == 6.0;
  bool food = kind == 7.0;
  bool shop = kind == 1.0 || wear || food;
  bool office = kind == 2.0;
  bool pub = kind == 5.0;
  bool home = kind == 0.0;
  bool door = size.y > 1.8;
  float share = shop ? uLife.y : office ? uLife.z : pub ? uLife.w : kind == 3.0 ? 1.0 : uLife.x;
  // Cada cual enciende y apaga cuando le parece.
  float on = smoothstep(0.0, 0.02, share + 0.05 * sin(uClock * 0.011 * (1.0 + die(seed, 2.0)) + seed * 40.0) * step(0.02, share) - habit(seed));
  if (kind == 3.0) on = max(uNight, 0.35);
  float wide = size.x * 0.5 + (home ? 0.4 + die(seed, 3.0) * 1.3 : 0.06);
  float slide = home ? (die(seed, 4.0) - 0.5) * 0.8 : 0.0;
  float deep = home ? 2.6 + die(seed, 5.0) * 1.5 : shop || pub ? 3.4 : kind == 3.0 ? 3.0 : 4.2;
  float ground = shop || pub || door ? -0.05 : -0.92;
  float roof = size.y + (shop ? 0.25 : 0.32);
  vec3 at = vec3(p.x - size.x * 0.5 + slide, p.y, 0.0);
  vec3 dir = vec3(abs(d.x) < 1e-4 ? 1e-4 : d.x, abs(d.y) < 1e-4 ? 1e-4 : d.y, max(d.z, 1e-3));
  float tx = ((dir.x > 0.0 ? wide : -wide) - at.x) / dir.x;
  float ty = ((dir.y > 0.0 ? roof : ground) - at.y) / dir.y;
  float tz = deep / dir.z;
  float t = min(tx, min(ty, tz));
  vec3 hit = at + dir * t;
  float fine = 1.0 - smoothstep(0.02, 0.09, blur);

  vec3 wall = shop ? pick5(die(seed, 6.0), vec3(0.78, 0.75, 0.68), vec3(0.62, 0.7, 0.7), vec3(0.8, 0.68, 0.5), vec3(0.7, 0.66, 0.72), vec3(0.8))
    : office ? vec3(0.66, 0.68, 0.7) : pub ? vec3(0.34, 0.17, 0.1) : kind == 3.0 ? vec3(0.72, 0.64, 0.52)
    : pick5(die(seed, 6.0), vec3(0.78, 0.7, 0.56), vec3(0.8, 0.77, 0.7), vec3(0.55, 0.63, 0.52), vec3(0.78, 0.58, 0.42), vec3(0.55, 0.64, 0.72));
  vec3 color = wall;
  float shade = 1.0;
  if (t == ty) {
    if (dir.y > 0.0) color = vec3(0.8, 0.78, 0.74);
    else {
      vec3 plank = mix(vec3(0.36, 0.2, 0.1), vec3(0.5, 0.3, 0.16), fract(sin(floor(hit.x * 7.0) * 12.9) * 437.5));
      vec2 tile = floor(hit.xz * 2.6);
      vec3 terrazzo = mix(vec3(0.62, 0.56, 0.48), vec3(0.48, 0.42, 0.36), mod(tile.x + tile.y, 2.0));
      color = mix(vec3(0.44, 0.34, 0.25), home && die(seed, 7.0) < 0.6 ? plank : terrazzo, fine);
    }
  } else if (shop && fine > 0.0) {
    // Baldas con género: cajas, botes y ropa doblada.
    float along = t == tz ? hit.x : hit.z;
    float up = hit.y / 0.42;
    float row = floor(up);
    float step_ = 0.07 + 0.15 * die(seed, 8.0) * (0.6 + 0.8 * fract(sin(row * 31.7 + seed * 55.0) * 437.5));
    float item = floor(along / step_);
    float n = fract(sin(item * 91.7 + row * 47.1 + seed * 311.0) * 43758.5);
    vec3 goods = pick5(n, vec3(0.7, 0.2, 0.14), vec3(0.85, 0.66, 0.26), vec3(0.2, 0.4, 0.5), vec3(0.32, 0.5, 0.28), vec3(0.85, 0.82, 0.74));
    float tall = 0.45 + 0.45 * fract(n * 17.0);
    goods *= 0.55 + 0.45 * fract(n * 53.0);
    float full = step(fract(up), tall) * step(0.08, fract(along / step_)) * step(0.12, n);
    vec3 rack = mix(wall * 0.55, goods, full);
    rack = mix(rack, vec3(0.42, 0.28, 0.17), step(0.9, fract(up)));
    if (wear) {
      // Dos barras con prendas colgadas.
      float hang = hit.y / 1.0;
      float slot = floor(along / 0.085);
      float m = fract(sin(slot * 37.7 + floor(hang) * 91.3 + seed * 211.0) * 43758.5);
      vec3 garment = pick5(m, vec3(0.5, 0.14, 0.16), vec3(0.72, 0.66, 0.56), vec3(0.15, 0.21, 0.33), vec3(0.6, 0.45, 0.24), vec3(0.3, 0.36, 0.33)) * (0.75 + 0.35 * abs(fract(along / 0.085) - 0.5) * 2.0);
      rack = mix(wall, garment, step(0.9 - 0.35 - 0.3 * fract(m * 9.0), fract(hang)) * step(fract(hang), 0.9));
      rack = mix(rack, vec3(0.16), step(0.9, fract(hang)) * step(fract(hang), 0.93));
    }
    color = mix(wall, rack, step(0.0, hit.y) * step(hit.y, 1.9) * fine);
  } else if (pub && fine > 0.0) {
    float up = hit.y / 0.38;
    float n = fract(sin(floor((t == tz ? hit.x : hit.z) / 0.09) * 91.7 + floor(up) * 47.1) * 43758.5);
    vec3 glassy = pick5(n, vec3(0.6, 0.3, 0.08), vec3(0.2, 0.36, 0.16), vec3(0.75, 0.6, 0.3), vec3(0.4, 0.1, 0.08), vec3(0.6, 0.62, 0.6));
    color = mix(wall, glassy, step(fract(up), 0.6) * step(0.95, hit.y) * step(hit.y, 2.0) * fine * 0.85);
  } else if (t == tz) {
    // Al fondo, una puerta, un cuadro o una librería.
    float what = die(seed, 9.0);
    float place = (die(seed, 10.0) - 0.5) * wide;
    vec2 q = abs(hit.xy - vec2(place, ground + (what < 0.35 ? 1.02 : 1.6)));
    if (what < 0.35) color = mix(color, vec3(0.45, 0.28, 0.16), step(max(q.x / 0.42, q.y / 1.02), 1.0));
    else if (what < 0.75) {
      color = mix(color, vec3(0.28, 0.18, 0.1), step(max(q.x / 0.36, q.y / 0.27), 1.0));
      color = mix(color, pick5(die(seed, 11.0), vec3(0.35, 0.5, 0.6), vec3(0.65, 0.4, 0.25), vec3(0.4, 0.5, 0.3), vec3(0.8, 0.7, 0.5), vec3(0.5, 0.3, 0.35)), step(max(q.x / 0.31, q.y / 0.22), 1.0));
    } else {
      float n = fract(sin(floor(hit.x / 0.07) * 71.3 + floor(hit.y / 0.32) * 19.1) * 43758.5);
      vec3 books = pick5(n, vec3(0.5, 0.16, 0.12), vec3(0.2, 0.3, 0.42), vec3(0.62, 0.5, 0.3), vec3(0.2, 0.32, 0.22), vec3(0.2, 0.13, 0.08));
      color = mix(color, mix(vec3(0.34, 0.22, 0.14), books, fine), step(q.x / 0.65, 1.0));
    }
    shade = 0.95;
  } else shade = 0.82;

  // Un mueble grande: mesa, sofá, cama, mostrador.
  float face;
  vec3 mid = shop || pub ? vec3((die(seed, 12.0) - 0.5) * wide * 0.7, ground + 0.5, 1.9) : vec3((die(seed, 12.0) - 0.5) * wide * 1.1, ground + 0.38, deep * 0.5);
  vec3 half_ = shop || pub ? vec3(wide * 0.45, 0.5, 0.3) : vec3(0.5 + die(seed, 13.0) * 0.5, 0.26 + die(seed, 14.0) * 0.16, 0.42);
  float tb = crate(at, dir, mid, half_, face);
  if (tb < t && kind != 3.0) {
    t = tb;
    hit = at + dir * t;
    color = pub ? vec3(0.3, 0.15, 0.08) : office ? vec3(0.58, 0.46, 0.34) : pick5(die(seed, 15.0), vec3(0.46, 0.28, 0.16), vec3(0.3, 0.36, 0.42), vec3(0.55, 0.24, 0.2), vec3(0.62, 0.56, 0.46), vec3(0.3, 0.36, 0.26));
    shade = face;
  }
  // Muestras en primer plano del escaparate: maniquíes o expositores.
  if (shop) {
    if (wear || (!food && die(seed, 16.0) < 0.12)) {
      float tm = 0.5 / dir.z;
      vec3 m = at + dir * tm;
      float slot = 0.8;
      float cell = floor(m.x / slot);
      vec2 q = vec2(m.x - (cell + 0.5) * slot, m.y - ground);
      if (tm < t && figure(q) < 0.0 && abs((cell + 0.5) * slot) < wide - 0.3) {
        t = tm;
        hit = m;
        float n = fract(sin(cell * 33.1 + seed * 91.0) * 4375.5);
        color = q.y > 1.48 ? vec3(0.8, 0.72, 0.62) : q.y > 0.85 ? pick5(n, vec3(0.6, 0.15, 0.15), vec3(0.85, 0.8, 0.7), vec3(0.16, 0.26, 0.4), vec3(0.75, 0.55, 0.25), vec3(0.35, 0.45, 0.35)) : pick5(fract(n * 7.0), vec3(0.12, 0.13, 0.17), vec3(0.45, 0.35, 0.25), vec3(0.2, 0.27, 0.4), vec3(0.5), vec3(0.3, 0.2, 0.2));
        shade = 1.0;
      }
    } else {
      float rise = food ? 0.42 : 0.2;
      float ts = crate(at, dir, vec3(0.0, ground + rise, 0.42 + (food ? 0.15 : 0.0)), vec3(wide, rise, food ? 0.45 : 0.3), face);
      if (ts < t) {
        t = ts;
        hit = at + dir * t;
        vec2 cell = floor(hit.xz / vec2(0.28, 0.24));
        float n = fract(sin(cell.x * 57.1 + cell.y * 13.7 + seed * 77.0) * 43758.5);
        vec2 q = abs(fract(hit.xz / vec2(0.28, 0.24)) - 0.5);
        if (food) {
          // Cajas de fruta: cada una, de lo suyo, a montones.
          vec2 box_ = floor(hit.xz / vec2(0.42, 0.31));
          float f = fract(sin(box_.x * 57.1 + box_.y * 13.7 + seed * 77.0) * 43758.5);
          vec2 b = abs(fract(hit.xz / vec2(0.42, 0.31)) - 0.5);
          vec3 fruit = pick5(f, vec3(0.85, 0.36, 0.06), vec3(0.62, 0.08, 0.06), vec3(0.3, 0.46, 0.1), vec3(0.85, 0.68, 0.14), vec3(0.42, 0.5, 0.2));
          fruit *= 0.6 + 0.55 * smoothstep(0.5, 0.1, length(fract(hit.xz / 0.075) - 0.5));
          color = mix(vec3(0.5, 0.34, 0.18), mix(fruit, pick5(f, vec3(0.8, 0.36, 0.08), vec3(0.6, 0.1, 0.08), vec3(0.3, 0.46, 0.12), vec3(0.8, 0.66, 0.16), vec3(0.42, 0.5, 0.2)) * 0.8, 1.0 - fine), step(max(b.x, b.y), 0.45) * step(0.99, face));
        } else color = mix(vec3(0.55, 0.47, 0.38), pick5(n, vec3(0.75, 0.25, 0.16), vec3(0.9, 0.75, 0.35), vec3(0.3, 0.5, 0.6), vec3(0.4, 0.55, 0.28), vec3(0.9, 0.88, 0.82)), step(max(q.x, q.y), 0.36) * step(0.99, face) * step(0.2, n) * fine);
        shade = face;
      }
    }
  }
  // Alguien en casa: va y viene despacio, o se queda mirando.
  float who = die(seed, 17.0);
  if ((home || shop || office || pub) && on > 0.5 && who < (home ? 0.34 : 0.55)) {
    float zone = home ? deep * 0.3 + 0.25 : 2.35;
    float tp = zone / dir.z;
    vec3 m = at + dir * tp;
    float stroll = who < 0.17 ? sin(uClock * 0.21 + seed * 60.0) * wide * 0.7 : (die(seed, 18.0) - 0.5) * wide + sin(uClock * 0.7 + seed * 9.0) * 0.04;
    vec2 q = vec2(m.x - stroll, m.y - ground);
    float s = figure(q);
    if (tp < t && s < 0.0) {
      t = tp;
      hit = m;
      color = length(q - vec2(0.0, 1.62)) < 0.14 ? (q.y > 1.66 ? vec3(0.14, 0.09, 0.06) : vec3(0.7, 0.48, 0.36)) : q.y > 0.88 ? pick5(die(seed, 19.0), vec3(0.62, 0.2, 0.18), vec3(0.25, 0.36, 0.5), vec3(0.75, 0.7, 0.6), vec3(0.3, 0.42, 0.3), vec3(0.6, 0.45, 0.25)) : vec3(0.16, 0.18, 0.24);
      shade = 0.95;
    }
  }

  // Lámpara: tono cálido o frío según la casa; en algunas solo está la tele.
  float tint = die(seed, 20.0);
  vec3 lamp = shop ? (tint < 0.7 ? vec3(1.0, 0.86, 0.66) : vec3(0.9, 0.95, 1.0)) : office ? vec3(0.86, 0.94, 1.0) : pub ? vec3(1.0, 0.56, 0.24)
    : tint < 0.45 ? vec3(1.0, 0.7, 0.38) : tint < 0.72 ? vec3(1.0, 0.82, 0.58) : tint < 0.88 ? vec3(0.95, 0.94, 0.86) : vec3(0.3, 0.46, 0.85);
  bool tv = home && tint >= 0.88;
  float power = tv ? 0.62 + 0.3 * die(floor(uClock * 2.3 + seed * 50.0), 3.0) + 0.12 * sin(uClock * 9.0 + seed * 20.0) : pub ? 0.75 : shop || office ? 1.05 : 0.72 + 0.4 * die(seed, 21.0);
  vec3 bulb = tv ? vec3(-wide * 0.7, ground + 0.8, deep * 0.6) : vec3(home ? (die(seed, 22.0) - 0.5) * wide * 0.7 : clamp(hit.x, -wide, wide), roof - 0.42, deep * 0.46);
  vec3 away = hit - bulb;
  float lit = power / (1.0 + dot(away, away) * (home ? 0.26 : 0.12));
  // De día la luz entra por el hueco y se pierde hacia el fondo.
  float daylight = exp(-hit.z * 0.62) * (0.35 + 0.65 * smoothstep(-1.0, 1.4, hit.y)) * 0.4;
  float security = shop ? 0.16 * uNight : 0.012;
  vec3 light = lamp * lit * on * 1.15 * mix(shop || pub ? 0.7 : 0.45, 1.0, uNight) + uDaylight * daylight + vec3(0.9, 0.8, 0.7) * security * (1.0 - on);
  vec3 seen = color * shade * light;
  if (home && !tv) {
    // La pantalla de la lámpara, que es lo que más brilla.
    float along = max(0.0, dot(bulb - at, dir));
    vec3 gap = at + dir * along - bulb;
    float ball = length(gap * vec3(1.0, 1.35, 1.0));
    seen += lamp * on * (smoothstep(0.2, 0.15, ball) * step(along, t + 0.3) * 1.5 + 0.1 / (1.0 + ball * ball * 14.0));
  } else if (!home && !pub && t == ty && dir.y > 0.0) seen += lamp * on * step(0.72, abs(fract(hit.z * 0.8) - 0.5) * 2.0) * 0.9;

  // Lo que cuelga junto al cristal.
  if (home || office) {
    float veil = die(seed, 23.0);
    vec3 cloth = pick5(die(seed, 24.0), vec3(0.86, 0.82, 0.74), vec3(0.8, 0.62, 0.42), vec3(0.62, 0.3, 0.24), vec3(0.45, 0.55, 0.6), vec3(0.6, 0.64, 0.46));
    float u = p.x / size.x;
    float v = p.y / size.y;
    float fold = 0.8 + 0.2 * mix(0.5, sin(p.x * 46.0 + sin(p.y * 2.0 + seed * 30.0) * 0.8), fine);
    vec3 through = lamp * on * power * (0.5 + 0.2 * v) * mix(0.4, 1.0, uNight) + uDaylight * 0.32;
    if (office) {
      float down = step(1.0 - die(seed, 25.0) * 0.8, v);
      seen = mix(seen, vec3(0.8, 0.8, 0.76) * through * 0.75, down * mix(0.6, step(0.3, fract(p.y * 16.0)), fine) * 0.85);
    } else if (veil < 0.34) {
      // Visillo de lado a lado: se adivina lo de dentro.
      seen = mix(seen * 0.85, vec3(0.88, 0.85, 0.78) * fold * through * 0.72, 0.62);
    } else if (veil < 0.78) {
      float part = 0.12 + 0.16 * die(seed, 26.0);
      float cover = max(step(u, part), step(1.0 - part, u));
      seen = mix(seen, cloth * fold * through * 0.62, cover);
    } else if (veil < 0.9) seen = mix(seen, cloth * through * 0.6, step(1.0 - 0.3 - 0.5 * die(seed, 25.0), v));
  }
  return seen;
}
`;

const BODY = `
vec3 outward = normalize(vPaneOut);
vec3 sideways = vec3(outward.z, 0.0, -outward.x);
vec3 ray = normalize(vPaneAt - cameraPosition);
vec3 inside = vec3(dot(ray, sideways), ray.y, max(0.02, -dot(ray, outward)));
vec2 paneSize = vRoom.xy;
vec2 pane = vPane;
float seed = vRoom.z;
float kind = floor(vRoom.w + 0.5);
float blur = max(fwidth(vPane.x), fwidth(vPane.y));
vec3 view;
float reveal = 1.0;
if (kind == 4.0) {
  // De lejos: ventanas sueltas en una banda, sin nada que ver dentro.
  float pitch = paneSize.x / max(1.0, floor(paneSize.x / 2.9 + 0.3));
  float cell = floor(pane.x / pitch);
  float x = pane.x - (cell + 0.5) * pitch;
  if (abs(x) > 0.68) discard;
  float own = fract(seed + cell * 0.377);
  float on = step(habit(own), uLife.x);
  view = pick5(die(own, 20.0), vec3(1.0, 0.7, 0.38), vec3(1.0, 0.82, 0.58), vec3(1.0, 0.74, 0.44), vec3(0.95, 0.92, 0.82), vec3(0.4, 0.55, 0.9)) * on * 0.5 * (0.6 + 0.5 * die(own, 21.0)) * max(uNight, 0.25) + uDaylight * 0.07;
} else {
  view = indoors(pane, inside, paneSize, seed, kind, blur);
  // El grueso del muro hace sombra arriba y a un lado.
  vec2 rim = min(pane, paneSize - pane);
  reveal = mix(0.5, 1.0, smoothstep(0.0, 0.07, rim.x)) * mix(0.4, 1.0, smoothstep(0.0, 0.13, paneSize.y - pane.y));
}
// El cristal devuelve algo de calle y de cielo; de refilón, mucho más.
float glance = 0.05 + 0.6 * pow(1.0 - inside.z, 4.0);
float bend = reflect(ray, outward).y;
float ripple = 0.5 + 0.5 * sin(dot(vPaneAt, vec3(0.7, 1.9, 0.6)) * 0.9 + seed * 20.0);
vec3 street = mix(vec3(0.34, 0.31, 0.28), vec3(0.6, 0.68, 0.8), smoothstep(-0.55, 0.15, bend + (ripple - 0.5) * 0.3)) * uDaylight;
float streak = smoothstep(0.02, 0.05, fract((pane.x + pane.y * 0.6) * 0.42 + seed)) * smoothstep(0.3, 0.26, fract((pane.x + pane.y * 0.6) * 0.42 + seed));
view = mix(view * reveal, street, clamp(glance + 0.05 + streak * 0.06 * (1.0 - uNight), 0.0, 0.7));
`;

export function windowMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: 0x0c0f12, roughness: 0.12, metalness: 0, envMapIntensity: 0.35 });
  material.name = 'Ventana';
  material.customProgramCacheKey = () => 'ventana';
  material.onBeforeCompile = (shader) => {
    mist(shader);
    Object.assign(shader.uniforms, indoor);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 room;\nvarying vec2 vPane;\nflat varying vec4 vRoom;\nvarying vec3 vPaneAt;\nvarying vec3 vPaneOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = uv;\nvRoom = room;\nvPaneAt = (modelMatrix * vec4(position, 1.0)).xyz;\nvPaneOut = mat3(modelMatrix) * normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${HEAD}`)
      .replace('#include <emissivemap_fragment>', `${BODY}\ntotalEmissiveRadiance += view;`);
  };
  return material;
}
