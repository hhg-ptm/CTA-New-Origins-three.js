import type { Vec2 } from '../../core/geom';
import type { FacultyDef, TotemDef } from '../zone';
import publicos from './caceres-publicos.json';

type Row = readonly [x0: number, z0: number, x1: number, z1: number, def: FacultyDef];

/** Las facultades del campus, por el recinto en el que cae cada cuerpo del edificio; vale la primera que lo contenga. */
const FACULTADES: readonly Row[] = [
  // El San Pedro de Alcántara: la torre de la escalera, el pórtico de la avenida, urgencias, el ala gris, las torres crema y las de ladrillo.
  [885, 468, 893, 477, { look: 'hgris', landmark: 'hescalera' }],
  [880, 530, 898, 546, { look: 'hgris', landmark: 'hportico', gate: { x: 909.6, z: 523.1 } }],
  [862, 436, 870, 444, { look: 'hcrema', landmark: 'hurgencias', gate: { x: 860.5, z: 420.9 } }],
  [868, 494, 878, 504, { look: 'hgris', landmark: 'hgris' }],
  [815, 414, 838, 446, { look: 'hcrema', landmark: 'htorre' }],
  [840, 440, 880, 482, { look: 'hladrillo', landmark: 'htorre' }],
  [805, 440, 910, 600, { look: 'hladrillo', landmark: 'hala' }],
  // El hospital provincial de la Montaña; el cuerpo bajo del oeste es el de urgencias.
  [-6, -290, 3, -280, { look: 'hmontana', landmark: 'hmontana', gate: { x: -4.9, z: -298.4 } }],
  [-15, -295, 60, -260, { look: 'hmontana', landmark: 'hmontana', name: 'HOSPITAL DE LA MONTAÑA', sign: { x: 56.9, z: -315.6 }, gate: { x: 56.9, z: -315.6 } }],
  // La clínica San Francisco, con urgencias en la calle del sur, y el hospital de la avenida de la Universidad.
  [820, 130, 875, 158, { look: 'hclinica', landmark: 'hclinica', gate: { x: 849.9, z: 162.9 } }],
  [1175, -1360, 1200, -1338, { look: 'hblanca', landmark: 'hblanca', name: 'HOSPITAL', sign: { x: 1195.4, z: -1341.7 }, gate: { x: 1195.4, z: -1341.7 } }],
  // La Universidad Laboral: el quiosco del patio, el comedor con su lucernario, el salón, administración, y las casas de la residencia.
  [1793, -1340, 1807, -1325, { look: 'encalado', hip: 'metal' }],
  [1828, -1354, 1842, -1341, { look: 'encalado', hip: 'clay', tops: [{ kind: 'skylight', x: 1829.8, z: -1350.6, r: 5.2 }] }],
  [1781, -1370, 1795, -1358, { look: 'encalado', hip: 'clay' }],
  [1764, -1322, 1778, -1307, { look: 'encalado', hip: 'clay' }],
  [1774, -1500, 1925, -1340, { look: 'encalado' }],
  // Palacio de Congresos: el brazo de la glorieta lleva las piezas propias; los demás cuerpos, solo el aplacado.
  [-145, 992, -125, 1012, { look: 'congresos', landmark: 'congresos' }],
  [-200, 950, -118, 1030, { look: 'auditorio' }],
  // El Perú: la nave de la esquina, el torreón y el cuerpo bajo.
  [-545, 225, -520, 243, { look: 'peru', landmark: 'peru' }],
  [-590, 268, -574, 284, { look: 'torreon', gate: { x: -582.7, z: 283 } }],
  [-572, 262, -545, 292, { look: 'peru' }],
  // La Montaña: el cuerpo de la portada, el resto del santuario con la casa de ejercicios, y el bar.
  [2268, 802, 2283, 816, { look: 'santuario', hip: 'clay' }],
  // Las azoteas rojas que hay entre la portada y la iglesia.
  [2286, 813, 2293, 819, { look: 'encalado' }],
  [2302, 798, 2325, 822, { look: 'encalado', hip: 'clay' }],
  [2268, 802, 2342, 896, { look: 'encalado', hip: 'clay' }],
  [2560, -1060, 2650, -960, { look: 'enfermeria', name: 'FACULTAD DE ENFERMERÍA', sign: { x: 2645, z: -1024 }, wide: 14, gate: { x: 2623, z: -1006 } }],
  [2628, -1262, 2690, -1222, { look: 'hospital', name: 'HOSPITAL CLÍNICO VETERINARIO', sign: { x: 2640, z: -1217 }, wide: 16, gate: { x: 2655, z: -1214 } }],
  [2612, -1245, 2765, -1084, { look: 'veterinaria', name: 'FACULTAD DE VETERINARIA', sign: { x: 2733, z: -1143 }, wide: 15, gate: { x: 2726, z: -1141 } }],
  [2735, -1035, 2835, -935, { look: 'tecnologico', name: 'PARQUE CIENTÍFICO Y TECNOLÓGICO', sign: { x: 2760, z: -1000 }, wide: 17, gate: { x: 2757, z: -995 } }],
  [2790, -1130, 2850, -1060, { look: 'institutos', name: 'EDIFICIO DE USOS MÚLTIPLES', sign: { x: 2810, z: -1101 }, wide: 14, gate: { x: 2805, z: -1090 } }],
  [2840, -1180, 2910, -1110, { look: 'institutos', name: 'INSTITUTOS DE INVESTIGACIÓN', sign: { x: 2882, z: -1170 }, wide: 16, gate: { x: 2872, z: -1172 } }],
  [3068, -982, 3092, -958, { look: 'investigacion', gate: { x: 3085, z: -978 } }],
  [3092, -1000, 3112, -975, { look: 'anexo' }],
  [3078, -1100, 3140, -1005, { look: 'teleco', name: 'TELECOMUNICACIONES', sign: { x: 3122, z: -1070 }, wide: 12, gate: { x: 3085, z: -1060 } }],
  [2990, -1110, 3030, -1045, { look: 'politecnica', name: 'ESCUELA POLITÉCNICA', under: 'SCHOOL OF TECHNOLOGY', sign: { x: 3006, z: -1094 }, wide: 13, gate: { x: 3006, z: -1094 } }],
  [2900, -1110, 3078, -975, {
    look: 'politecnica', gate: { x: 2993, z: -1008 },
    tops: [{ kind: 'skylight', x: 2954, z: -1008.5 }, { kind: 'skylight', x: 2992, z: -997 }, { kind: 'skylight', x: 3039.5, z: -985 }],
  }],
  [3285, -1168, 3305, -1135, { look: 'profesorado', name: 'FORMACIÓN DEL PROFESORADO', sign: { x: 3291, z: -1136 }, wide: 13 }],
  [3230, -1275, 3330, -1135, { look: 'profesorado', gate: { x: 3302, z: -1160 }, tops: [{ kind: 'dome', x: 3252.7, z: -1223.2, r: 2.3 }] }],
  [3438, -1165, 3482, -1080, { look: 'biblioteca', name: 'BIBLIOTECA CENTRAL', sign: { x: 3433, z: -1128 }, wide: 12, gate: { x: 3441, z: -1155 } }],
  [3415, -1095, 3438, -1075, { look: 'biblioteca' }],
  [3350, -1225, 3482, -1135, { look: 'letras', name: 'FACULTAD DE FILOSOFÍA Y LETRAS', sign: { x: 3370, z: -1103 }, wide: 17, gate: { x: 3391, z: -1125 } }],
  [3330, -1000, 3450, -810, { look: 'derecho', name: 'FACULTAD DE DERECHO', sign: { x: 3391, z: -958 }, wide: 13, gate: { x: 3391, z: -958 } }],
  [2895, -1510, 3010, -1325, { look: 'deporte', name: 'CIENCIAS DEL DEPORTE', sign: { x: 2942, z: -1404 }, wide: 13, gate: { x: 2940, z: -1406 } }],
  [2970, -1275, 3035, -1185, { look: 'deporte', name: 'PABELLÓN UNIVERSITARIO', sign: { x: 2985, z: -1190 }, wide: 16, gate: { x: 2967, z: -1230 } }],
];

