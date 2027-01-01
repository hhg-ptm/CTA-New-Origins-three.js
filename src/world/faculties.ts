import * as THREE from 'three';
import { pointInPolygon, type Vec2 } from '../core/geom';
import { mulberry32 } from '../core/rng';
import type { Materials } from '../render/materials';
import { letteringRatio, reliefLetters } from '../render/lettering';
import { dressHospital, isHospital } from './hospitals';
import { dressLandmark } from './landmarks';
import { dressLocal, spansOf } from './locals';
import { Quads } from './quads';
import { footing, plinth, type Ground } from './slope';
import { dressStation, isStation } from './stations';
import type { BlockDef, FacultyDef, FlatsDef, LocalDef } from './zone';

/** Altos de planta y reparto de lados, los de `flats.ts`; se pasan para no importarlo en círculo. */
interface Measures {
  ground: number;
  storey: number;
  frame: (poly: readonly Vec2[], i: number) => { origin: Vec2; along: Vec2; out: Vec2; len: number };
}

/** Ventanas de cada edificio: cuadradas de tres en tres con persiana, verticales entre pilares, de arco, vestíbulo de cristal, ranuras altas en grupos, cuadradas, corridas, de cuadrícula, tras lamas, o muro ciego con una franja arriba. */
export type Openings = 'trio' | 'piers' | 'arches' | 'glass' | 'closed' | 'slots' | 'small' | 'ribbon' | 'grid' | 'slats' | 'blind';

export interface FacultyLook {
  wall: number;
  low: Openings;
  high: Openings;
  /** Carpintería. */
  frame: number;
  /** Paños entre las ventanas corridas. */
  between?: number;
  /** Peto de la azotea de otro material, con su alto. */
  crown?: { color: number; h: number };
  /** Despiece del muro: paneles de este ancho y alto, o chapa ondulada en horizontal. */
  panel?: { w: number; h: number } | 'ribbed';
  /** Color de la cubierta; sin él, el que tenga en la ortofoto. */
  roof?: number;
  solar?: boolean;
  /** El piso alto vuela a trechos sobre el bajo. */
  juts?: number;
  /** Lados largos con el cuerpo alto forrado de chapa, en saledizo y con ventana corrida. */
  sleeve?: { color: number; over: number };
  /** Lucernario a lo largo de la cubierta, o entramado de vigas sobre ella. */
  spine?: boolean;
  trellis?: boolean;
  /** Persianas: su color; sin él no lleva. */
  blinds?: number;
  letters: string;
  /** Marquesina de la entrada; con `round`, pórtico de columnas blancas. */
  porch: { color: number; round?: boolean };
}

