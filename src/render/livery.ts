import * as THREE from 'three';

/**
 * Rotulación y vinilos: un dibujo por modelo que el shader proyecta sobre la
 * chapa desde los lados, arriba, delante y detrás. Así vale igual para el coche
 * entero y para el que lleva las piezas sueltas y abolladas.
 */
export interface Livery {
  map: { value: THREE.Texture };
  /** 0 sin rotular, 1 entera. */
  amount: { value: number };
}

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

export const noLivery = (): Livery => ({ map: { value: blank }, amount: { value: 0 } });

export const LIVERY_VERTEX = {
  pars: 'varying vec3 vPanel;\nvarying vec3 vPanelNormal;',
  main: 'vPanel = position;\nvPanelNormal = normal;',
} as const;

export const LIVERY_FRAGMENT = {
  pars: `varying vec3 vPanel;
varying vec3 vPanelNormal;
uniform sampler2D uLivery;
uniform float uLiveryOn;
vec4 liveryAt() {
  vec3 n = abs(vPanelNormal);
  vec3 dx = dFdx(vPanel);
  vec3 dy = dFdy(vPanel);
  const vec2 k = vec2(${(PPM / WIDTH).toFixed(6)}, ${(PPM / HEIGHT).toFixed(6)});
  const float row = ${(ROW / HEIGHT).toFixed(6)};
  vec2 at;
  vec2 gx;
  vec2 gy;
  if (n.y > 0.75) {
    at = vec2((vPanel.z + ${HALF_LONG.toFixed(5)}) * k.x, row + (1.0 - vPanel.x) * k.y);
    gx = vec2(dx.z, -dx.x) * k;
    gy = vec2(dy.z, -dy.x) * k;
  } else if (n.z > 0.72) {
    float way = vPanelNormal.z > 0.0 ? 1.0 : -1.0;
    at = vec2((way > 0.0 ? 0.5 : ${(REAR_X / WIDTH).toFixed(6)}) + (1.0 + vPanel.x * way) * k.x, row + (${TOP.toFixed(1)} - vPanel.y) * k.y);
    gx = vec2(dx.x * way, -dx.y) * k;
    gy = vec2(dy.x * way, -dy.y) * k;
  } else {
    float way = vPanelNormal.x > 0.0 ? -1.0 : 1.0;
    at = vec2((way < 0.0 ? 0.0 : 0.5) + (${HALF_LONG.toFixed(5)} + vPanel.z * way) * k.x, (${TOP.toFixed(1)} - vPanel.y) * k.y);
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
    Object.assign(shader.uniforms, { uLivery: livery.map, uLiveryOn: livery.amount });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${LIVERY_VERTEX.pars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${LIVERY_VERTEX.main}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LIVERY_FRAGMENT.pars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${LIVERY_FRAGMENT.main}\ndiffuseColor.rgb = mix(diffuseColor.rgb, livery.rgb, livery.a);`);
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
const SKY_BLUE = '#3f9fd8';
const YELLOW = '#f3dc1c';
const BLACK = '#15161a';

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

/** Dos franjas inclinadas de azul celeste, de `y0` a `y1`. */
function slashes(p: Panel, x: number, y0: number, y1: number, lean: number, wide = 0.1): void {
  for (const at of [x, x + wide * 1.55]) p.poly(SKY_BLUE, [at, y0], [at + wide, y0], [at + wide + lean, y1], [at + lean, y1]);
}

/** Banda amarilla reflectante cruzada de azul, tipo paso de cebra. */
function band(p: Panel, x0: number, x1: number, y: number): void {
  const tall = 0.16;
  p.poly(YELLOW, [x0, y], [x1, y], [x1, y + tall], [x0, y + tall]);
  p.g.save();
  p.g.beginPath();
  p.g.rect(x0, y, x1 - x0, tall);
  p.g.clip();
  for (let x = Math.floor(x0 / 0.26) * 0.26 - 0.26; x < x1; x += 0.26) p.poly(SKY_BLUE, [x, y], [x + 0.13, y], [x + 0.13 + tall * 0.8, y + tall], [x + tall * 0.8, y + tall]);
  p.g.restore();
}

/**
 * Coche patrulla con el diseño del anexo VIII de la Orden de 15 de mayo de 2019
 * de la Junta de Extremadura: blanco, franjas celestes, banda amarilla y azul,
 * escudo del ayuntamiento, 112 e indicativo en el techo.
 */
export function policeLivery(unit: number): Livery {
  const map = sheet(`police-${unit}`, (s) => {
    s.side((p, u) => {
      const y = (height: number): number => height - FLOOR;
      const [a, b] = [u(-0.86), u(0.86)].sort((m, n) => m - n) as [number, number];
      band(p, a, b, y(0.36));
      // Puerta delantera: franjas y leyenda.
      const door = u(0.24);
      slashes(p, door - 0.52, y(0.64), y(0.95), 0.12, 0.075);
      p.text('POLICÍA', door - 0.2, y(0.82), 0.105, BLACK, 'left', 0.6);
      p.text('LOCAL', door + 0.4, y(0.67), 0.105, BLACK, 'right', 0.42);
      // Puerta trasera: escudo sobre la primera franja; siguen por el larguero del techo.
      const back = u(-0.6);
      slashes(p, back + 0.02, y(0.62), y(0.95), 0.12, 0.075);
      slashes(p, back + 0.13, y(1.4), y(1.6), 0.08, 0.075);
      crest(p, back - 0.02, y(0.79), 0.25);
      p.text('112', u(-1.42), y(0.8), 0.1, BLACK, 'center', 0.24);
      p.text(`${unit}`, u(-1.03), y(0.8), 0.06, BLACK, 'center');
    });
    s.roof((p) => {
      const { g } = p;
      // Indicativo, legible desde detrás: se gira para que el pie mire a la trasera.
      g.save();
      g.translate(HALF_LONG - 1.2, 1);
      g.rotate(-Math.PI / 2);
      p.text(`C-${unit}`, 0, 0, 0.38, BLACK, 'center', 0.78);
      g.restore();
      g.save();
      g.translate(HALF_LONG + 1.36, 1);
      g.rotate(Math.PI / 2);
      slashes(p, 0.04, -0.2, 0.2, 0.15, 0.1);
      crest(p, -0.04, 0, 0.36);
      g.restore();
    });
    s.front((p) => band(p, 0.2, 1.8, 0.5 - FLOOR));
    s.rear((p) => {
      band(p, 0.15, 1.85, 0.5 - FLOOR);
      slashes(p, 0.36, 0.74 - FLOOR, 0.95 - FLOOR, 0.08, 0.07);
      p.text('112', 1.5, 0.8 - FLOOR, 0.1, BLACK, 'center', 0.24);
    });
  });
  return { map: { value: map }, amount: { value: 1 } };
}