interface PublicRow { look: string; name?: string; under?: string; sign?: number[]; wide?: number; bodies: number[] }

/** Edificios públicos de la ciudad, de `tools/publicos.mjs`, por el centro de cada uno de sus cuerpos. */
const PUBLICOS = new Map((publicos as PublicRow[]).flatMap((row) => row.bodies.flatMap((x, i) => (i % 2 === 0 ? [[`${Math.round(x)},${Math.round(row.bodies[i + 1]!)}`, row] as const] : []))));

function publicOf(poly: readonly Vec2[], c: Vec2): FacultyDef | undefined {
  // El redondeo de un centro puede caer a un lado u otro.
  const row = [0, -0.1, 0.1].flatMap((dx) => [0, -0.1, 0.1].map((dz) => PUBLICOS.get(`${Math.round(c.x + dx)},${Math.round(c.z + dz)}`))).find((o) => o !== undefined);
  if (!row) return undefined;
  const look = row.look as FacultyDef['look'];
  const [x, z] = row.sign ?? [];
  if (!row.name || x === undefined || z === undefined) return { look };
  const mine = poly.some((a, i) => { const b = poly[(i + 1) % poly.length]!; return Math.hypot((a.x + b.x) / 2 - x, (a.z + b.z) / 2 - z) < 0.3; });
  return mine ? { look, name: row.name, ...(row.under ? { under: row.under } : {}), sign: { x, z }, ...(row.wide ? { wide: row.wide } : {}), gate: { x, z } } : { look };
}

