import * as THREE from 'three';
import { mulberry32 } from '../core/rng';

/**
 * Texturas procedurales originales (canvas 2D). Nada de assets de terceros:
 * cada patrón se dibuja aquí con un PRNG determinista.
 */

type Ctx = CanvasRenderingContext2D;

const SIZE = 256;

function makeCanvas(size: number = SIZE): { canvas: HTMLCanvasElement; g: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Canvas 2D no disponible');
  return { canvas, g };
}

function toTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  return texture;
}

function grain(
  g: Ctx,
  rnd: () => number,
  count: number,
  alpha: number,
  spread: [number, number] = [0, 255],
): void {
  for (let i = 0; i < count; i += 1) {
    const v = Math.floor(spread[0] + rnd() * (spread[1] - spread[0]));
    g.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    const s = 1 + rnd() * 2;
    g.fillRect(rnd() * SIZE, rnd() * SIZE, s, s);
  }
}

export function concreteTexture(repeat = 1): THREE.CanvasTexture {
  const { canvas, g } = makeCanvas();
  const rnd = mulberry32(1001);
  g.fillStyle = '#7c786e';
  g.fillRect(0, 0, SIZE, SIZE);
  // Manchas grandes de desgaste.
  for (let i = 0; i < 26; i += 1) {
    const r = 18 + rnd() * 46;
    const grad = g.createRadialGradient(rnd() * SIZE, rnd() * SIZE, 0, rnd() * SIZE, rnd() * SIZE, r);
    const tone = 118 + Math.floor(rnd() * 22);
    grad.addColorStop(0, `rgba(${tone},${tone - 2},${tone - 8},0.16)`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, SIZE, SIZE);
  }
  grain(g, rnd, 5200, 0.05, [70, 200]);
  // Juntas de losa.
  g.strokeStyle = 'rgba(40,38,34,0.20)';
  g.lineWidth = 2;
  for (let i = 0; i <= 2; i += 1) {
    const p = (SIZE / 2) * i;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, SIZE);
    g.stroke();
    g.beginPath();
    g.moveTo(0, p);
    g.lineTo(SIZE, p);
    g.stroke();
  }
  return toTexture(canvas, repeat, repeat);
}

export function asphaltTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const { canvas, g } = makeCanvas();
  const rnd = mulberry32(2002);
  g.fillStyle = '#35373a';
  g.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 9000; i += 1) {
    const v = 40 + Math.floor(rnd() * 55);
    g.fillStyle = `rgba(${v},${v},${v + 2},0.35)`;
    g.fillRect(rnd() * SIZE, rnd() * SIZE, 1, 1);
  }
  // Grietas finas.
  g.strokeStyle = 'rgba(18,18,20,0.5)';
  g.lineWidth = 1;
  for (let i = 0; i < 5; i += 1) {
    let x = rnd() * SIZE;
    let y = rnd() * SIZE;
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 8; s += 1) {
      x += (rnd() - 0.5) * 26;
      y += (rnd() - 0.5) * 26;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return toTexture(canvas, repeatX, repeatY);
}

export function grassTexture(repeat = 1): THREE.CanvasTexture {
  const { canvas, g } = makeCanvas();
  const rnd = mulberry32(3003);
  g.fillStyle = '#30382a';
  g.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 12000; i += 1) {
    const v = rnd();
    const r = 44 + Math.floor(v * 26);
    const gr = 58 + Math.floor(v * 34);
    const b = 34 + Math.floor(v * 18);
    g.fillStyle = `rgba(${r},${gr},${b},0.5)`;
    g.fillRect(rnd() * SIZE, rnd() * SIZE, 1, 1 + rnd() * 2);
  }
  return toTexture(canvas, repeat, repeat);
}

export function woodFloorTexture(): THREE.CanvasTexture {
  const { canvas, g } = makeCanvas();
  const rnd = mulberry32(4004);
  const planks = 5;
  const h = SIZE / planks;
  for (let p = 0; p < planks; p += 1) {
    const base = 96 + Math.floor(rnd() * 20);
    g.fillStyle = `rgb(${base},${Math.floor(base * 0.62)},${Math.floor(base * 0.38)})`;
    g.fillRect(0, p * h, SIZE, h);
    // Veta.
    for (let i = 0; i < 40; i += 1) {
      const y = p * h + rnd() * h;
      g.strokeStyle = `rgba(60,34,18,${0.06 + rnd() * 0.10})`;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= SIZE; x += 16) {
        g.lineTo(x, y + Math.sin((x + i * 7) * 0.05) * 1.6);
      }
      g.stroke();
    }
    // Junta entre tablas.
    g.fillStyle = 'rgba(32,18,10,0.55)';
    g.fillRect(0, p * h, SIZE, 2);
  }
  return toTexture(canvas, 1, 1);
}

