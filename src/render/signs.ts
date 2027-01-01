import * as THREE from 'three';
import { lightLettering } from './lettering';
import { lightBoards } from './localSigns';

/**
 * Rotulación de los locales. Cada uno tiene una sola lámina pintada en canvas
 * con el letrero de la fachada, el dibujo de la banderola y los carteles de
 * dentro: todo comparte material y se dibuja de una vez.
 */
export type SignKind = 'gunshop' | 'store' | 'bar' | 'clothes' | 'barber' | 'garage' | 'dealer';
export type ArtSpot = 'board' | 'icon' | 'posterA' | 'posterB' | 'strip';

const W = 1024;
const H = 512;
/** Recorte de cada pieza en la lámina: x, y, ancho y alto en píxeles. */
const SPOTS: Record<ArtSpot, readonly [number, number, number, number]> = {
  board: [0, 0, 1024, 176],
  icon: [0, 192, 304, 304],
  posterA: [320, 192, 236, 304],
  posterB: [572, 192, 236, 304],
  strip: [824, 192, 184, 304],
};
/** Ancho entre alto del letrero de fachada. */
export const BOARD_RATIO = SPOTS.board[2] / SPOTS.board[3];

type Pen = CanvasRenderingContext2D;

const SERIF = 'Georgia, "Times New Roman", serif';
const NARROW = '"Bahnschrift", "Arial Narrow", Arial, sans-serif';
const HAND = '"Segoe Script", "Brush Script MT", cursive';
const HEAVY = '"Arial Black", Impact, sans-serif';

function fill(c: Pen, color: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function text(c: Pen, words: string, x: number, y: number, font: string, color: string, room = 1000, align: CanvasTextAlign = 'center'): void {
  c.font = font;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(words, x, y, room);
}

function line(c: Pen, color: string, width: number, points: readonly (readonly [number, number])[], closed = false): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => { if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); });
  if (closed) c.closePath();
  c.stroke();
}

function shape(c: Pen, color: string, points: readonly (readonly [number, number])[]): void {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => { if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); });
  c.closePath();
  c.fill();
}

function oval(c: Pen, color: string, x: number, y: number, rx: number, ry = rx, turn = 0): void {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  c.fill();
}

function ring(c: Pen, color: string, width: number, x: number, y: number, r: number, from = 0, to = Math.PI * 2): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, from, to);
  c.stroke();
}

/** Lista de precios: nombre a la izquierda, importe a la derecha. */
function prices(c: Pen, rows: readonly (readonly [string, string])[], y: number, step: number, font: string, color: string): void {
  rows.forEach(([name, cost], i) => {
    text(c, name, 18, y + i * step, font, color, 145, 'left');
    text(c, cost, 218, y + i * step, font, color, 60, 'right');
  });
}

interface Art {
  board(c: Pen): void;
  icon(c: Pen): void;
  posterA?(c: Pen): void;
  posterB?(c: Pen): void;
  strip?(c: Pen): void;
}

/** Cigüeña de perfil, de unos 200 de alto, con las patas en (x, y). */
function stork(c: Pen, x: number, y: number, k: number, body: string, dark: string, beak: string): void {
  const at = (px: number, py: number): [number, number] => [x + px * k, y + py * k];
  line(c, beak, 6 * k, [at(-4, 0), at(-2, -78)]);
  line(c, beak, 6 * k, [at(14, -78), at(30, -44), at(4, -36)]);
  oval(c, body, x - 2 * k, y - 100 * k, 52 * k, 28 * k, -0.35);
  shape(c, dark, [at(-20, -100), at(-86, -66), at(-34, -72), at(4, -80)]);
  line(c, body, 17 * k, [at(34, -112), at(52, -150), at(40, -178)]);
  oval(c, body, x + 42 * k, y - 184 * k, 16 * k, 14 * k);
  shape(c, beak, [at(54, -192), at(118, -172), at(54, -178)]);
  oval(c, dark, x + 46 * k, y - 187 * k, 3 * k);
}

