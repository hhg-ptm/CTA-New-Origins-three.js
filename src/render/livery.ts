import * as THREE from 'three';
import { mulberry32 } from '../core/rng';
import type { VinylName } from '../game/tuning';

/**
 * Rotulación y vinilos: un dibujo por modelo que el shader proyecta sobre la
 * chapa desde los lados, arriba, delante y detrás. Así vale igual para el coche
 * entero y para el que lleva las piezas sueltas y abolladas.
 */
export interface Livery {
  map: { value: THREE.Texture };
  /** 0 sin rotular, 1 entera. */
  amount: { value: number };
  /** Lo que se encoge el dibujo para que quepa un vehículo largo: los demás van a tamaño natural. */
  fit: { value: number };
  /** Lo que lleva la pintura por debajo: color de refilón con su fuerza, y cuánto chispea. */
  pearl: { value: THREE.Vector4 };
  flake: { value: number };
}

const plainCoat = (): Pick<Livery, 'pearl' | 'flake'> => ({ pearl: { value: new THREE.Vector4() }, flake: { value: 0 } });

/** Píxeles por metro del dibujo. */
const PPM = 240;
const WIDTH = 2048;
const HEIGHT = 1024;
/** Media longitud cubierta y altura del borde superior de los paneles, en metros. */
const HALF_LONG = WIDTH / PPM / 4;
const TOP = 1.7;
/** Fila en la que acaban los laterales y empiezan techo, frente y trasera. */
const ROW = 384;
const REAR_X = 1504;

const blank = ((): THREE.Texture => {
  const texture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  texture.needsUpdate = true;
  return texture;
})();

export const noLivery = (): Livery => ({ map: { value: blank }, amount: { value: 0 }, fit: { value: 1 }, ...plainCoat() });

export const LIVERY_VERTEX = {
  pars: 'varying vec3 vPanel;\nvarying vec3 vPanelNormal;',
  main: 'vPanel = position;\nvPanelNormal = normal;',
} as const;

/**
 * Roces y chapa doblada. `aWear` lleva en cada vértice lo rozado y lo arrugado: la geometría que no lo trae
 * da cero, así que un coche nuevo y uno golpeado usan el mismo programa y no hay nada que compilar al chocar.
 */
const WEAR_VERTEX = { pars: 'attribute vec2 aWear;\nvarying vec2 vWear;', main: 'vWear = aWear;' } as const;
const WEAR_FRAGMENT = {
  pars: `varying vec2 vWear;
float wearHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wearNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wearHash(i), wearHash(i + vec2(1.0, 0.0)), f.x), mix(wearHash(i + vec2(0.0, 1.0)), wearHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** Pintura saltada (x) y chapa viva (y): rayas largas en el sentido de la marcha, y de través en el morro. */
vec2 scuffed() {
  if (vWear.x < 0.01) return vec2(0.0);
  vec3 n = abs(vPanelNormal);
  vec2 at = n.z > 0.72 ? vec2(vPanel.x + vPanel.y * 0.35, vPanel.y - vPanel.x * 0.2) : n.y > 0.75 ? vec2(vPanel.z, vPanel.x) : vec2(vPanel.z, vPanel.y + vPanel.z * 0.03);
  float patches = wearNoise(at * vec2(2.2, 7.0));
  float lines = wearNoise(at * vec2(3.0, 95.0)) * 0.6 + wearNoise(at * vec2(9.0, 260.0)) * 0.4;
  float k = lines * 0.62 + patches * 0.38;
  float edge = 0.86 - vWear.x * 0.44;
  return vec2(smoothstep(edge, edge + 0.07, k), smoothstep(edge + 0.09, edge + 0.17, k));
}`,
  main: 'vec2 scuff = scuffed();\ndiffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(0.34, 0.33, 0.32), scuff.x * 0.85), vec3(0.5, 0.5, 0.51), scuff.y);',
  normal: `if (vWear.y > 0.001) {
  vec3 facet = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  normal = normalize(mix(normal, facet, min(0.8, vWear.y)));
}`,
  rough: 'roughnessFactor = mix(roughnessFactor, 0.62, max(scuff.x, vWear.y * 0.35));',
  metal: 'metalnessFactor = mix(metalnessFactor, 0.75, scuff.y);',
} as const;