/** Vistas en fotografías del campus y, las cubiertas, en la ortofoto. */
export const FACULTY: Record<FacultyDef['look'], FacultyLook> = {
  letras: { wall: 0xd3cfc4, low: 'ribbon', high: 'blind', frame: 0x2c3136, sleeve: { color: 0x6c7075, over: 1.1 }, panel: { w: 3.6, h: 1.8 }, roof: 0x9b9489, solar: true, letters: '#3a3d40', porch: { color: 0x8f8b82 } },
  biblioteca: { wall: 0xcfc7b6, low: 'blind', high: 'grid', frame: 0x3b4146, trellis: true, panel: { w: 3.6, h: 1.8 }, roof: 0xb9a78d, letters: '#3a3d40', porch: { color: 0x7d3b2c } },
  profesorado: { wall: 0xd6cdb6, low: 'small', high: 'slots', frame: 0x2f3437, panel: { w: 4.8, h: 1.55 }, roof: 0x8f7a68, solar: true, letters: '#4a3b30', porch: { color: 0x5d4f43 } },
  derecho: { wall: 0xb79b76, low: 'grid', high: 'grid', frame: 0xe9e6dc, crown: { color: 0x9c7a56, h: 0.5 }, roof: 0xe6e5e0, letters: '#2d2a27', porch: { color: 0xb59c7a, round: true } },
  politecnica: { wall: 0xdccbab, low: 'trio', high: 'trio', frame: 0x2f3336, blinds: 0xefece4, panel: { w: 1.22, h: 3.05 }, juts: 0.55, spine: true, roof: 0xa9957d, solar: true, letters: '#c9cdd0', porch: { color: 0xcfc6b4 } },
  teleco: { wall: 0xdedbd2, low: 'ribbon', high: 'ribbon', frame: 0x53606a, panel: { w: 3.6, h: 1.55 }, roof: 0xe9e8e3, letters: '#4b4f55', porch: { color: 0xc9c6bd } },
  investigacion: { wall: 0xb4b9be, low: 'ribbon', high: 'ribbon', frame: 0x2d5f8f, between: 0x3f63a6, panel: 'ribbed', roof: 0xa9957d, letters: '#2d4f7a', porch: { color: 0x9fa6ad } },
  anexo: { wall: 0xc9c4b9, low: 'blind', high: 'blind', frame: 0x4b565e, panel: { w: 2.4, h: 1.2 }, roof: 0xb3a28a, letters: '#4b4f55', porch: { color: 0xaaa69c } },
  enfermeria: { wall: 0xa36c50, low: 'ribbon', high: 'ribbon', frame: 0xeeece6, between: 0xe8e5dd, crown: { color: 0x9ba0a4, h: 1.5 }, roof: 0xa08f7b, solar: true, letters: '#24272a', porch: { color: 0xa9adb0 } },
  veterinaria: { wall: 0xd9c6b8, low: 'small', high: 'small', frame: 0xeae6dd, crown: { color: 0xcfd0c8, h: 0.6 }, roof: 0xdad9cd, letters: '#7a3f2c', porch: { color: 0xc9cbc6 } },
  hospital: { wall: 0xa63c30, low: 'ribbon', high: 'ribbon', frame: 0x2b2f33, crown: { color: 0x5c6169, h: 0.45 }, roof: 0x8c8d8e, letters: '#f1ede2', porch: { color: 0xd8a93f } },
  deporte: { wall: 0xd9dad8, low: 'blind', high: 'blind', frame: 0x4d565c, panel: { w: 3, h: 1.2 }, crown: { color: 0xb9c0c5, h: 0.5 }, roof: 0xcfd2d2, solar: true, letters: '#3b4045', porch: { color: 0x9ea4a7 } },
  tecnologico: { wall: 0x7a3b31, low: 'grid', high: 'slats', frame: 0x4a1f22, crown: { color: 0x4a1f22, h: 0.55 }, roof: 0xbfa58c, letters: '#f0e8d8', porch: { color: 0x4a1f22 } },
  institutos: { wall: 0xd7d5ce, low: 'ribbon', high: 'ribbon', frame: 0x46525b, panel: { w: 3.6, h: 1.55 }, roof: 0xe4e3de, solar: true, letters: '#43484d', porch: { color: 0xb5b4ad } },
  // Los de la ciudad. Con fotografía: congresos, múltiples, hacienda, colegio, norba, teatro y bomberos.
  congresos: { wall: 0xf2ebdf, low: 'closed', high: 'closed', frame: 0x33383c, panel: { w: 2.6, h: 0.76 }, letters: '#8f8577', porch: { color: 0xd8d4ca } },
  auditorio: { wall: 0xf2ebdf, low: 'closed', high: 'closed', frame: 0x33383c, panel: { w: 2.6, h: 0.76 }, roof: 0x8895a3, letters: '#8f8577', porch: { color: 0xd8d4ca } },
  multiples: { wall: 0xc3aa9d, low: 'glass', high: 'ribbon', frame: 0xe9e7e2, letters: '#3a3d40', porch: { color: 0xb59c8f } },
  hacienda: { wall: 0xdcc9a4, low: 'piers', high: 'piers', frame: 0x4a4f54, letters: '#2f4a7a', porch: { color: 0xcdb88f } },
  colegio: { wall: 0xe9cfa3, low: 'trio', high: 'trio', frame: 0xf0eee8, blinds: 0xf0ece0, letters: '#4a4540', porch: { color: 0xdcbf8d } },
  norba: { wall: 0xeeebe2, low: 'trio', high: 'piers', frame: 0xf4f3ef, letters: '#1f7a4a', porch: { color: 0xe2ded2 } },
  ladrillo: { wall: 0xa87560, low: 'trio', high: 'ribbon', frame: 0xe9e6de, blinds: 0xe9e4d6, letters: '#f1ede2', porch: { color: 0xdedacf } },
  teatro: { wall: 0xe8a066, low: 'arches', high: 'arches', frame: 0xf2efe6, letters: '#f6f2e8', porch: { color: 0xf0ede4 } },
  bomberos: { wall: 0x9a6450, low: 'blind', high: 'ribbon', frame: 0xb8342c, letters: '#e9e4da', porch: { color: 0xb8342c } },
  salud: { wall: 0xecebe5, low: 'ribbon', high: 'ribbon', frame: 0x5a646b, panel: { w: 3.6, h: 1.55 }, letters: '#2b6e4b', porch: { color: 0xd6d5cf } },
  policia: { wall: 0xb79b76, low: 'trio', high: 'trio', frame: 0x3a4046, letters: '#24406e', porch: { color: 0xd3cfc4 } },
  // Las sedes policiales: lo suyo está en `stations.ts`.
  pizarra: { wall: 0x424446, low: 'closed', high: 'closed', frame: 0x8f9699, letters: '#e8e8e4', porch: { color: 0xe6e8e7 } },
  torre: { wall: 0xf4f5f4, low: 'closed', high: 'closed', frame: 0x8f9699, letters: '#e8e8e4', porch: { color: 0xe6e8e7 } },
  jefatura: { wall: 0xe3d5b8, low: 'closed', high: 'closed', frame: 0x7c2329, letters: '#f3f4f4', porch: { color: 0xe3d5b8 } },
  cuartel: { wall: 0xbd7352, low: 'closed', high: 'closed', frame: 0x6d7478, roof: 0xe3e6e6, letters: '#f4f1e8', porch: { color: 0xa9573a } },
  justicia: { wall: 0xdcd6c8, low: 'glass', high: 'piers', frame: 0x3e454b, panel: { w: 1.8, h: 0.9 }, letters: '#4a4c4f', porch: { color: 0xc8c2b4 } },
  oficial: { wall: 0xdfd6c4, low: 'glass', high: 'ribbon', frame: 0x4c545a, panel: { w: 3, h: 1.5 }, letters: '#44484c', porch: { color: 0xcac2b2 } },
  residencia: { wall: 0xe2c9a6, low: 'trio', high: 'trio', frame: 0xe6e2d8, blinds: 0xe9e3d4, letters: '#5a463a', porch: { color: 0xcdb088 } },
  // Los hospitales: lo suyo está en `hospitals.ts`.
  hladrillo: { wall: 0xb98063, low: 'closed', high: 'closed', frame: 0xe9e6de, letters: '#e4e7e6', porch: { color: 0xc9ccca } },
  hcrema: { wall: 0xf0dba6, low: 'closed', high: 'closed', frame: 0xe9e6de, letters: '#b3352a', porch: { color: 0xf1f1ed } },
  hgris: { wall: 0xcfd2d0, low: 'closed', high: 'closed', frame: 0xe9e6de, letters: '#44494c', porch: { color: 0xc9ccca } },
  hmontana: { wall: 0xf3e6c6, low: 'closed', high: 'closed', frame: 0x4d463c, letters: '#4a4238', porch: { color: 0xc9b79a } },
  hclinica: { wall: 0xc98a6c, low: 'closed', high: 'closed', frame: 0xe9e6df, letters: '#2b6f7a', porch: { color: 0x31578c } },
  hblanca: { wall: 0xffffff, low: 'closed', high: 'closed', frame: 0x23282c, letters: '#2c6f78', porch: { color: 0xf1f1ed } },
  // El Perú: aplacado de arenisca y, en el torreón, gres pardo.
  peru: { wall: 0xdcc6a8, low: 'closed', high: 'closed', frame: 0x2b2f33, panel: { w: 1.5, h: 0.62 }, letters: '#2c3a44', porch: { color: 0x54402f } },
  torreon: { wall: 0x75543c, low: 'closed', high: 'closed', frame: 0x2b2f33, panel: { w: 0.9, h: 0.6 }, letters: '#e8e4da', porch: { color: 0x54402f } },
  // La Montaña: el cuerpo de la portada lleva las ventanas puestas a mano.
  santuario: { wall: 0xf4f2ec, low: 'closed', high: 'closed', frame: 0x4a3626, letters: '#4a3626', porch: { color: 0xf4f2ec } },
  encalado: { wall: 0xf4f2ec, low: 'small', high: 'small', frame: 0x4a3626, letters: '#4a3626', porch: { color: 0xf4f2ec } },
  mamposteria: { wall: 0xa58a6c, low: 'small', high: 'small', frame: 0x2b2522, panel: { w: 0.9, h: 0.45 }, letters: '#4a3626', porch: { color: 0xb59c7a } },
  pabellon: { wall: 0xc9cdcf, low: 'closed', high: 'blind', frame: 0x4d565c, panel: 'ribbed', letters: '#2f5f8a', porch: { color: 0x8f9699 } },
};