export function plasterTexture(base = '#5e5a51'): THREE.CanvasTexture {
  const { canvas, g } = makeCanvas();
  const rnd = mulberry32(5005);
  g.fillStyle = base;
  g.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 900; i += 1) {
    const y = rnd() * SIZE;
    const x = rnd() * SIZE;
    const len = 6 + rnd() * 22;
    g.strokeStyle = `rgba(0,0,0,${0.02 + rnd() * 0.05})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y + len);
    g.stroke();
  }
  grain(g, rnd, 4200, 0.035, [40, 160]);
  return toTexture(canvas, 1, 1);
}

export function roofTileTexture(): THREE.CanvasTexture {
  const { canvas, g } = makeCanvas();
  const rnd = mulberry32(6006);
  g.fillStyle = '#5c3129';
  g.fillRect(0, 0, SIZE, SIZE);
  const rows = 8;
  const cols = 8;
  const cw = SIZE / cols;
  const ch = SIZE / rows;
  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : cw / 2;
    for (let c = -1; c <= cols; c += 1) {
      const x = c * cw + offset;
      const y = r * ch;
      const tone = 0.82 + rnd() * 0.3;
      g.fillStyle = `rgb(${Math.floor(118 * tone)},${Math.floor(56 * tone)},${Math.floor(44 * tone)})`;
      g.beginPath();
      g.moveTo(x + 1, y + ch - 1);
      g.lineTo(x + 1, y + ch * 0.35);
      g.quadraticCurveTo(x + cw / 2, y - ch * 0.25, x + cw - 1, y + ch * 0.35);
      g.lineTo(x + cw - 1, y + ch - 1);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(50,14,12,0.55)';
      g.lineWidth = 1;
      g.stroke();
    }
  }
  return toTexture(canvas, 1, 1);
}

export function ceilingTexture(): THREE.CanvasTexture {
  const { canvas, g } = makeCanvas();
  const rnd = mulberry32(7007);
  g.fillStyle = '#b9ae99';
  g.fillRect(0, 0, SIZE, SIZE);
  grain(g, rnd, 2600, 0.05, [120, 230]);
  return toTexture(canvas, 1, 1);
}

/** Sillería clara (hiladas de piedra) para fachadas; el color de cada edificio la tiñe. */
export function ashlarTexture(): THREE.CanvasTexture {
  const { canvas, g } = makeCanvas();
  const rnd = mulberry32(7007);
  g.fillStyle = '#a89f8d';
  g.fillRect(0, 0, SIZE, SIZE);
  const row = SIZE / 6;
  for (let i = 0; i < 6; i += 1) {
    // Cuatro sillares por hilada, a soga, para que la textura repita sin cortes.
    const shift = (i % 2) * (SIZE / 8) + rnd() * 10;
    for (let j = 0; j < 4; j += 1) {
      const tone = 196 + Math.floor(rnd() * 36);
      g.fillStyle = `rgb(${tone},${tone - 8},${tone - 24})`;
      const x = j * (SIZE / 4) + shift;
      for (const wrap of [0, -SIZE]) g.fillRect(x + wrap + 1.5, i * row + 1.5, SIZE / 4 - 3, row - 3);
    }
  }
  grain(g, rnd, 6000, 0.09, [60, 255]);
  return toTexture(canvas);
}

/** Empedrado de casco antiguo: cantos redondeados irregulares sobre tierra. */
export function cobbleTexture(): THREE.CanvasTexture {
  const { canvas, g } = makeCanvas();
  const rnd = mulberry32(8008);
  g.fillStyle = '#4c453b';
  g.fillRect(0, 0, SIZE, SIZE);
  const cell = SIZE / 8;
  for (let i = 0; i < 8; i += 1) {
    for (let j = 0; j < 8; j += 1) {
      const tone = 105 + Math.floor(rnd() * 50);
      const x = (j + 0.5 + (i % 2) * 0.5) * cell + (rnd() - 0.5) * 4;
      const y = (i + 0.5) * cell + (rnd() - 0.5) * 4;
      const rx = cell * (0.4 + rnd() * 0.08);
      const ry = cell * (0.36 + rnd() * 0.08);
      g.fillStyle = `rgb(${tone},${tone - 7},${tone - 18})`;
      for (const wrap of [0, -SIZE]) {
        g.beginPath();
        g.ellipse(x + wrap, y, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  grain(g, rnd, 4000, 0.08, [40, 230]);
  return toTexture(canvas);
}