export const LIVERY_FRAGMENT = {
  pars: `varying vec3 vPanel;
varying vec3 vPanelNormal;
uniform sampler2D uLivery;
uniform float uLiveryOn;
uniform float uLiveryFit;
uniform vec4 uPearl;
uniform float uFlake;
/** Perlado y chispas; donde hay vinilo, no. */
vec3 coated(vec3 base, vec3 normal, float bare) {
  float facing = abs(dot(normalize(vViewPosition), normal));
  base = mix(base, uPearl.rgb, uPearl.a * bare * (1.0 - smoothstep(0.15, 0.72, facing)));
  if (uFlake > 0.0) {
    // Cada chispa ocupa siempre algo más de un píxel: ni se funde de lejos ni parece gravilla de cerca.
    float reach = max(length(fwidth(vPanel)), 1e-5);
    float cell = exp2(ceil(log2(max(reach * 1.6, 0.0016))));
    vec3 at = floor(vPanel / cell);
    float spark = fract(sin(dot(at, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    base *= 1.0 + uFlake * bare * (1.0 - smoothstep(0.0012, 0.0075, reach)) * (spark * spark * 0.55 - 0.18);
  }
  return base;
}
vec4 liveryAt() {
  vec3 n = abs(vPanelNormal);
  vec3 panel = vPanel * uLiveryFit;
  // Lo más alto que el dibujo repite su borde.
  float high = min(panel.y, ${(TOP - 0.01).toFixed(2)});
  vec3 dx = dFdx(panel);
  vec3 dy = dFdy(panel);
  const vec2 k = vec2(${(PPM / WIDTH).toFixed(6)}, ${(PPM / HEIGHT).toFixed(6)});
  const float row = ${(ROW / HEIGHT).toFixed(6)};
  vec2 at;
  vec2 gx;
  vec2 gy;
  if (n.y > 0.75) {
    at = vec2((panel.z + ${HALF_LONG.toFixed(5)}) * k.x, row + (1.0 - panel.x) * k.y);
    gx = vec2(dx.z, -dx.x) * k;
    gy = vec2(dy.z, -dy.x) * k;
  } else if (n.z > 0.72) {
    float way = vPanelNormal.z > 0.0 ? 1.0 : -1.0;
    at = vec2((way > 0.0 ? 0.5 : ${(REAR_X / WIDTH).toFixed(6)}) + (1.0 + panel.x * way) * k.x, row + (${TOP.toFixed(1)} - high) * k.y);
    gx = vec2(dx.x * way, -dx.y) * k;
    gy = vec2(dy.x * way, -dy.y) * k;
  } else {
    float way = vPanelNormal.x > 0.0 ? -1.0 : 1.0;
    at = vec2((way < 0.0 ? 0.0 : 0.5) + (${HALF_LONG.toFixed(5)} + panel.z * way) * k.x, (${TOP.toFixed(1)} - high) * k.y);
    gx = vec2(dx.z * way, -dx.y) * k;
    gy = vec2(dy.z * way, -dy.y) * k;
  }
  return textureGrad(uLivery, at, gx, gy);
}`,
  main: 'vec4 livery = liveryAt();\nlivery.a *= uLiveryOn;',
} as const;