/** Los que llevan las letras en la fachada, sobre un paño sin ventanas. */
const PLAIN_PANEL: ReadonlySet<Openings> = new Set(['trio', 'piers', 'closed']);

const WOOD = 0xb39a7c;

/** Fachadas de una facultad. Devuelve las columnas que estorban el paso. */
export function dressFaculty(body: THREE.Object3D, mats: Materials, def: BlockDef, flats: FlatsDef, faculty: FacultyDef, street: Ground, open: ReadonlySet<LocalDef>, m: Measures): { poly: Vec2[]; top: number }[] {
  const look = FACULTY[faculty.look];
  const rnd = mulberry32(def.id * 337);
  const quads = new Quads();
  const wall = mats.plasterTinted(look.wall);
  const frame = mats.solid(look.frame, 0.5, 0.15);
  const joint = mats.solid(new THREE.Color(look.wall).multiplyScalar(0.72).getHex(), 0.95);
  const between = look.between === undefined ? null : mats.solid(look.between, 0.6, 0.1);
  const stone = mats.surface('concrete');
  const blinds = look.blinds === undefined ? null : mats.solid(look.blinds, 0.8);
  const glaze = (x0: number, x1: number, y0: number, y1: number, z: number, kind: 'office' | 'hall' = 'office'): void => quads.window(mats.window, x0, x1, y0, y1, z, kind, rnd());
  const solids: { poly: Vec2[]; top: number }[] = [];
  const crown = look.crown?.h ?? 0;

  /** Un paño de ventanas entre `x0` y `x1`, con el suelo del piso en `y` y el techo en `top`. */
  const windows = (kind: Openings, x0: number, x1: number, y: number, top: number, lift = 0): void => {
    const span = x1 - x0;
    if (kind === 'closed' || span < 1.6 || top - y < 2.2) return;
    const box = (material: THREE.Material, a: number, b: number, p: number, q: number, depth: number, back = 0): void => quads.box(material, a, b, p, q, depth, back + lift);
    const glaze = (a: number, b: number, p: number, q: number, z: number, room: 'office' | 'hall' = 'office'): void => quads.window(mats.window, a, b, p, q, z + lift, room, rnd());
    if (kind === 'trio') {
      // Cuadradas, de tres en tres, con la persiana a cualquier altura.
      const [half, gap] = [0.52, 1.36];
      const [low, high] = [y + 1.02, Math.min(top - 0.3, y + 2.12)];
      const n = Math.max(1, Math.round(span / 6.1));
      for (let g = 0; g < n; g += 1) {
        const c = x0 + ((g + 0.5) * span) / n;
        const fit = Math.max(1, Math.min(3, Math.floor((span / n - 0.5) / gap)));
        for (let k = 0; k < fit; k += 1) {
          const x = c + (k - (fit - 1) / 2) * gap;
          glaze(x - half, x + half, low, high, 0.02);
          for (const s of [-1, 1]) box(frame, x + s * half - 0.04, x + s * half + 0.04, low - 0.04, high + 0.04, 0.06);
          for (const h of [low, high]) box(frame, x - half, x + half, h - 0.04, h + 0.04, 0.07);
          box(frame, x - 0.025, x + 0.025, low, high, 0.045);
          if (blinds === null) continue;
          const drop = rnd();
          if (drop > 0.18) box(blinds, x - half + 0.03, x + half - 0.03, high - (high - low) * (drop > 0.72 ? 0.97 : 0.15 + drop * 0.75), high - 0.03, 0.04);
        }
      }
      return;
    }
    if (kind === 'piers') {
      // Pilares de arriba abajo y, entre ellos, tres ventanas altas.
      const n = Math.max(1, Math.round(span / 4.6));
      const w = span / n;
      const [low, high] = [y + 0.85, Math.min(top - 0.35, y + 2.6)];
      for (let k = 0; k < n; k += 1) {
        const a = x0 + k * w;
        for (let i = 0; i < 3; i += 1) {
          const p = a + 0.42 + (i * (w - 0.84)) / 3;
          const q = p + (w - 0.84) / 3 - 0.16;
          glaze(p, q, low, high, 0.02);
          box(frame, p, q, low + (high - low) * 0.68, low + (high - low) * 0.68 + 0.05, 0.05);
          for (const s of [p, q]) box(frame, s - 0.03, s + 0.03, low, high, 0.06);
        }
        box(wall, a + 0.3, a + w - 0.3, low - 0.14, low, 0.12);
        box(wall, a - 0.22, a + 0.22, y, top, 0.24);
      }
      box(wall, x1 - 0.22, x1 + 0.02, y, top, 0.24);
      return;
    }
    if (kind === 'arches') {
      const n = Math.max(1, Math.round(span / 3.5));
      const w = span / n;
      for (let k = 0; k < n; k += 1) {
        const c = x0 + (k + 0.5) * w;
        const [low, high] = [y + 0.7, Math.min(top - 1, y + 2)];
        glaze(c - 0.6, c + 0.6, low, high, 0.03);
        // El medio punto, por escalones finos.
        for (let i = 0; i < 4; i += 1) { const r = 0.6 * Math.sqrt(1 - ((i + 0.5) / 4) ** 2); glaze(c - r, c + r, high + i * 0.15, high + (i + 1) * 0.15, 0.03); box(frame, c - r - 0.16, c - r, high + i * 0.15, high + (i + 1) * 0.15, 0.09); box(frame, c + r, c + r + 0.16, high + i * 0.15, high + (i + 1) * 0.15, 0.09); }
        box(frame, c - 0.3, c + 0.3, high + 0.6, high + 0.74, 0.1);
        for (const s of [-1, 1]) box(frame, c + s * 0.68 - 0.08, c + s * 0.68 + 0.08, low - 0.1, high, 0.09);
        box(frame, c - 0.03, c + 0.03, low, high + 0.55, 0.06);
        box(frame, c - 0.85, c + 0.85, low - 0.16, low, 0.14);
      }
      box(frame, x0, x1, top - 0.16, top, 0.14);
      return;
    }
    if (kind === 'glass') {
      const [low, high] = [y + 0.12, Math.min(top - 0.25, y + 3.1)];
      const n = Math.max(1, Math.round(span / 2.2));
      for (let k = 0; k < n; k += 1) glaze(x0 + (k * span) / n, x0 + ((k + 1) * span) / n, low, high, 0.03, 'hall');
      for (let k = 0; k <= n; k += 1) { const x = Math.min(x1 - 0.04, Math.max(x0 + 0.04, x0 + (k * span) / n)); box(frame, x - 0.04, x + 0.04, low, high, 0.08); }
      box(frame, x0, x1, low + 2.15, low + 2.22, 0.08);
      return;
    }
    if (kind === 'blind') {
      // Muro ciego: la luz entra por una franja bajo la cubierta.
      if (span < 4) return;
      glaze(x0 + 0.5, x1 - 0.5, top - 0.85, top - 0.3, 0.04);
      for (let x = x0 + 0.5; x < x1 - 0.4; x += 1.2) box(frame, x - 0.03, x + 0.03, top - 0.88, top - 0.27, 0.07);
      return;
    }
    if (kind === 'ribbon') {
      const [low, high] = [y + 1, Math.min(top - 0.35, y + 2.25)];
      const n = Math.max(1, Math.round((span - 0.8) / 1.5));
      const w = (span - 0.8) / n;
      for (let k = 0; k < n; k += 1) {
        const a = x0 + 0.4 + k * w;
        if (between && k % 3 === 2) box(between, a, a + w, low, high, 0.05);
        else glaze(a, a + w, low, high, 0.04);
        box(frame, a - 0.03, a + 0.03, low, high, 0.08);
      }
      for (const [p, q] of [[low - 0.07, low], [high, high + 0.07]] as const) box(frame, x0 + 0.4, x1 - 0.4, p, q, 0.1);
      return;
    }
    if (kind === 'grid' || kind === 'slats') {
      const [low, high] = [y + (kind === 'slats' ? 0.15 : 0.5), top - (kind === 'slats' ? 0.2 : 0.5)];
      const n = Math.max(1, Math.round((span - 0.6) / 3.4));
      const w = (span - 0.6) / n;
      for (let k = 0; k < n; k += 1) {
        const [a, b] = [x0 + 0.3 + k * w + 0.22, x0 + 0.3 + (k + 1) * w - 0.22];
        glaze(a, b, low, high, 0.04);
        for (let x = a; x <= b + 0.01; x += (b - a) / 4) box(frame, x - 0.025, x + 0.025, low, high, 0.07);
        for (let h = low; h <= high + 0.01; h += (high - low) / 3) box(frame, a, b, h - 0.025, h + 0.025, 0.07);
      }
      if (kind === 'slats') {
        // Lamas de madera de suelo a techo, colgadas de un vuelo de acero.
        const [steel, wood] = [mats.solid(look.frame, 0.55, 0.35), mats.timber(WOOD)];
        for (const [p, q] of [[y - 0.28, y], [top - 0.2, top + 0.1]] as const) box(steel, x0, x1, p, q, 1.05);
        for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.62) box(wood, x - 0.13, x + 0.13, y, top - 0.2, 0.09, 0.9);
        for (let x = x0; x <= x1; x += 6) box(steel, Math.max(x0, x - 0.12), Math.min(x1, x + 0.12), y, top, 0.2, 0.85);
      }
      return;
    }
    // Huecos sueltos por grupos, con paños ciegos en medio.
    const slots = kind === 'slots';
    const [half, gap, many] = slots ? [0.33, 1.35, 7] : [0.52, 2.1, 3];
    const [low, high] = slots ? [y + 0.55, Math.min(top - 0.4, y + 2.5)] : [y + 1.05, Math.min(top - 0.4, y + 2.1)];
    const group = many * gap + (slots ? 2.6 : 2.2);
    const n = Math.max(1, Math.round(span / group));
    for (let g = 0; g < n; g += 1) {
      const c = x0 + ((g + 0.5) * span) / n;
      const fit = Math.min(many, Math.floor((span / n - 0.7) / gap));
      for (let k = 0; k < fit; k += 1) {
        const x = c + (k - (fit - 1) / 2) * gap;
        glaze(x - half, x + half, low, high, 0.03);
        for (const s of [-1, 1]) box(frame, x + s * half - 0.035, x + s * half + 0.035, low - 0.04, high + 0.04, 0.07);
        for (const h of [low, high]) box(frame, x - half, x + half, h - 0.04, h + 0.04, 0.09);
        if (rnd() < 0.4) box(mats.solid(0xddd6c6, 0.8), x - half + 0.03, x + half - 0.03, high - (high - low) * (0.2 + rnd() * 0.6), high, 0.05);
      }
    }
  };

  const nearest = (p: Vec2): { edge: number; at: number } => {
    let best = { edge: -1, at: 0, far: Infinity };
    def.poly.forEach((_, i) => {
      if (flats.seen[i] !== 0) return;
      const { origin, along, len } = m.frame(def.poly, i);
      if (len < 3) return;
      const at = Math.max(0, Math.min(len, (p.x - origin.x) * along.x + (p.z - origin.z) * along.z));
      const far = Math.hypot(origin.x + along.x * at - p.x, origin.z + along.z * at - p.z);
      if (far < best.far) best = { edge: i, at, far };
    });
    return best;
  };
  const ward = faculty.landmark !== undefined && isHospital(faculty.landmark) ? faculty.landmark : null;
  const gate = faculty.gate && !ward ? nearest(faculty.gate) : null;
  const plate = faculty.sign && !ward ? nearest(faculty.sign) : null;

  def.poly.forEach((_, i) => {
    const from = flats.seen[i] ?? -1;
    if (from < 0) return;
    const side = m.frame(def.poly, i);
    const { origin, along, out, len } = side;
    const foot = footing(street, side);
    quads.frame(origin, along, out);
    const floorY = (n: number): number => (n === 0 ? flats.base : flats.base + m.ground + (n - 1) * m.storey);
    const roof = def.y1 - crown;
    /** Paño liso para las letras, si las ventanas las taparían. */
    const letters = plate?.edge === i && faculty.name ? lettersOf(faculty, look, len, plate.at) : null;
    const sleeved = look.sleeve !== undefined && len > 26 && flats.floors > 1;

    // Despiece de los paneles, o la chapa.
    const start = from === 0 ? foot(0, len).high + 0.4 : floorY(from);
    if (look.panel === 'ribbed') for (let y = start; y < roof; y += 0.32) quads.box(joint, 0, len, y, y + 0.035, 0.012);
    else if (look.panel) {
      for (let y = def.y1 - look.panel.h; y > start; y -= look.panel.h) quads.pane(joint, 0, len, y, y + 0.03, 0.008);
      for (let x = look.panel.w; x < len - 0.6; x += look.panel.w) quads.pane(joint, x, x + 0.03, start, roof, 0.008);
    }

    let door: readonly [number, number] | null = null;
    if (from === 0) {
      const notch = flats.notch?.edge === i ? [len - flats.notch.to, len - flats.notch.from] as const : null;
      const taken = [...(notch ? [notch] : []), ...spansOf(flats.locals, i)];
      const ceiling = flats.base + m.ground;
      if (gate?.edge === i && len > 4) {
        const half = Math.min(4.2, len / 2 - 0.5);
        const c = Math.max(half + 0.3, Math.min(len - half - 0.3, gate.at));
        if (taken.every(([p, q]) => c + half < p || c - half > q)) door = [c - half, c + half];
      }
      plinth(quads, stone, 0, len, foot, 0.4, 0.05, [...taken, ...(door ? [door] : [])]);
      for (const local of flats.locals ?? []) if (local.edge === i) dressLocal(body, quads, mats, side, foot, street, ceiling, local, open.has(local));
      quads.frame(origin, along, out);
      if (door) {
        // Entrada acristalada, bajo la marquesina o el pórtico.
        const [a, b] = door;
        const step = foot(a, b);
        const top = Math.max(step.high + 2.7, Math.min(ceiling, step.high + 3.3));
        glaze(a, b, step.high + 0.08, top - 0.15, 0.05, 'hall');
        for (let x = a; x <= b + 0.01; x += (b - a) / 6) quads.box(frame, x - 0.04, x + 0.04, step.high, top - 0.1, 0.1);
        quads.box(frame, a, b, step.high + 2.2, step.high + 2.28, 0.1);
        const slab = mats.plasterTinted(look.porch.color);
        const [p, q, deep] = [Math.max(-0.2, a - 1.6), Math.min(len + 0.2, b + 1.6), look.porch.round ? 3 : 2.2];
        quads.box(slab, p, q, top, top + (look.porch.round ? 1 : 0.35), deep);
        const n = look.porch.round ? 4 : 2;
        for (let k = 0; k < n; k += 1) {
          const x = p + 0.45 + ((q - p - 0.9) * k) / (n - 1);
          const at = { x: origin.x + along.x * x + out.x * (deep - 0.4), z: origin.z + along.z * x + out.z * (deep - 0.4) };
          const y = street(at.x, at.z);
          const r = look.porch.round ? 0.24 : 0.11;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(r, r, top - y + 0.3, look.porch.round ? 14 : 8), mats.solid(look.porch.round ? 0xeceae2 : look.frame, 0.7));
          post.position.set(at.x, (top + y - 0.3) / 2, at.z);
          body.add(post);
          solids.push({ poly: [[-r, -r], [r, -r], [r, r], [-r, r]].map(([dx, dz]) => ({ x: at.x + dx!, z: at.z + dz! })), top });
        }
        if (look.porch.round) quads.box(mats.surface('clayTile'), p, q, step.low - 0.5, step.high + 0.02, deep);
      }
      // Los paños entre lo que ya está puesto.
      const cuts = [...taken, ...(door ? [door] : [])].sort((p, q) => p[0] - q[0]);
      let x = 0;
      for (const [p, q] of [...cuts, [len, len] as const]) {
        const street0 = p - x > 1.6 ? foot(x, p).high : 0;
        if (p - x > 1.6) windows(look.low, x, p, Math.max(flats.base, street0), Math.min(ceiling, flats.floors === 1 ? roof : ceiling));
        x = Math.max(x, q);
      }
    }
    if (sleeved) {
      // Cuerpo alto de chapa gris, volado, con su ventana corrida bajo el alero.
      const { color, over } = look.sleeve!;
      const y = Math.max(floorY(Math.max(1, flats.floors - 2)), start);
      const metal = mats.solid(color, 0.5, 0.45);
      const seam = mats.solid(new THREE.Color(color).multiplyScalar(0.6).getHex(), 0.7, 0.2);
      if (roof - y > 2.6) {
        quads.box(metal, 0.4, len - 0.4, y, def.y1 + 0.45, over);
        for (let h = y + 0.25; h < roof - 2; h += 0.25) quads.pane(seam, 0.4, len - 0.4, h, h + 0.035, over + 0.008);
        windows('ribbon', 0.6, len - 0.6, roof - 2.7, roof, over);
        quads.box(metal, 0.1, len - 0.1, def.y1 + 0.45, def.y1 + 0.62, over + 0.9);
      }
    }
    for (let n = Math.max(1, from); n < flats.floors && !sleeved; n += 1) {
      const last = n === flats.floors - 1;
      // Los muros ciegos solo se abren arriba del todo.
      if (look.high === 'blind' && !last) continue;
      const [y, top] = [floorY(n), last ? roof : floorY(n) + m.storey];
      const clear = last && letters && PLAIN_PANEL.has(look.high) ? [[0, letters.c - letters.w / 2 - 0.2], [letters.c + letters.w / 2 + 0.2, len]] as const : [[0, len]] as const;
      if (look.juts && len > 16) {
        // Vuela un trecho sí y otro no, con una bajante de chapa en cada quiebro.
        const many = Math.max(3, Math.round(len / 12) | 1);
        for (let k = 0; k < many; k += 1) {
          const [a, b] = [(k * len) / many, ((k + 1) * len) / many];
          const lift = k % 2 === 0 || (letters && a < letters.c + letters.w / 2 && b > letters.c - letters.w / 2) ? 0 : look.juts;
          if (lift) {
            quads.box(wall, a, b, y - 0.25, def.y1 + 0.55, lift);
            for (let x = a + 1.22; x < b - 0.5; x += 1.22) quads.pane(joint, x, x + 0.025, y - 0.25, roof, lift + 0.008);
            if (n === 1) quads.box(mats.solid(0xa9afb3, 0.35, 0.7), a - 0.34, a - 0.14, flats.base + 0.5, def.y1 - 0.2, 0.24);
          }
          for (const [p, q] of clear) if (Math.min(q, b) - Math.max(p, a) > 1.8) windows(look.high, Math.max(p, a), Math.min(q, b), y, top, lift);
        }
        continue;
      }
      for (const [p, q] of clear) if (q - p > 1.6) windows(look.high, p, q, y, top);
    }
    if (look.crown) quads.box(mats.solid(look.crown.color, 0.6, 0.15), -0.06, len + 0.06, roof, def.y1 + 0.35, 0.1, -0.2);
    else if (!flats.clay && !faculty.hip) quads.box(wall, 0, len, def.y1, def.y1 + 0.55, 0.03, -0.22);
    if (!flats.clay && !faculty.hip) quads.box(mats.solid(0x8d9093, 0.6, 0.3), -0.05, len + 0.05, def.y1 + (look.crown ? 0.35 : 0.55), def.y1 + (look.crown ? 0.41 : 0.61), 0.09, -0.26);

    if (letters && faculty.name) {
      const face = reliefLetters({ text: faculty.name, ...(faculty.under ? { under: faculty.under } : {}), ink: look.letters }, letters.w);
      if (face) {
        const h = letters.w / letteringRatio({ text: faculty.name, ...(faculty.under ? { under: faculty.under } : {}), ink: '' });
        const portico = door && look.porch.round;
        const over = door && Math.abs((door[0] + door[1]) / 2 - letters.c) < letters.w / 2 + 3;
        // En el pórtico, sobre las columnas; con ventanas hasta arriba, en el peto; si no, bajo él.
        const [y, z] = portico ? [Math.max(foot(...door!).high + 2.7, Math.min(flats.base + m.ground, foot(...door!).high + 3.3)) + 0.5, 3.02]
          : sleeved ? [def.y1 + 0.75 + h / 2, look.sleeve!.over + 0.3]
            : look.crown && look.crown.h > 1 ? [roof + 0.95, 0.12]
              : flats.floors === 1 && over ? [Math.max(def.y1 + 0.1, foot(...door!).high + 3.8 + h / 2), 0.08]
                : flats.floors > 1 && (PLAIN_PANEL.has(look.high) || look.high === 'blind') ? [def.y1 + (flats.clay ? -0.35 : 0.12) - h / 2 - (look.high === 'blind' ? 1.1 : 0), 0.05]
                  : [def.y1 + (flats.clay ? -0.3 - h / 2 : 0.06), 0.1];
        const x = portico ? (door![0] + door![1]) / 2 : letters.c;
        face.position.set(origin.x + along.x * x + out.x * z, y, origin.z + along.z * x + out.z * z);
        face.rotation.y = Math.atan2(out.x, out.z);
        body.add(face);
      }
    }
  });

  if (ward) solids.push(...dressHospital(ward, body, quads, mats, def, street, faculty, m));
  else if (faculty.landmark && isStation(faculty.landmark)) solids.push(...dressStation(faculty.landmark, body, quads, mats, def, street, faculty.rank ?? 0));
  else if (faculty.landmark && !isHospital(faculty.landmark) && faculty.landmark !== 'sanjuan') dressLandmark(faculty.landmark, body, quads, mats, def, street, look.wall);
  if (!flats.clay && faculty.rank === undefined) roofOf(quads, mats, def, look, m);
  for (const { kind, x, z, r = 2 } of faculty.hip ? [] : faculty.tops ?? []) {
    if (!pointInPolygon(x, z, def.poly)) continue;
    const at = def.y1 + 0.04;
    const pale = mats.solid(0xf1f2f0, 0.45, 0.1);
    if (kind === 'dome') {
      // Observatorio: un casetón, el tambor y la cúpula con su ranura.
      quads.frame({ x, z }, { x: 1, z: 0 }, { x: 0, z: 1 }).box(wall, -r * 1.7, r * 1.7, at, at + 2.4, r * 1.3, -r * 1.3);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.7, 24), pale);
      drum.position.set(x, at + 2.75, z);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), pale);
      dome.position.set(x, at + 3.1, z);
      const slit = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.16, 5, 14, Math.PI / 2), mats.solid(0x5b6166, 0.5, 0.3));
      slit.position.set(x, at + 3.1, z);
      body.add(drum, dome, slit);
    } else {
      const glass = new THREE.Mesh(new THREE.ConeGeometry(r * 1.42, r * 1.25, 4).rotateY(Math.PI / 4), pale);
      glass.position.set(x, at + 0.5 + r * 0.62, z);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, 0.5, r * 2.1), mats.surface('concrete'));
      rim.position.set(x, at + 0.25, z);
      body.add(glass, rim);
    }
  }
  quads.build(body);
  return solids;
}

