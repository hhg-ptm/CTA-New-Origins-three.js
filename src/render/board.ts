import * as THREE from 'three';

const made = new Map<string, THREE.Texture | null>();
const FONT = '"Arial Black", Impact, "Arial Narrow", sans-serif';

export interface BoardStyle {
  /** Proporción ancho entre alto. */
  ratio?: number;
  back?: string;
  ink?: string;
}

/**
 * Cartel escrito a mano: reparte el texto en líneas para llenar la lámina. Cada
 * texto se pinta una vez. Sin documento (pruebas) devuelve `null`.
 */
export function boardTexture(text: string, { ratio = 1.44, back = '#f3efe2', ink = '#26221f' }: BoardStyle = {}): THREE.Texture | null {
  const key = `${text}|${ratio}|${back}|${ink}`;
  const old = made.get(key);
  if (old !== undefined) return old;
  if (typeof document === 'undefined') return null;
  const h = 256;
  const w = Math.min(2048, Math.round(h * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = back;
  pen.fillRect(0, 0, w, h);
  const words = text.split(' ');
  // El mejor reparto es el que deja la letra más grande.
  let best = { size: 0, lines: [text] };
  for (let rows = 1; rows <= Math.min(4, words.length); rows += 1) {
    const each = text.length / rows;
    const lines: string[] = [''];
    for (const word of words) {
      const last = lines[lines.length - 1]!;
      if (last && last.length + word.length / 2 > each && lines.length < rows) lines.push(word);
      else lines[lines.length - 1] = last ? `${last} ${word}` : word;
    }
    pen.font = `100px ${FONT}`;
    const wide = Math.max(...lines.map((l) => pen.measureText(l).width));
    const size = Math.min((w * 0.88 * 100) / wide, (h * 0.86) / lines.length / 1.12);
    if (size > best.size) best = { size, lines };
  }
  pen.font = `${best.size}px ${FONT}`;
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  best.lines.forEach((line, i) => pen.fillText(line, w / 2, h / 2 + (i - (best.lines.length - 1) / 2) * best.size * 1.12));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  made.set(key, map);
  return map;
}
