import * as THREE from 'three';

/**
 * Rotulación pública: letras de relieve de las fachadas, placas con el nombre de las calles y tótems del
 * campus. Todo sale de unas pocas láminas compartidas, repartidas por baldas.
 */
const SIZE = 2048;
type Pen = CanvasRenderingContext2D;
interface Spot { sheet: number; x: number; y: number; w: number; h: number }
interface Sheet { pen: Pen; map: THREE.CanvasTexture; face: THREE.MeshStandardMaterial; edge: THREE.MeshStandardMaterial; x: number; y: number; row: number }

const sheets: Sheet[] = [];
const spots = new Map<string, Spot>();

function newSheet(): Sheet {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const made = {
    pen: canvas.getContext('2d')!, map, x: 0, y: 0, row: 0,
    face: new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.1, alphaTest: 0.45 }),
    // El canto de las letras: el mismo dibujo, en sombra.
    edge: new THREE.MeshStandardMaterial({ map, color: 0x6f6c68, roughness: 0.6, alphaTest: 0.45 }),
  };
  sheets.push(made);
  return made;
}

/** Sitio para un dibujo de `w` por `h` píxeles; se pinta la primera vez que se pide. */
function spotOf(key: string, w: number, h: number, draw: (pen: Pen, x: number, y: number) => void): Spot {
  const known = spots.get(key);
  if (known) return known;
  let i = sheets.findIndex((s) => (s.x + w <= SIZE && h <= s.row && s.y + s.row <= SIZE) || s.y + s.row + h <= SIZE);
  if (i < 0) { newSheet(); i = sheets.length - 1; }
  const sheet = sheets[i]!;
  if (sheet.x + w > SIZE || h > sheet.row && sheet.x > 0) {
    sheet.y += sheet.row;
    sheet.x = 0;
    sheet.row = 0;
  }
  sheet.row = Math.max(sheet.row, h);
  const spot = { sheet: i, x: sheet.x, y: sheet.y, w, h };
  sheet.x += w;
  draw(sheet.pen, spot.x, spot.y);
  sheet.map.needsUpdate = true;
  spots.set(key, spot);
  return spot;
}

function card(spot: Spot, w: number, h: number): THREE.PlaneGeometry {
  const geometry = new THREE.PlaneGeometry(w, h);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (spot.x + 1 + uv.getX(i) * (spot.w - 2)) / SIZE, 1 - (spot.y + 1 + (1 - uv.getY(i)) * (spot.h - 2)) / SIZE);
  return geometry;
}

const NARROW = '"Bahnschrift", "Arial Narrow", Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

export interface Lettering {
  text: string;
  /** Segunda línea, más pequeña. */
  under?: string;
  ink: string;
  serif?: boolean;
}

/** Alto de un rótulo de `w` metros. */
export const letteringRatio = (l: Lettering): number => (l.under ? 6.4 : 10.6);

/** Letras corpóreas de `w` metros de ancho, de cara a +Z y con el muro en z = 0. Sin DOM (pruebas en Node), `null`. */
export function reliefLetters(l: Lettering, w: number, deep = 0.13): THREE.Group | null {
  if (typeof document === 'undefined') return null;
  const px = w > 9 ? 1024 : 640;
  const high = Math.round(px / letteringRatio(l));
  const spot = spotOf(`letras:${l.text}|${l.under ?? ''}|${l.ink}|${px}`, px, high, (pen, x, y) => {
    pen.fillStyle = l.ink;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const family = l.serif ? SERIF : NARROW;
    const top = l.under ? high * 0.64 : high;
    // El cuerpo se ajusta al ancho: las letras no se estrujan.
    let size = top * 0.9;
    pen.font = `700 ${size}px ${family}`;
    const wide = pen.measureText(l.text).width;
    if (wide > px - 10) { size *= (px - 10) / wide; pen.font = `700 ${size}px ${family}`; }
    pen.fillText(l.text, x + px / 2, y + top / 2 + size * 0.04);
    if (!l.under) return;
    let small = high * 0.3;
    pen.font = `600 ${small}px ${family}`;
    const long = pen.measureText(l.under).width;
    if (long > px - 10) { small *= (px - 10) / long; pen.font = `600 ${small}px ${family}`; }
    pen.fillText(l.under, x + px / 2, y + top + (high - top) / 2);
  });
  const { face, edge } = sheets[spot.sheet]!;
  const group = new THREE.Group();
  const geometry = card(spot, w, w / letteringRatio(l));
  for (const z of [0.3, 0.55, 0.8]) {
    const layer = new THREE.Mesh(geometry, edge);
    layer.position.z = deep * z;
    group.add(layer);
  }
  const front = new THREE.Mesh(geometry, face);
  front.position.z = deep;
  group.add(front);
  return group;
}