const ART: Record<SignKind, Art> = {
  bar: {
    board(c) {
      fill(c, '#6b1f1e', 0, 0, 1024, 176);
      line(c, '#e8c877', 5, [[14, 14], [1010, 14], [1010, 162], [14, 162]], true);
      stork(c, 118, 156, 0.7, '#f7efdd', '#2a2220', '#e2572f');
      text(c, 'La Cigüeña', 560, 74, `italic bold 92px ${SERIF}`, '#fbeecb', 720);
      text(c, 'BAR  ·  VINOS  ·  TAPAS', 560, 137, `600 30px ${NARROW}`, '#e8c877', 700);
    },
    icon(c) {
      fill(c, '#6b1f1e', 0, 0, 304, 304);
      ring(c, '#e8c877', 8, 152, 152, 138);
      // Jarra de cerveza.
      ring(c, '#fbeecb', 18, 212, 172, 34, -1.4, 1.4);
      shape(c, '#e9a32c', [[84, 112], [208, 112], [202, 236], [90, 236]]);
      for (const x of [112, 146, 180]) line(c, '#f7c964', 9, [[x, 136], [x, 216]]);
      for (const [x, r] of [[92, 22], [124, 28], [160, 27], [196, 22]] as const) oval(c, '#fff8e6', x, 104, r);
    },
    posterA(c) {
      // Pizarra con las tapas del día.
      fill(c, '#7a5230', 0, 0, 236, 304);
      fill(c, '#24302b', 12, 12, 212, 280);
      text(c, 'Tapas', 118, 46, `bold 40px ${HAND}`, '#f4efdf', 200);
      line(c, '#d8b04a', 3, [[40, 74], [196, 74]]);
      prices(c, [['Tortilla', '2,50'], ['Migas', '3,00'], ['Prueba', '4,50'], ['Queso', '3,50'], ['Jamón', '5,00'], ['Caña', '1,60']], 100, 32, `22px ${HAND}`, '#f4efdf');
    },
    posterB(c) {
      // Cartel de feria.
      fill(c, '#1d4f6b', 0, 0, 236, 304);
      for (let i = 0; i < 12; i += 1) shape(c, i % 2 ? '#e4a13a' : '#d95f35', [[118, 132], [118 + Math.cos(i / 12 * 6.283) * 170, 132 + Math.sin(i / 12 * 6.283) * 170], [118 + Math.cos((i + 1) / 12 * 6.283) * 170, 132 + Math.sin((i + 1) / 12 * 6.283) * 170]]);
      stork(c, 112, 214, 0.78, '#fff8e6', '#1b2430', '#a92d1e');
      fill(c, '#1d4f6b', 0, 226, 236, 78);
      text(c, 'FERIA', 118, 250, `36px ${HEAVY}`, '#fff3cf', 210);
      text(c, 'CÁCERES · MAYO', 118, 284, `600 20px ${NARROW}`, '#f0c063', 210);
    },
    strip(c) {
      // Partido en la tele.
      fill(c, '#3f8a3c', 0, 0, 184, 304);
      for (let i = 0; i < 6; i += 2) fill(c, '#4a9a45', 0, i * 51, 184, 51);
      line(c, '#eef6e6', 4, [[0, 152], [184, 152]]);
      ring(c, '#eef6e6', 4, 92, 152, 38);
      for (const [x, y, team] of [[40, 60, 0], [120, 90, 1], [70, 190, 0], [140, 230, 1], [100, 140, 0], [30, 250, 1], [150, 40, 1]] as const) oval(c, team ? '#f4f0e0' : '#c02f2a', x, y, 8, 11);
      fill(c, '#101820', 0, 0, 74, 28);
      text(c, '2 - 1', 37, 15, `600 20px ${NARROW}`, '#ffffff', 70);
    },
  },
  store: {
    board(c) {
      fill(c, '#efe3c2', 0, 0, 1024, 176);
      fill(c, '#23563c', 0, 0, 1024, 14);
      fill(c, '#23563c', 0, 162, 1024, 14);
      text(c, 'ULTRAMARINOS', 512, 76, `bold 92px ${SERIF}`, '#1e4a34', 940);
      text(c, 'Frutas  ·  Conservas  ·  Quesos  ·  Embutidos', 512, 137, `italic bold 38px ${SERIF}`, '#8f2f20', 960);
    },
    icon(c) {
      fill(c, '#23563c', 0, 0, 304, 304);
      oval(c, '#efe3c2', 152, 152, 134);
      // Naranja con su hoja.
      oval(c, '#e2801f', 152, 172, 76);
      oval(c, '#f2a24a', 126, 146, 24, 16, -0.7);
      line(c, '#5b3a1e', 9, [[152, 100], [156, 72]]);
      oval(c, '#3f7d3a', 192, 80, 38, 17, -0.4);
    },
    posterA(c) {
      fill(c, '#d8a92c', 0, 0, 236, 304);
      text(c, 'OFERTA', 118, 40, `38px ${HEAVY}`, '#8f2418', 215);
      oval(c, '#b98a4a', 118, 130, 70, 54);
      oval(c, '#f0dfae', 118, 120, 70, 50);
      shape(c, '#d8a92c', [[118, 120], [200, 88], [204, 140]]);
      text(c, 'Torta de queso', 118, 212, `italic 26px ${SERIF}`, '#3a2412', 210);
      text(c, '9,90 €', 118, 262, `48px ${HEAVY}`, '#8f2418', 210);
    },
    posterB(c) {
      fill(c, '#a2402f', 0, 0, 236, 304);
      text(c, 'Pimentón', 118, 44, `italic bold 42px ${SERIF}`, '#fbeecb', 210);
      fill(c, '#e9d9ae', 62, 84, 112, 146);
      fill(c, '#7c1f16', 62, 112, 112, 88);
      shape(c, '#d23a22', [[92, 128], [136, 124], [150, 146], [124, 190], [112, 160]]);
      text(c, 'DE LA VERA', 118, 262, `600 28px ${NARROW}`, '#fbeecb', 210);
    },
  },
  clothes: {
    board(c) {
      fill(c, '#f3ede3', 0, 0, 1024, 176);
      fill(c, '#5a3f6b', 0, 0, 18, 176);
      fill(c, '#5a3f6b', 1006, 0, 18, 176);
      text(c, 'EL OJAL', 512, 72, `300 100px ${SERIF}`, '#4a3159', 880);
      text(c, 'M O D A   Y   C O M P L E M E N T O S', 512, 139, `600 32px ${NARROW}`, '#a04458', 940);
    },
    icon(c) {
      fill(c, '#5a3f6b', 0, 0, 304, 304);
      // Botón con su hilo.
      oval(c, '#f3ede3', 152, 152, 112);
      ring(c, '#cbbfd3', 10, 152, 152, 88);
      for (const [x, y] of [[128, 128], [176, 128], [128, 176], [176, 176]] as const) oval(c, '#5a3f6b', x, y, 14);
      line(c, '#d46a7a', 11, [[128, 128], [176, 176]]);
      line(c, '#d46a7a', 11, [[176, 128], [128, 176]]);
    },
    posterA(c) {
      fill(c, '#c23b4c', 0, 0, 236, 304);
      text(c, 'REBAJAS', 118, 70, `42px ${HEAVY}`, '#ffffff', 212);
      text(c, '-30%', 118, 158, `76px ${HEAVY}`, '#ffe08a', 212);
      text(c, 'en chaquetas', 118, 232, `italic 28px ${SERIF}`, '#ffffff', 212);
    },
    posterB(c) {
      fill(c, '#e4d3bd', 0, 0, 236, 304);
      oval(c, '#d58b6a', 118, 120, 92);
      oval(c, '#6a4632', 118, 96, 28, 34);
      oval(c, '#e8b896', 118, 106, 21, 27);
      shape(c, '#34495c', [[60, 262], [80, 160], [106, 140], [130, 140], [156, 160], [176, 262]]);
      shape(c, '#f3ede3', [[104, 140], [118, 190], [132, 140]]);
      text(c, 'otoño', 118, 284, `italic 30px ${SERIF}`, '#4a3159', 200);
    },
  },
  barber: {
    board(c) {
      fill(c, '#f4f1ea', 0, 0, 1024, 176);
      for (const x of [0, 944]) {
        c.save();
        c.beginPath();
        c.rect(x, 0, 80, 176);
        c.clip();
        for (let i = -3; i < 9; i += 1) shape(c, i % 2 ? '#b5302a' : '#2b4f8c', [[x, i * 44], [x + 80, i * 44 - 50], [x + 80, i * 44 - 28], [x, i * 44 + 22]]);
        c.restore();
      }
      text(c, 'PELUQUERÍA', 512, 76, `600 96px ${NARROW}`, '#1f3a68', 820);
      text(c, 'SEÑORAS  Y  CABALLEROS', 512, 138, `600 30px ${NARROW}`, '#b5302a', 760);
    },
    icon(c) {
      fill(c, '#1f3a68', 0, 0, 304, 304);
      // Tijeras abiertas.
      line(c, '#f4f1ea', 20, [[96, 50], [188, 206]]);
      line(c, '#f4f1ea', 20, [[208, 50], [116, 206]]);
      ring(c, '#e0574c', 17, 98, 234, 30);
      ring(c, '#e0574c', 17, 206, 234, 30);
      oval(c, '#1f3a68', 152, 144, 7);
    },
    posterA(c) {
      fill(c, '#1f3a68', 0, 0, 236, 304);
      fill(c, '#f4f1ea', 10, 10, 216, 284);
      text(c, 'TARIFAS', 118, 42, `600 38px ${NARROW}`, '#b5302a', 200);
      prices(c, [['Corte', '12 €'], ['Barba', '8 €'], ['Lavado', '5 €'], ['Tinte', '25 €'], ['Peinado', '15 €']], 96, 40, `600 26px ${NARROW}`, '#1f3a68');
    },
    posterB(c) {
      fill(c, '#d9b48a', 0, 0, 236, 304);
      for (const [x, y, hair] of [[66, 84, '#2a1c14'], [170, 84, '#8a4a24'], [66, 222, '#c9a24e'], [170, 222, '#59463a']] as const) {
        oval(c, hair, x, y - 12, 34, 40);
        oval(c, '#edc4a0', x, y + 4, 25, 31);
        fill(c, hair, x - 26, y - 34, 52, 16);
      }
    },
  },
  gunshop: {
    board(c) {
      fill(c, '#18261f', 0, 0, 1024, 176);
      line(c, '#c9a04a', 5, [[14, 14], [1010, 14], [1010, 162], [14, 162]], true);
      line(c, '#c9a04a', 2, [[24, 24], [1000, 24], [1000, 152], [24, 152]], true);
      text(c, 'ARMERÍA', 512, 74, `bold 92px ${SERIF}`, '#e9c56d', 860);
      text(c, 'CAZA  ·  TIRO  ·  CUCHILLERÍA', 512, 132, `600 28px ${NARROW}`, '#d8cfb4', 800);
    },
    icon(c) {
      fill(c, '#18261f', 0, 0, 304, 304);
      // Diana.
      for (const [r, color] of [[126, '#e9dfc6'], [98, '#a5342a'], [68, '#e9dfc6'], [38, '#a5342a'], [12, '#e9dfc6']] as const) oval(c, color, 152, 152, r);
      for (const [x, y] of [[170, 128], [130, 168], [186, 176]] as const) oval(c, '#1a1a1a', x, y, 7);
    },
    posterA(c) {
      // Silueta de tiro.
      fill(c, '#e6dcc4', 0, 0, 236, 304);
      oval(c, '#22262a', 118, 86, 34, 42);
      shape(c, '#22262a', [[30, 292], [40, 160], [92, 128], [144, 128], [196, 160], [206, 292]]);
      for (const r of [22, 44, 66]) ring(c, '#e6dcc4', 3, 118, 206, r);
      oval(c, '#b03a2c', 118, 206, 8);
    },
    posterB(c) {
      fill(c, '#33502f', 0, 0, 236, 304);
      fill(c, '#efe6cd', 12, 12, 212, 280);
      text(c, 'AVISO', 118, 46, `36px ${HEAVY}`, '#a5342a', 200);
      ['Venta solo con', 'licencia en regla.', '', 'Toda arma sale', 'registrada', 'a su nombre.'].forEach((row, i) => text(c, row, 118, 98 + i * 32, `24px ${SERIF}`, '#26302a', 200));
    },
  },
  garage: {
    board(c) {
      fill(c, '#1f2a33', 0, 0, 1024, 176);
      for (let x = -40; x < 1040; x += 56) shape(c, '#e0a021', [[x, 176], [x + 28, 176], [x + 46, 152], [x + 18, 152]]);
      text(c, 'TALLER', 512, 66, `104px ${HEAVY}`, '#f4b52c', 860);
      text(c, 'CHAPA  ·  PINTURA  ·  NEUMÁTICOS', 512, 132, `600 28px ${NARROW}`, '#dfe6ea', 860);
    },
    icon(c) {
      fill(c, '#e0a021', 0, 0, 304, 304);
      // Llave inglesa.
      line(c, '#1f2a33', 40, [[100, 212], [196, 104]]);
      oval(c, '#1f2a33', 206, 92, 50);
      shape(c, '#e0a021', [[206, 92], [216, 24], [280, 78]]);
      oval(c, '#1f2a33', 94, 218, 34);
      oval(c, '#e0a021', 94, 218, 14);
    },
  },
  dealer: {
    board(c) {
      fill(c, '#a5382a', 0, 0, 1024, 176);
      fill(c, '#f3ecdc', 0, 146, 1024, 8);
      text(c, 'CONCESIONARIO', 512, 64, `600 96px ${NARROW}`, '#ffffff', 960);
      text(c, 'VEHÍCULOS NUEVOS Y DE OCASIÓN', 512, 124, `600 28px ${NARROW}`, '#ffd9a0', 860);
    },
    icon(c) {
      fill(c, '#a5382a', 0, 0, 304, 304);
      // Coche de frente.
      shape(c, '#ffffff', [[88, 138], [112, 84], [192, 84], [216, 138]]);
      shape(c, '#a5382a', [[106, 134], [122, 98], [182, 98], [198, 134]]);
      fill(c, '#ffffff', 62, 134, 180, 70);
      fill(c, '#ffffff', 74, 200, 34, 28);
      fill(c, '#ffffff', 196, 200, 34, 28);
      for (const x of [92, 212]) oval(c, '#e9b23a', x, 164, 15);
      fill(c, '#a5382a', 122, 156, 60, 18);
    },
  },
};