/** La facultad de un cuerpo de edificio; el rótulo, la entrada y los remates solo van en el cuerpo más cercano. */
export function facultyOf(poly: readonly Vec2[]): FacultyDef | undefined {
  const c = { x: poly.reduce((n, p) => n + p.x, 0) / poly.length, z: poly.reduce((n, p) => n + p.z, 0) / poly.length };
  const row = FACULTADES.find(([x0, z0, x1, z1]) => c.x > x0 && c.x < x1 && c.z > z0 && c.z < z1);
  if (!row) return publicOf(poly, c);
  const { look, name, under, sign, wide, gate, tops, hip, landmark } = row[4];
  const near = (p: Vec2): boolean => poly.some((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) < 7;
  });
  return { look, ...(name && sign && near(sign) ? { name, sign, ...(under ? { under } : {}), ...(wide ? { wide } : {}) } : {}), ...(gate && near(gate) ? { gate } : {}), ...(tops ? { tops } : {}), ...(hip ? { hip } : {}), ...(landmark ? { landmark } : {}) };
}

/** Puertas principales: delante no se deja ningún árbol. */
const DOORS: readonly Vec2[] = [...FACULTADES.flatMap(([, , , , { gate }]) => (gate ? [gate] : [])), ...(publicos as PublicRow[]).flatMap(({ sign }) => (sign ? [{ x: sign[0]!, z: sign[1]! }] : []))];
export const beforeDoor = (p: Vec2): boolean => DOORS.some((d) => Math.abs(d.x - p.x) < 5.5 && Math.hypot(d.x - p.x, d.z - p.z) < 5.5);

/** Tótems verdes de los aparcamientos, con el número y el nombre de cada edificio. */
export const TOTEMS: readonly TotemDef[] = [
  { x: 2997, z: -1097, angle: -1.89, number: '1', name: 'Escuela Politécnica' },
  { x: 3304, z: -1132, angle: 1.27, number: '4', name: 'Facultad de Formación del Profesorado' },
  { x: 3361, z: -1105, angle: -0.98, number: '5', name: 'Facultad de Filosofía y Letras' },
  { x: 3381, z: -958, angle: -1.57, number: '7', name: 'Facultad de Derecho' },
  { x: 2711, z: -1149, angle: -2.06, number: '8', name: 'Facultad de Veterinaria' },
  { x: 2635, z: -999, angle: 1.04, number: '9', name: 'Facultad de Enfermería' },
  { x: 2919, z: -1405, angle: -1.52, number: '10', name: 'Ciencias del Deporte' },
];