/** Añade la rotulación a la pintura de un coche de piezas sueltas. */
export function withLivery(material: THREE.MeshStandardMaterial, livery: Livery, fog: (shader: { uniforms: Record<string, THREE.IUniform> }) => void): void {
  material.userData.livery = livery;
  material.customProgramCacheKey = () => 'car-paint';
  material.onBeforeCompile = (shader) => {
    fog(shader);
    Object.assign(shader.uniforms, { uLivery: livery.map, uLiveryOn: livery.amount, uLiveryFit: livery.fit, uPearl: livery.pearl, uFlake: livery.flake });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${LIVERY_VERTEX.pars}\n${WEAR_VERTEX.pars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${LIVERY_VERTEX.main}\n${WEAR_VERTEX.main}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LIVERY_FRAGMENT.pars}\n${WEAR_FRAGMENT.pars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${LIVERY_FRAGMENT.main}\ndiffuseColor.rgb = mix(diffuseColor.rgb, livery.rgb, livery.a);\n${WEAR_FRAGMENT.main}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${WEAR_FRAGMENT.rough}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${WEAR_FRAGMENT.metal}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${WEAR_FRAGMENT.normal}`)
      .replace('#include <lights_physical_fragment>', 'diffuseColor.rgb = coated(diffuseColor.rgb, normal, (1.0 - livery.a) * (1.0 - scuff.x));\n#include <lights_physical_fragment>');
  };
}

// ----------------------------------------------------------------- dibujo

/** Panel en metros, con el origen abajo a la izquierda y la Y hacia arriba. */
class Panel {
  constructor(readonly g: CanvasRenderingContext2D, private readonly x: number, private readonly y: number, readonly w: number, readonly h: number) {}

  inside(paint: () => void): void {
    const { g } = this;
    g.save();
    g.beginPath();
    g.rect(this.x, this.y, this.w * PPM, this.h * PPM);
    g.clip();
    g.translate(this.x, this.y + this.h * PPM);
    g.scale(PPM, -PPM);
    paint();
    g.restore();
  }

  poly(color: string, ...points: readonly (readonly [number, number])[]): void {
    const { g } = this;
    g.fillStyle = color;
    g.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.fill();
  }

  /** `size` es la altura de las mayúsculas y `width`, si se da, el ancho que ocupa. */
  text(value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', width?: number): void {
    const { g } = this;
    g.save();
    g.translate(x, y);
    // Se dibuja grande y se encoge: las fuentes de menos de un píxel no se pintan.
    const k = size / 72;
    g.font = '700 100px "Bahnschrift", "Barlow Condensed", "Arial Narrow", sans-serif';
    g.textAlign = align;
    const wide = g.measureText(value).width * k;
    g.scale(width ? (k * width) / wide : k, -k);
    g.fillStyle = color;
    g.fillText(value, 0, 0);
    g.restore();
  }
}

interface Sheet {
  /** `u(z)` da la posición horizontal de un punto del coche en ese lateral. */
  side(paint: (panel: Panel, u: (z: number) => number) => void): void;
  /** X hacia delante desde el final del coche; Y hacia la izquierda del conductor. */
  roof(paint: (panel: Panel) => void): void;
  front(paint: (panel: Panel) => void): void;
  rear(paint: (panel: Panel) => void): void;
}

const cache = new Map<string, THREE.Texture>();

function sheet(id: string, paint: (s: Sheet) => void): THREE.Texture {
  const known = cache.get(id);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext('2d')!;
  const at = (x: number, y: number, w: number, h: number, draw: (panel: Panel) => void): void => {
    const panel = new Panel(g, x, y, w, h);
    panel.inside(() => draw(panel));
  };
  const long = HALF_LONG * 2;
  const tall = ROW / PPM;
  paint({
    side(draw) {
      at(0, 0, long, tall, (p) => draw(p, (z) => HALF_LONG - z));
      at(WIDTH / 2, 0, long, tall, (p) => draw(p, (z) => HALF_LONG + z));
    },
    roof: (draw) => at(0, ROW, long, 2, draw),
    front: (draw) => at(WIDTH / 2, ROW, 2, tall, draw),
    rear: (draw) => at(REAR_X, ROW, 2, tall, draw),
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = 8;
  cache.set(id, texture);
  return texture;
}

/** Los paneles empiezan a esta altura del suelo. */
const FLOOR = TOP - ROW / PPM;
const LOCAL_BLUE = '#1d4fa8';
const YELLOW = '#f5d615';
const BLACK = '#15161a';
const WHITE = '#eef0f2';

/** Escudo de la ciudad en un óvalo, simplificado: castillo y león. */
function crest(p: Panel, x: number, y: number, size: number): void {
  const { g } = p;
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  // Haz de rayos plateados.
  for (let i = 0; i < 32; i += 1) {
    const a = (i / 32) * Math.PI * 2;
    const r = i % 2 ? 0.68 : 0.6;
    p.poly(i % 2 ? '#aeb4bb' : '#d3d8dd', [0, 0], [Math.cos(a - 0.11) * r, Math.sin(a - 0.11) * r * 1.16], [Math.cos(a + 0.11) * r, Math.sin(a + 0.11) * r * 1.16]);
  }
  const oval = (rx: number, ry: number, color: string): void => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  oval(0.47, 0.57, '#b8923a');
  oval(0.45, 0.55, '#f6f4ee');
  oval(0.33, 0.42, '#b8923a');
  g.save();
  g.beginPath();
  g.ellipse(0, 0, 0.31, 0.4, 0, 0, Math.PI * 2);
  g.clip();
  p.poly('#a3202a', [-0.4, -0.5], [0, -0.5], [0, 0.5], [-0.4, 0.5]);
  p.poly('#eceae4', [0, -0.5], [0.4, -0.5], [0.4, 0.5], [0, 0.5]);
  // Castillo de tres torres.
  const gold = '#e2b13c';
  p.poly(gold, [-0.26, -0.2], [-0.03, -0.2], [-0.03, 0.02], [-0.26, 0.02]);
  for (const [x0, w, h] of [[-0.265, 0.065, 0.13], [-0.18, 0.075, 0.22], [-0.09, 0.065, 0.13]] as const) {
    p.poly(gold, [x0, 0], [x0 + w, 0], [x0 + w, h], [x0, h]);
    for (let i = 0; i < 3; i += 1) p.poly(gold, [x0 - 0.008 + i * (w + 0.016) / 3, h], [x0 - 0.008 + (i + 0.6) * (w + 0.016) / 3, h], [x0 - 0.008 + (i + 0.6) * (w + 0.016) / 3, h + 0.03], [x0 - 0.008 + i * (w + 0.016) / 3, h + 0.03]);
  }
  p.poly('#4c1218', [-0.17, -0.2], [-0.12, -0.2], [-0.12, -0.09], [-0.145, -0.06], [-0.17, -0.09]);
  // León rampante, en silueta.
  const red = '#8c2b4e';
  p.poly(red, [0.1, -0.22], [0.15, -0.22], [0.15, -0.1], [0.2, -0.03], [0.21, 0.08], [0.17, 0.17], [0.09, 0.16], [0.06, 0.1], [0.1, 0.07], [0.09, -0.02], [0.05, -0.03], [0.05, -0.06], [0.11, -0.07]);
  p.poly(red, [0.09, 0.05], [0.04, 0.09], [0.03, 0.06], [0.08, 0.02]);
  p.poly(red, [0.18, -0.1], [0.22, -0.2], [0.25, -0.2], [0.21, -0.06]);
  p.poly(red, [0.2, -0.02], [0.26, 0.05], [0.24, 0.17], [0.27, 0.2], [0.23, 0.22], [0.22, 0.17], [0.235, 0.06]);
  g.restore();
  g.restore();
}

/** Damero de `rows` filas con el pie en `y`. */
function checks(p: Panel, x0: number, x1: number, y: number, rows: number, size: number, odd: string, even: string): void {
  for (let i = 0; x0 + i * size < x1; i += 1) for (let k = 0; k < rows; k += 1) {
    const [x, z] = [x0 + i * size, Math.min(x1, x0 + (i + 1) * size)];
    p.poly((i + k) % 2 ? odd : even, [x, y + k * size], [z, y + k * size], [z, y + (k + 1) * size], [x, y + (k + 1) * size]);
  }
}

/** Texto en techo o capó, en la `z` del coche; `ahead`: se lee desde delante. */
function across(p: Panel, z: number, ahead: boolean, paint: () => void): void {
  const { g } = p;
  g.save();
  g.translate(HALF_LONG + z, 1);
  g.rotate(ahead ? Math.PI / 2 : -Math.PI / 2);
  paint();
  g.restore();
}

/**
 * Coche de la Policía Local de Cáceres, visto en fotos de la Plaza Mayor: blanco,
 * damero azul y blanco bajo las ventanillas, amarillo que sube hacia atrás por
 * las puertas, escudo de la ciudad y 092.
 */
export function policeLivery(unit: number): Livery {
  const map = sheet(`police-${unit}`, (s) => {
    s.side((p, u) => {
      const y = (height: number): number => height - FLOOR;
      // Barrido amarillo: nace fino en la aleta, llena el bajo de las puertas y remonta hasta el piloto.
      p.poly(YELLOW, [u(0.98), y(0.3)], [u(0.98), y(0.42)], [u(0.3), y(0.5)], [u(-0.4), y(0.6)], [u(-1), y(0.69)], [u(-1.6), y(0.75)], [u(-2.1), y(0.77)], [u(-2.1), y(0.64)], [u(-1.6), y(0.6)], [u(-1), y(0.42)], [u(-0.86), y(0.3)]);
      const [a, b] = [u(-2.1), u(1.92)].sort((m, n) => m - n) as [number, number];
      checks(p, a, b, y(0.775), 3, 0.036, LOCAL_BLUE, WHITE);
      // Escudo hacia el morro en los dos lados, y la leyenda detrás.
      crest(p, u(0.62), y(0.61), 0.23);
      p.text('POLICÍA', u(0.12), y(0.665), 0.085, LOCAL_BLUE, 'center', 0.56);
      p.text('LOCAL', u(0.12), y(0.555), 0.085, LOCAL_BLUE, 'center', 0.42);
      p.text('092', u(-0.62), y(0.665), 0.085, LOCAL_BLUE, 'center', 0.24);
      p.text(`C-${unit}`, u(1.42), y(0.735), 0.03, BLACK, 'center');
    });
    s.roof((p) => {
      across(p, -1.0, false, () => p.text(`C-${unit}`, 0, 0, 0.36, LOCAL_BLUE, 'center', 0.74));
      across(p, 1.36, true, () => p.text('POLICÍA', 0, -0.02, 0.15, LOCAL_BLUE, 'center', 0.86));
      across(p, 1.62, true, () => p.text('LOCAL', 0, 0, 0.12, LOCAL_BLUE, 'center', 0.5));
    });
    s.rear((p) => {
      const y = (height: number): number => height - FLOOR;
      p.poly(YELLOW, [0.1, y(0.44)], [1.9, y(0.44)], [1.9, y(0.7)], [0.1, y(0.7)]);
      for (const at of [y(0.44), y(0.655)]) checks(p, 0.1, 1.9, at, 1, 0.045, LOCAL_BLUE, WHITE);
      p.text('POLICÍA LOCAL', 1, y(0.87), 0.055, LOCAL_BLUE, 'center', 0.6);
      p.text('092', 1.56, y(0.535), 0.075, LOCAL_BLUE, 'center', 0.2);
    });
  });
  return { map: { value: map }, amount: { value: 1 }, fit: { value: 1 }, ...plainCoat() };
}

/** Azul marino de los coches de la Nacional. */
export const NATIONAL_BLUE = 0x101b3d;
const NAVY = '#101b3d';
const FLAG_RED = '#b3202a';
const FLAG_YELLOW = '#f0b81e';

/** Bandera a lo largo de una franja; `lean` la inclina. */
function flag(p: Panel, x0: number, x1: number, y: number, tall: number, lean = 0): void {
  const strip = (color: string, from: number, to: number): void => p.poly(color, [x0 + lean * from, y + tall * from], [x1 + lean * from, y + tall * from], [x1 + lean * to, y + tall * to], [x0 + lean * to, y + tall * to]);
  strip(FLAG_RED, 0, 1);
  strip(FLAG_YELLOW, 0.25, 0.75);
}

/** Emblema propio del cuerpo: estrella plateada con un disco azul. */
function star(p: Panel, x: number, y: number, size: number): void {
  const { g } = p;
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.42 : 0.56;
    p.poly(i % 2 ? '#b3bac3' : '#e4e8ec', [0, 0], [Math.cos(a - 0.36) * 0.26, Math.sin(a - 0.36) * 0.26], [Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a + 0.36) * 0.26, Math.sin(a + 0.36) * 0.26]);
  }
  for (const [r, color] of [[0.24, '#e2b13c'], [0.21, '#1d3270'], [0.09, '#e2b13c']] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Techo blanco: de dónde a dónde va, y desde qué altura son blancos los montantes. */
const WHITE_TOP = { nacional: [0.42, -1.72, 0.955], zeta: [0.36, -1.62, 0.955], furgon: [0.62, -2.62, 1.12] } as const;
export type NationalKind = keyof typeof WHITE_TOP;

/**
 * Coche de la Policía Nacional: azul oscuro con el techo y los montantes blancos,
 * la leyenda en dos líneas, la bandera y el 091. El emblema es propio.
 */
export function nationalLivery(unit: number, kind: NationalKind): Livery {
  const [ahead, behind, belt] = WHITE_TOP[kind];
  const map = sheet(`national-${kind}-${unit}`, (s) => {
    s.side((p, u) => {
      const y = (height: number): number => height - FLOOR;
      p.poly(WHITE, [0, y(belt)], [p.w, y(belt)], [p.w, p.h], [0, p.h]);
      // Se lee de izquierda a derecha en los dos lados: `at` va en ese sentido.
      const middle = u(-0.03);
      if (kind === 'nacional') {
        // Bandera cruzada en la puerta delantera, por detrás de la aleta.
        const way = Math.sign(u(1) - u(0));
        for (const [color, from, wide] of [[FLAG_RED, 0, 0.26], [FLAG_YELLOW, 0.065, 0.13]] as const) {
          const x = u(0.62) + way * (from - 0.13);
          p.poly(color, [x - way * 0.16, 0], [x + way * (wide - 0.16), 0], [x + way * (wide + 0.2), y(belt)], [x + way * 0.2, y(belt)]);
        }
        p.text('POLICÍA', u(-0.28), y(0.69), 0.125, WHITE, 'center', 0.92);
        p.text('NACIONAL', u(-0.28), y(0.52), 0.125, WHITE, 'center', 0.92);
      } else {
        // El furgón es más alto de chapa y lleva una protección de plástico abajo.
        const up = kind === 'furgon' ? 0.17 : 0;
        p.text('POLICÍA', middle - 0.13, y(0.68 + up), 0.15, WHITE, 'center', 1.06);
        flag(p, middle + 0.45, middle + 0.7, y(0.69 + up), 0.13);
        p.text('NACIONAL', middle, y(0.47 + up), 0.15, WHITE, 'center', 1.32);
      }
      p.text('091', u(kind === 'furgon' ? -2.12 : 1.72), y(kind === 'furgon' ? 0.76 : 0.6), 0.07, WHITE, 'center', 0.17);
      if (kind !== 'furgon') for (let i = 0; i < 9; i += 1) p.poly('#c9ced6', [u(0.86 - i * 0.2), y(0.31)], [u(0.74 - i * 0.2), y(0.31)], [u(0.74 - i * 0.2), y(0.335)], [u(0.86 - i * 0.2), y(0.335)]);
    });
    s.roof((p) => {
      p.poly(WHITE, [HALF_LONG + behind, 0], [HALF_LONG + ahead, 0], [HALF_LONG + ahead, 2], [HALF_LONG + behind, 2]);
      across(p, -1.0, false, () => p.text(`Z-${unit}`, 0, 0, 0.36, NAVY, 'center', 0.72));
      across(p, 1.5, true, () => {
        p.text('POLICÍA', -0.1, 0, 0.13, WHITE, 'center', 0.72);
        flag(p, 0.3, 0.5, 0.005, 0.12);
      });
      across(p, 1.74, true, () => star(p, 0, 0.02, 0.2));
    });
    s.front((p) => p.poly(WHITE, [0, belt + 0.04 - FLOOR], [2, belt + 0.04 - FLOOR], [2, p.h], [0, p.h]));
    s.rear((p) => {
      const y = (height: number): number => height - FLOOR;
      p.poly(WHITE, [0, y(belt)], [2, y(belt)], [2, p.h], [0, p.h]);
      p.text('POLICÍA', 0.5, y(0.63), 0.07, WHITE, 'center', 0.4);
      p.text('NACIONAL', 0.5, y(0.53), 0.07, WHITE, 'center', 0.4);
      flag(p, 1.32, 1.5, y(0.55), 0.1);
      p.text('091', 1.62, y(0.56), 0.08, WHITE, 'center', 0.18);
    });
  });
  return { map: { value: map }, amount: { value: 1 }, fit: { value: 1 }, ...plainCoat() };
}

// ---------------------------------------------------------------- ambulancia

const MEDIC_GREEN = '#0b6b50';
const MEDIC_LIME = '#dbe81e';
const MEDIC_BLUE = '#1d5fb0';
const MEDIC_ORANGE = '#ee6a1c';
/** Mide más de cinco metros: el dibujo va a menor escala para que quepa entera. */
const LONG_FIT = 0.72;

/** Estrella de la vida: tres barras cruzadas y la vara con la serpiente. */
function lifeStar(p: Panel, x: number, y: number, size: number): void {
  const { g } = p;
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  for (const [grow, color] of [[0.045, '#ffffff'], [0, MEDIC_BLUE]] as const) for (let i = 0; i < 3; i += 1) {
    const [sin, cos] = [Math.sin((i * Math.PI) / 3), Math.cos((i * Math.PI) / 3)];
    const [w, h] = [0.145 + grow, 0.5 + grow];
    p.poly(color, ...([[-w, -h], [w, -h], [w, h], [-w, h]] as const).map(([a, b]) => [a * cos - b * sin, a * sin + b * cos] as const));
  }
  p.poly('#ffffff', [-0.022, -0.4], [0.022, -0.4], [0.022, 0.4], [-0.022, 0.4]);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 0.05;
  g.beginPath();
  g.moveTo(0.02, -0.33);
  g.bezierCurveTo(-0.2, -0.24, -0.16, -0.12, 0, -0.07);
  g.bezierCurveTo(0.2, 0, 0.16, 0.12, 0, 0.15);
  g.bezierCurveTo(-0.14, 0.19, -0.12, 0.3, 0.05, 0.3);
  g.stroke();
  g.restore();
}

/** Triángulo del 112. */
function emergency(p: Panel, x: number, y: number, size: number): void {
  // Bandera al viento por detrás: verde, blanca y negra.
  ['#17181b', '#ffffff', '#1a8a4a'].forEach((color, i) => {
    const up = i * 0.2 - 0.12;
    p.poly(color, [x + size * 0.05, y + size * (up - 0.05)], [x + size * 0.92, y + size * (up + 0.32)], [x + size * 0.8, y + size * (up + 0.5)], [x + size * 0.05, y + size * (up + 0.16)]);
    p.poly(color, [x - size * 0.05, y + size * (up - 0.05)], [x - size * 0.8, y + size * (up - 0.12)], [x - size * 0.66, y + size * (up + 0.04)], [x - size * 0.05, y + size * (up + 0.16)]);
  });
  p.poly(MEDIC_ORANGE, [x - size * 0.62, y - size * 0.45], [x + size * 0.62, y - size * 0.45], [x, y + size * 0.62]);
  p.text('112', x, y - size * 0.32, size * 0.42, BLACK, 'center', size * 0.72);
}

/** Ambulancia de emergencias de Extremadura, vista en fotos: blanca, damero verde y amarillo, frente amarillo y 112. */
export function ambulanceLivery(): Livery {
  const k = LONG_FIT;
  const y = (height: number): number => height * k - FLOOR;
  const map = sheet('ambulance', (s) => {
    s.side((p, along) => {
      const u = (z: number): number => along(z * k);
      const span = (from: number, to: number): [number, number] => [Math.min(u(from), u(to)), Math.max(u(from), u(to))];
      const [tail, nose] = span(-2.95, 2.4);
      // Bajos negros hasta media rueda, filete amarillo y damero hasta la cintura.
      p.poly('#17181b', [0, 0], [p.w, 0], [p.w, y(0.66)], [0, y(0.66)]);
      p.poly('#f0c21a', [tail, y(0.64)], [nose, y(0.64)], [nose, y(0.7)], [tail, y(0.7)]);
      checks(p, ...span(-2.95, 2.0), y(0.7), 3, 0.15 * k, MEDIC_GREEN, MEDIC_LIME);
      checks(p, ...span(-2.95, 0.72), y(1.93), 3, 0.08 * k, MEDIC_GREEN, MEDIC_LIME);
      // Al final del costado, una franja amarilla de arriba abajo.
      const [a, b] = span(-2.95, -2.5);
      p.poly(MEDIC_LIME, [a, y(1.15)], [b, y(1.15)], [b, y(1.93)], [a, y(1.93)]);
      lifeStar(p, u(-0.82), y(1.55), 0.44 * k);
      // Escudo sanitario: cuadro verde con las siglas y el nombre al lado.
      const x = u(-1.52);
      p.poly(MEDIC_GREEN, [x - 0.27 * k, y(1.37)], [x - 0.09 * k, y(1.37)], [x - 0.09 * k, y(1.53)], [x - 0.27 * k, y(1.53)]);
      p.poly('#7fc4a4', [x - 0.27 * k, y(1.55)], [x - 0.13 * k, y(1.55)], [x - 0.09 * k, y(1.66)], [x - 0.13 * k, y(1.75)], [x - 0.24 * k, y(1.72)]);
      p.text('SES', x - 0.18 * k, y(1.405), 0.085 * k, '#ffffff', 'center', 0.155 * k);
      ['Servicio', 'Extremeño', 'de Salud'].forEach((word, i) => p.text(word, x - 0.055 * k, y(1.53 - i * 0.075), 0.052 * k, '#5c6a68', 'left'));
      emergency(p, u(-2.18), y(1.55), 0.34 * k);
    });
    s.roof((p) => {
      const at = (z: number): number => HALF_LONG + z * k;
      // Capó amarillo con el borde de delante blanco.
      p.poly(MEDIC_LIME, [at(1.2), 0], [at(1.93), 0], [at(1.99), 1], [at(1.93), 2], [at(1.2), 2]);
      across(p, 1.68 * k, true, () => emergency(p, 0, 0.03, 0.24 * k));
      across(p, -1.5 * k, false, () => p.text('112', 0, 0, 0.3 * k, MEDIC_GREEN, 'center', 0.85 * k));
      across(p, -2.45 * k, false, () => lifeStar(p, 0, 0, 0.62 * k));
    });
    s.front((p) => {
      p.poly(MEDIC_LIME, [0, y(1.6)], [2, y(1.6)], [2, p.h], [0, p.h]);
      p.poly(MEDIC_LIME, [0, y(0.5)], [2, y(0.5)], [2, y(0.62)], [0, y(0.62)]);
      // Al revés, para que se lea bien en el retrovisor.
      p.g.save();
      p.g.translate(1, 0);
      p.g.scale(-1, 1);
      p.text('AMBULANCIA', 0, y(1.93), 0.17 * k, BLACK, 'center', 1.22 * k);
      p.g.restore();
    });
    s.rear((p) => {
      checks(p, 0, 2, y(0.7), 3, 0.15 * k, MEDIC_GREEN, MEDIC_LIME);
      p.text('AMBULANCIA', 1, y(1.93), 0.15 * k, MEDIC_GREEN, 'center', 1.2 * k);
      lifeStar(p, 1 - 0.36 * k, y(1.25), 0.16 * k);
      emergency(p, 1 + 0.36 * k, y(1.25), 0.14 * k);
    });
  });
  return { map: { value: map }, amount: { value: 1 }, fit: { value: k }, ...plainCoat() };
}

/** Lengua de fuego de `from` a `tip`, con la base entre `y0` e `y1`. */
function flame(p: Panel, u: (at: number) => number, from: number, tip: number, y0: number, y1: number, lift: number, color: string): void {
  const { g } = p;
  const mid = (from + tip) / 2;
  const peak = (y0 + y1) / 2 + lift;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(u(from), y0);
  g.bezierCurveTo(u(mid), y0 - 0.05, u(mid), y0 + lift * 0.3, u(tip), peak);
  g.bezierCurveTo(u(mid * 0.7 + from * 0.3), y1 + lift * 0.9, u(mid), y1, u(from), y1);
  g.fill();
}

const CENTRE = HALF_LONG;
const VINYLS: Record<VinylName, (s: Sheet) => void> = {
  rayas: (s) => stripes(s, '#f0eee6'),
  'rayas-negras': (s) => stripes(s, '#17181b'),
  rally(s) {
    const colors = ['#d8362c', '#e9a51f', '#2a6fb5'];
    s.side((p, u) => {
      colors.forEach((color, i) => {
        const z = -0.72 - i * 0.24;
        p.poly(color, [u(z), 0], [u(z - 0.2), 0], [u(z - 0.95), 1.5], [u(z - 0.75), 1.5]);
        p.poly(color, [u(2.1), 0.24 + i * 0.055], [u(-0.6), 0.24 + i * 0.055], [u(-0.6), 0.285 + i * 0.055], [u(2.1), 0.285 + i * 0.055]);
      });
      p.g.fillStyle = '#f4f2ea';
      p.g.beginPath();
      p.g.arc(u(0.2), 0.62, 0.225, 0, Math.PI * 2);
      p.g.fill();
      p.text('27', u(0.2), 0.52, 0.2, BLACK, 'center', 0.27);
    });
    s.roof((p) => {
      colors.forEach((color, i) => p.poly(color, [0, 0.62 + i * 0.1], [CENTRE * 2, 0.62 + i * 0.1], [CENTRE * 2, 0.7 + i * 0.1], [0, 0.7 + i * 0.1]));
      for (const x of [CENTRE - 0.6, CENTRE + 1.35]) {
        p.g.fillStyle = '#f4f2ea';
        p.g.beginPath();
        p.g.arc(x, 1.12, 0.34, 0, Math.PI * 2);
        p.g.fill();
        p.g.save();
        p.g.translate(x + 0.15, 1.12);
        p.g.rotate(Math.PI / 2);
        p.text('27', 0, 0, 0.3, BLACK, 'center', 0.4);
        p.g.restore();
      }
    });
  },
  llamas(s) {
    const tongues = [[2.05, 0.1, 0.3, 0.44, 0.02], [2.05, -0.55, 0.42, 0.62, 0.1], [2.05, -0.15, 0.56, 0.76, 0.14], [2.05, 0.35, 0.68, 0.9, 0.1]] as const;
    s.side((p, u) => {
      for (const [inset, color] of [[0, '#c8281a'], [0.035, '#ee7a1c'], [0.075, '#f8cf3a']] as const) {
        for (const [from, tip, y0, y1, lift] of tongues) flame(p, u, from, tip + inset * 7, y0 + inset, y1 - inset, lift, color);
      }
    });
    s.roof((p) => {
      for (const [inset, color] of [[0, '#c8281a'], [0.03, '#ee7a1c'], [0.07, '#f8cf3a']] as const) {
        for (let i = 0; i < 6; i += 1) flame(p, (z) => CENTRE + z, 2.1, 0.85 + ((i * 7) % 4) * 0.14 + inset * 5, 0.2 + i * 0.27 + inset, 0.46 + i * 0.27 - inset, 0, color);
      }
    });
    s.front((p) => p.poly('#c8281a', [0.15, 0.55], [1.85, 0.55], [1.85, 0.85], [0.15, 0.85]));
  },
  damero(s) {
    const row = (p: Panel, x0: number, x1: number, y: number): void => {
      const size = 0.115;
      for (let i = 0; x0 + i * size < x1; i += 1) for (let k = 0; k < 2; k += 1) {
        const x = x0 + i * size;
        p.poly((i + k) % 2 ? '#f2f0e8' : '#17181b', [x, y + k * size], [x + size, y + k * size], [x + size, y + (k + 1) * size], [x, y + (k + 1) * size]);
      }
    };
    s.side((p) => row(p, 0, p.w, 0.52));
    s.rear((p) => row(p, 0, p.w, 0.52));
  },
  camuflaje(s) {
    const rnd = mulberry32(77);
    const blobs = (p: Panel): void => {
      p.poly('#7a7c52', [0, 0], [p.w, 0], [p.w, p.h], [0, p.h]);
      for (const color of ['#46542f', '#2b2a21', '#a39a6a', '#46542f']) {
        p.g.fillStyle = color;
        for (let i = 0; i < p.w * p.h * 3.2; i += 1) {
          const x = rnd() * p.w;
          const y = rnd() * p.h;
          for (let k = 0; k < 4; k += 1) {
            p.g.beginPath();
            p.g.ellipse(x + (rnd() - 0.5) * 0.3, y + (rnd() - 0.5) * 0.14, 0.07 + rnd() * 0.13, 0.03 + rnd() * 0.06, (rnd() - 0.5) * 0.9, 0, Math.PI * 2);
            p.g.fill();
          }
        }
      }
    };
    s.side(blobs);
    s.roof(blobs);
    s.front(blobs);
    s.rear(blobs);
  },
  torres(s) {
    const towers = [[1.5, 0.3, 0.5], [1.02, 0.26, 0.66], [0.66, 0.4, 0.42], [0.2, 0.28, 0.78], [-0.16, 0.38, 0.5], [-0.62, 0.24, 0.7], [-0.96, 0.46, 0.44], [-1.5, 0.3, 0.6]] as const;
    s.side((p, u) => {
      const navy = '#1d2542';
      p.poly(navy, [0, 0], [p.w, 0], [p.w, 0.3], [0, 0.3]);
      // Luna y cigüeña detrás de las torres.
      p.g.fillStyle = '#f1e3b0';
      p.g.beginPath();
      p.g.arc(u(-1.2), 0.86, 0.1, 0, Math.PI * 2);
      p.g.fill();
      for (const [z, wide, tall] of towers) {
        const x = Math.min(u(z), u(z - wide));
        p.poly(navy, [x, 0], [x + wide, 0], [x + wide, tall], [x, tall]);
        for (let i = 0; i < 4; i += 1) p.poly(navy, [x + (i * wide) / 3.6, tall], [x + ((i + 0.6) * wide) / 3.6, tall], [x + ((i + 0.6) * wide) / 3.6, tall + 0.05], [x + (i * wide) / 3.6, tall + 0.05]);
        p.poly('#f0bf4a', [x + wide * 0.4, tall - 0.16], [x + wide * 0.6, tall - 0.16], [x + wide * 0.6, tall - 0.07], [x + wide * 0.4, tall - 0.07]);
      }
      const nest = (u(0.2) + u(-0.08)) / 2;
      p.poly('#6a4a2c', [nest - 0.11, 0.82], [nest + 0.11, 0.82], [nest + 0.07, 0.87], [nest - 0.07, 0.87]);
      p.poly('#c8452a', [nest - 0.012, 0.86], [nest + 0.004, 0.86], [nest + 0.004, 0.95], [nest - 0.012, 0.95]);
      p.poly('#f4f2ea', [nest - 0.1, 0.96], [nest + 0.02, 0.94], [nest + 0.05, 1.05], [nest + 0.025, 1.05], [nest, 0.99], [nest - 0.05, 1]);
      p.poly('#17181b', [nest - 0.13, 0.95], [nest - 0.02, 0.95], [nest - 0.06, 0.985]);
      p.poly('#c8452a', [nest + 0.045, 1.05], [nest + 0.13, 1.02], [nest + 0.045, 1.03]);
    });
    s.roof((p) => {
      p.g.fillStyle = '#f1e3b0';
      p.g.beginPath();
      p.g.arc(CENTRE - 0.6, 1, 0.32, 0, Math.PI * 2);
      p.g.fill();
    });
  },
};

/** Dos bandas a lo largo de todo el coche. */
function stripes(s: Sheet, color: string): void {
  const pair = (p: Panel, along: boolean): void => {
    for (const y of [0.68, 1.08]) {
      if (along) p.poly(color, [0, y], [p.w, y], [p.w, y + 0.24], [0, y + 0.24]);
      else p.poly(color, [y, 0], [y + 0.24, 0], [y + 0.24, p.h], [y, p.h]);
    }
  };
  s.roof((p) => pair(p, true));
  s.front((p) => pair(p, false));
  s.rear((p) => pair(p, false));
}

/** Pone o quita el vinilo de un coche ya montado. */
export function applyVinyl(livery: Livery, name: VinylName | null): void {
  livery.amount.value = name ? 1 : 0;
  if (name) livery.map.value = sheet(`vinyl-${name}`, VINYLS[name]);
}
