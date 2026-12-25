import * as THREE from 'three';
import type { LocalLook } from '../world/locals';

/** Lo que hace falta para pintar un rótulo; sin tablero, letras sueltas. */
export type BoardLook = Omit<LocalLook, 'board'> & { board: number | null };

/** Rótulos de los locales del mapa: cientos de nombres en unas pocas láminas compartidas. */
const SIZE = 2048;
const CELL = { w: 512, h: 64 } as const;
const PER_ROW = SIZE / CELL.w;
const PER_SHEET = PER_ROW * (SIZE / CELL.h);

const FONTS: Record<LocalLook['font'], string> = {
  heavy: '42px "Arial Black", Impact, sans-serif',
  narrow: '600 46px "Bahnschrift", "Arial Narrow", Arial, sans-serif',
  serif: '700 44px Georgia, "Times New Roman", serif',
  hand: '700 40px "Segoe Script", "Brush Script MT", cursive',
};

const cells = new Map<string, number>();
const sheets: { pen: CanvasRenderingContext2D; map: THREE.CanvasTexture; material: THREE.MeshStandardMaterial }[] = [];

function sheetAt(i: number): (typeof sheets)[number] {
  while (sheets.length <= i) {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    sheets.push({ pen: canvas.getContext('2d')!, map, material: new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6, alphaTest: 0.4 }) });
  }
  return sheets[i]!;
}

/** Pinta un rótulo la primera vez que se pide; conviene pedirlos todos al cargar. */
export function paintBoard(name: string, look: BoardLook): number {
  const key = `${look.board}|${look.font}|${name}`;
  const known = cells.get(key);
  if (known !== undefined) return known;
  const cell = cells.size;
  cells.set(key, cell);
  const { pen, map } = sheetAt(Math.floor(cell / PER_SHEET));
  const k = cell % PER_SHEET;
  const [x, y] = [(k % PER_ROW) * CELL.w, Math.floor(k / PER_ROW) * CELL.h];
  // Sin tablero van las letras sueltas, sobre el propio muro.
  if (look.board !== null) {
    pen.fillStyle = `#${look.board.toString(16).padStart(6, '0')}`;
    pen.fillRect(x, y, CELL.w, CELL.h);
  }
  pen.font = FONTS[look.font];
  pen.fillStyle = look.ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(name, x + CELL.w / 2, y + CELL.h / 2 + 2, CELL.w - 28);
  map.needsUpdate = true;
  return cell;
}

/** Placa con el nombre, mirando a +Z; el fondo sigue por los lados hasta `full` metros. Sin DOM (pruebas en Node), `null`. */
export function localBoard(name: string, look: BoardLook, w: number, h: number, full = w): THREE.Mesh | null {
  if (typeof document === 'undefined') return null;
  const cell = paintBoard(name, look);
  const k = cell % PER_SHEET;
  const [x, y] = [(k % PER_ROW) * CELL.w, Math.floor(k / PER_ROW) * CELL.h];
  const geometry = new THREE.PlaneGeometry(full, h, 3, 1);
  const [uv, at] = [geometry.getAttribute('uv'), geometry.getAttribute('position')];
  for (let i = 0; i < uv.count; i += 1) {
    // Las dos columnas del medio encierran el texto; las tiras de los lados repiten el borde liso.
    const column = i % 4;
    if (column === 1 || column === 2) at.setX(i, column === 1 ? -w / 2 : w / 2);
    uv.setXY(i, (x + 2 + (column < 2 ? 0 : CELL.w - 4)) / SIZE, 1 - (y + 2 + (1 - uv.getY(i)) * (CELL.h - 4)) / SIZE);
  }
  return new THREE.Mesh(geometry, sheetAt(Math.floor(cell / PER_SHEET)).material);
}

/** De noche se encienden, como los demás letreros. */
export function lightBoards(night: number): void {
  for (const { material } of sheets) material.emissiveIntensity = night * 0.75;
}