/** Centro y largo del rótulo en su lado. */
function lettersOf(faculty: FacultyDef, look: FacultyLook, len: number, at: number): { c: number; w: number } | null {
  const w = Math.min(faculty.wide ?? 13, len - 0.8, look.porch.round ? 12 : 99);
  return w > 3 ? { c: Math.max(w / 2 + 0.4, Math.min(len - w / 2 - 0.4, at)), w } : null;
}

/** Filas de placas solares y algún aparato, a lo largo del lado más largo. */
function roofOf(quads: Quads, mats: Materials, def: BlockDef, look: FacultyLook, m: Measures): void {
  const front = def.poly.map((_, i) => m.frame(def.poly, i)).reduce((p, q) => (q.len > p.len ? q : p));
  const { along, out } = front;
  const c = { x: def.poly.reduce((n, p) => n + p.x, 0) / def.poly.length, z: def.poly.reduce((n, p) => n + p.z, 0) / def.poly.length };
  const reach = Math.max(...def.poly.map((p) => Math.hypot(p.x - c.x, p.z - c.z)));
  const y = def.y1 + 0.04;
  quads.frame(c, along, out);
  const slab = (material: THREE.Material, u0: number, u1: number, y0: number, y1: number, v0: number, v1: number): void => quads.box(material, u0, u1, y0, y1, v0 < 0 ? v1 : v1 - v0, v0);
  /** Si cabe una pieza de `u` a `u + w` por `v` a `v + d`, sin pisar el peto. */
  const fits = (u: number, w: number, v: number, d: number): boolean => [[u - 1, v - 1], [u + w + 1, v - 1], [u + w + 1, v + d + 1], [u - 1, v + d + 1], [u + w / 2, v + d / 2]].every(([a, b]) =>
    pointInPolygon(c.x + along.x * a! + out.x * b!, c.z + along.z * a! + out.z * b!, def.poly));
  if (look.spine && reach > 12) {
    // Lucernario corrido: paredes de cristal con montantes y tapa clara.
    const [glass, bar, lid] = [mats.solid(0x7d97a3, 0.15, 0.4), mats.solid(0x3a4045, 0.5, 0.4), mats.solid(0xd9d6cc, 0.8)];
    for (let u = -reach; u <= reach; u += 2) {
      if (!fits(u, 2, -1.3, 2.6)) continue;
      slab(glass, u, u + 2, y, y + 1.25, -1.2, 1.2);
      slab(bar, u - 0.05, u + 0.05, y, y + 1.3, -1.26, 1.26);
      slab(lid, u, u + 2, y + 1.25, y + 1.4, -1.5, 1.5);
    }
  }
  if (look.trellis && reach > 10) {
    const beam = mats.solid(0xe4e0d6, 0.7);
    for (let u = -reach; u <= reach; u += 1.6) {
      let from: number | null = null;
      for (let v = -reach; v <= reach; v += 2) {
        const ok = fits(u, 0.2, v, 2);
        if (ok && from === null) from = v;
        if (ok || from === null) continue;
        slab(beam, u, u + 0.12, y + 2.2, y + 2.42, from, v);
        if (Math.round(u / 1.6) % 3 === 0) for (const p of [from, v - 0.14]) slab(beam, u, u + 0.14, y, y + 2.2, p, p + 0.14);
        from = null;
      }
    }
  }
  if (look.solar && reach > 9) {
    const [cell, rail] = [mats.solid(0x26314a, 0.32, 0.35), mats.solid(0xb4b8ba, 0.5, 0.5)];
    for (let v = -reach; v < reach; v += 2.9) {
      let from: number | null = null;
      if (look.spine && v > -3.2 && v < 1.8) continue;
      for (let u = -reach; u <= reach; u += 1.7) {
        const ok = fits(u, 1.7, v, 1.5);
        if (ok && from === null) from = u;
        if (ok || from === null) continue;
        if (u - from > 3) {
          slab(cell, from, u, y + 0.34, y + 0.4, v, v + 1.5);
          slab(rail, from, u, y, y + 0.34, v + 1.38, v + 1.45);
        }
        from = null;
      }
    }
    return;
  }
  const rnd = mulberry32(def.id * 53);
  for (let k = 0; k < Math.min(6, reach / 6); k += 1) {
    const [u, v] = [(rnd() - 0.5) * reach * 1.4, (rnd() - 0.5) * reach * 1.4];
    if (!fits(u, 2.2, v, 1.3)) continue;
    slab(mats.solid(0xc7cac9, 0.5, 0.3), u, u + 2.2, y, y + 1.1, v, v + 1.3);
  }
}

/** La cubierta plana de un bloque: la de su facultad, la que tiene en la ortofoto o, si no consta, baldosa o grava. */
export function flatTop(mats: Materials, id: number, flats: FlatsDef | undefined): THREE.Material {
  const own = flats?.faculty && FACULTY[flats.faculty.look].roof;
  if (own !== undefined) return mats.solid(own, 0.95);
  if (flats?.style) return mats.surface('granite');
  return flats?.top !== undefined ? mats.flatRoof(flats.top) : mats.surface(id % 3 ? 'clayTile' : 'roofing');
}