/** Parte el nombre de una calle como lo hacen las placas: la vía arriba, las partículas en medio y el nombre en grande. */
export function plateLines(name: string): { via: string; link: string; name: string } {
  const m = name.match(/^(Avenida|Calle|Plaza|Plazuela|Paseo|Ronda|Travesía|Camino|Carretera|Callejón|Glorieta|Cuesta|Urbanización|Pasaje|Parque|Puente|Rotonda|Barrio|Adarve|Callejuela|Rincón)\s+((?:(?:de|del|la|las|los|el)\s+)*)(.+)$/i);
  return m ? { via: m[1]!.toUpperCase(), link: m[2]!.trim().toUpperCase(), name: m[3]!.toUpperCase() } : { via: '', link: '', name: name.toUpperCase() };
}

const PLATE = { w: 168, h: 78 } as const;
/** Medidas de la placa, en metros. */
export const PLATE_M = { w: 0.74, h: 0.34 } as const;

/** Placa de calle: blanca, con filo oscuro y letra de palo con remates, como las de los postes de Cáceres. */
export function streetPlate(name: string): THREE.Mesh | null {
  if (typeof document === 'undefined') return null;
  const spot = spotOf(`placa:${name}`, PLATE.w, PLATE.h, (pen, x, y) => {
    const { w, h } = PLATE;
    pen.fillStyle = '#1b1d20';
    pen.fillRect(x, y, w, h);
    pen.fillStyle = '#f3f2ec';
    pen.fillRect(x + 4, y + 4, w - 8, h - 8);
    pen.fillStyle = '#3c4c66';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const { via, link, name: big } = plateLines(name);
    const words = big.split(' ');
    // Un nombre largo va en dos renglones.
    const cut = big.length > 15 && words.length > 1 ? words.reduce((best, _, i) => (Math.abs(words.slice(0, i).join(' ').length - big.length / 2) < Math.abs(words.slice(0, best).join(' ').length - big.length / 2) ? i : best), 1) : 0;
    const rows = cut ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [big];
    const head = `${via}${rows.length > 1 && link ? ` ${link}` : ''}`;
    const list: [string, number][] = [...(head ? [[head, 14]] as [string, number][] : []), ...(link && rows.length === 1 ? [[link, 10]] as [string, number][] : []), ...rows.map((t): [string, number] => [t, rows.length > 1 ? 18 : 25])];
    const total = list.reduce((n, [, s]) => n + s + 2, 0);
    let at = y + h / 2 - total / 2;
    for (const [t, s] of list) {
      pen.font = `700 ${s}px ${SERIF}`;
      pen.fillText(t, x + w / 2, at + s / 2 + 1, w - 18);
      at += s + 2;
    }
  });
  return new THREE.Mesh(card(spot, PLATE_M.w, PLATE_M.h), sheets[spot.sheet]!.face);
}

/** Cara de un tótem verde del campus: el número del edificio y su nombre, en vertical. */
export function totemFace(number: string, name: string, w: number, h: number): THREE.Mesh | null {
  if (typeof document === 'undefined') return null;
  const spot = spotOf(`totem:${number}|${name}`, 144, 432, (pen, x, y) => {
    pen.fillStyle = '#12965f';
    pen.fillRect(x, y, 144, 432);
    pen.fillStyle = '#f4f7f3';
    pen.textBaseline = 'middle';
    pen.textAlign = 'left';
    pen.fillRect(x + 84, y + 34, 26, 5);
    for (let i = 0; i < 4; i += 1) pen.fillRect(x + 86 + i * 6, y + 42, 3, 26);
    pen.fillRect(x + 84, y + 70, 26, 4);
    pen.font = `300 92px ${NARROW}`;
    pen.fillText(number, x + 14, y + 128, 60);
    pen.font = `600 21px ${NARROW}`;
    // Un renglón por palabra, salvo las partículas.
    const rows: string[] = [];
    for (const word of name.toUpperCase().split(' ')) {
      const last = rows.at(-1);
      if (last !== undefined && (/^(DE|DEL|LA|Y|LOS|LAS)$/.test(word) || /(^| )(DE|DEL|LA|Y|LOS|LAS)$/.test(last)) && `${last} ${word}`.length < 14) rows[rows.length - 1] = `${last} ${word}`;
      else rows.push(word);
    }
    rows.forEach((t, i) => pen.fillText(t, x + 14, y + 196 + i * 25, 122));
  });
  return new THREE.Mesh(card(spot, w, h), sheets[spot.sheet]!.face);
}

/** De noche los rótulos públicos cogen algo de luz de la calle. */
export function lightLettering(night: number): void {
  for (const { face } of sheets) {
    face.emissiveMap ??= face.map;
    face.emissive.setScalar(1);
    face.emissiveIntensity = night * 0.12;
  }
}