const sheets = new Map<SignKind, THREE.MeshStandardMaterial>();

/** Lámina del local. Sin DOM (pruebas en Node) no hay nada que pintar: `null`. */
function sheet(kind: SignKind): THREE.MeshStandardMaterial | null {
  if (typeof document === 'undefined') return null;
  let material = sheets.get(kind);
  if (material) return material;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const pen = canvas.getContext('2d');
  if (!pen) return null;
  for (const spot of Object.keys(SPOTS) as ArtSpot[]) {
    const [x, y, w, h] = SPOTS[spot];
    pen.save();
    pen.beginPath();
    pen.rect(x, y, w, h);
    pen.clip();
    pen.translate(x, y);
    ART[kind][spot]?.(pen);
    pen.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  material = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.65 });
  sheets.set(kind, material);
  return material;
}

/** Placa de `w` × `h` metros con una pieza de la lámina, mirando a +Z. */
export function signPanel(kind: SignKind, spot: ArtSpot, w: number, h: number): THREE.Mesh | null {
  const material = sheet(kind);
  if (!material) return null;
  const [x, y, pw, ph] = SPOTS[spot];
  const geometry = new THREE.PlaneGeometry(w, h);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (x + 1 + uv.getX(i) * (pw - 2)) / W, 1 - (y + 1 + (1 - uv.getY(i)) * (ph - 2)) / H);
  return new THREE.Mesh(geometry, material);
}

/** De noche los rótulos se iluminan. */
export function lightSigns(night: number): void {
  for (const material of sheets.values()) material.emissiveIntensity = night * 0.6;
  lightBoards(night);
  lightLettering(night);
}
