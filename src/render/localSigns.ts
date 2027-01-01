import * as THREE from 'three';
import type { LocalLook } from '../world/locals';
import { CAPTIONS, GLYPHS } from './glyphs';

/** Lo que hace falta para pintar un rótulo; sin tablero, letras sueltas. */
export type BoardLook = Omit<LocalLook, 'board'> & { board: number | null; /** Negocio: pone su dibujo y, debajo, a qué se dedica. */ kind?: string };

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
  const key = `${look.board}|${look.ink}|${look.font}|${look.kind ?? ''}|${name}`;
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
    // Una chapa de verdad coge la luz por arriba y se oscurece hacia abajo; el filo la remata.
    const shade = pen.createLinearGradient(0, y, 0, y + CELL.h);
    shade.addColorStop(0, 'rgba(255,255,255,0.16)');
    shade.addColorStop(0.45, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.2)');
    pen.fillStyle = shade;
    pen.fillRect(x, y, CELL.w, CELL.h);
    if (look.rim) {
      pen.fillStyle = look.ink;
      pen.fillRect(x, y + 5, CELL.w, 2);
      pen.fillRect(x, y + CELL.h - 7, CELL.w, 2);
    }
  }
  pen.textBaseline = 'middle';
  const glyph = look.kind ? GLYPHS[look.kind] : undefined;
  const caption = look.kind ? CAPTIONS[look.kind] : undefined;
  // Solo se dice el oficio si el nombre no lo lleva ya, y cabe.
  const plain = (t: string): string => t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '');
  const under = caption && !plain(caption).split(' ').some((w) => w.length > 2 && plain(name).includes(w.slice(0, 6))) ? caption : null;
  const size = under ? 0.74 : 1;
  pen.font = FONTS[look.font].replace(/(\d+)px/, (_, n: string) => `${Math.round(Number(n) * size)}px`);
  const room = CELL.w - (glyph ? 84 : 28);
  const long = Math.min(room, pen.measureText(name).width);
  const mid = x + CELL.w / 2 + (glyph ? 24 : 0);
  const high = y + CELL.h / 2 + (under ? -7 : 2);
  /** Con sombra, las letras se despegan de la chapa. */
  const write = (dx: number, color: string): void => {
    pen.fillStyle = color;
    pen.strokeStyle = color;
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    pen.textAlign = 'center';
    pen.fillText(name, mid + dx, high + dx, room);
    if (!glyph) return;
    pen.save();
    pen.translate(mid - long / 2 - 30 + dx, y + CELL.h / 2 + dx);
    pen.scale(1.08, 1.08);
    glyph(pen);
    pen.restore();
  };
  if (look.board !== null) write(2, 'rgba(0,0,0,0.35)');
  write(0, look.ink);
  if (under) {
    pen.font = '600 13px "Bahnschrift", "Arial Narrow", Arial, sans-serif';
    pen.textAlign = 'center';
    pen.fillText(under.split('').join('\u200a'), mid, y + CELL.h - 14, room);
  }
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
