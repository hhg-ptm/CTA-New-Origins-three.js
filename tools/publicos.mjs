/**
 * Edificios públicos de la ciudad: qué aspecto tiene cada uno y qué pone en su fachada. El sitio y el nombre salen de
 * OpenStreetMap (ODbL); el aspecto, de fotografías libres donde las hay y, si no, del de otros de su clase.
 * Se pasa después de `build_ciudad.mjs`: node tools/publicos.mjs
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ZONES = join(HERE, '../src/world/zones');
const builder = readFileSync(join(HERE, 'build_ciudad.mjs'), 'utf8');
const origin = builder.match(/const ORIGIN = (\{[^}]+\})/)[1];
const code = builder.slice(builder.indexOf('function utm('), builder.indexOf('const ZERO'));
const ground = new Function(`const ORIGIN = ${origin}; ${code}; const zero = utm(ORIGIN.lat, ORIGIN.lon); return (lat, lon) => { const p = utm(lat, lon); return { x: p.e - zero.e, z: zero.n - p.n }; };`)();

/** Nombre en el mapa, aspecto y rótulo. Sin rótulo, solo cambia la fachada. Las marcas privadas no se nombran, y los cuerpos de policía son inventados. */
const LIST = [
  [/^Palacio de Congresos Ciudad/, 'congresos', 'AUDITORIO DE CÁCERES', 'PALACIO DE CONGRESOS'],
  [/^Correos y Telégrafos/, 'multiples', 'EDIFICIO DE SERVICIOS MÚLTIPLES'], [/^Edificio de Servicios Múltiples/, 'multiples'],
  [/^Delegación Provincial de Hacienda/, 'hacienda', 'DELEGACIÓN DE HACIENDA'],
  [/^Gerencia Territorial del Catastro/, 'hacienda', 'CATASTRO', 'GERENCIA TERRITORIAL'],
  [/^Gerencia Territoral de Justicia/, 'oficial', 'GERENCIA TERRITORIAL DE JUSTICIA'],
  [/^Palacio de Justicia/, 'justicia', 'PALACIO DE JUSTICIA'],
  [/^Gran Teatro/, 'teatro', 'GRAN TEATRO'],
  [/^SEPEI/, 'bomberos', 'BOMBEROS'], [/^COR- Central/, 'bomberos'],
  [/^Comisaría Provincial/, 'policia', 'COMISARÍA PROVINCIAL', 'POLICÍA CENTRAL'],
  [/^Comandancia de la Guardia Civil/, 'policia', 'GUARDIA CAMPERA', 'COMANDANCIA DE CÁCERES'],
  [/^Jefatura de policía local/, 'policia', 'RONDA LOCAL'],
  [/^Consejería de Medio Ambiente/, 'oficial', 'JUNTA DE EXTREMADURA'],
  [/^Servicio Extremeño de Empleo/, 'oficial', 'SERVICIO EXTREMEÑO DE EMPLEO'],
  [/^Biblioteca Pública de Cáceres/, 'oficial', 'BIBLIOTECA PÚBLICA'],
  [/^Hospital San Pedro/, 'salud', 'HOSPITAL SAN PEDRO DE ALCÁNTARA'],
  [/^Hospital Nuestra Señora de la Montaña/, 'salud', 'HOSPITAL NTRA. SRA. DE LA MONTAÑA'],
  [/^Hospital Quir/, 'salud'], [/^Clínica Quirúrgica Cacereña/, 'salud', 'CLÍNICA SAN FRANCISCO'],
  [/^Centro de Salud (?!Plaza de Argel)(.+)$/, 'salud', 'CENTRO DE SALUD', '$1'],
  [/^Colegio de Educación Infantil y Primaria (.+)$/, 'colegio', 'C.E.I.P. $1'],
  [/^Instituto de Educación Secundaria Norba/, 'norba', 'I.E.S. NORBA CAESARINA'],
  [/^Instituto de Educaci[oó]n Secundaria Universidad Laboral/, 'ladrillo', 'I.E.S. UNIVERSIDAD LABORAL'],
  [/^Instituto de Educaci[oó]n Secundaria (.+)$/, 'ladrillo', 'I.E.S. $1'],
  [/^Escuela Oficial de Idiomas/, 'ladrillo', 'ESCUELA OFICIAL DE IDIOMAS'],
  [/^Colegio Concertado Giner/, 'ladrillo', 'COLEGIO GINER DE LOS RÍOS'], [/^Colegio Concertado María/, 'ladrillo', 'COLEGIO MARÍA AUXILIADORA'],
  [/^Centro Educativo Concertado Licenciados/, 'ladrillo', 'COLEGIO LICENCIADOS REUNIDOS'], [/^Colegio Diocesano José/, 'ladrillo', 'COLEGIO DIOCESANO', 'JOSÉ LUIS COTALLO'],
  [/^Colegio Las Josefinas/, 'ladrillo', 'COLEGIO SAN JOSÉ'], [/^Colegio (Nazaret|Paideuterion|San Antonio de Padua)$/, 'colegio', 'COLEGIO $1'],
  [/^Colegio Santa Cecilia/, 'ladrillo', 'COLEGIO SANTA CECILIA'], [/^Colegio Mayor Universitario/, 'residencia', 'COLEGIO MAYOR', 'ANTONIO FRANCO'],
  [/^Centro Infantil 'La Mejostilla'/, 'colegio', 'CENTRO INFANTIL LA MEJOSTILLA'], [/^C E I Santa Bárbara/, 'colegio', 'C.E.I. SANTA BÁRBARA'],
  [/^Centro Acogida de Menores/, 'residencia'], [/^Casa de la Mujer/, 'oficial', 'CASA DE LA MUJER'],
  [/^Casa Municipal de Cultura "La Cañada"/, 'colegio', 'CASA DE CULTURA', 'LA CAÑADA'], [/^Casa de Cultura Mejostilla/, 'colegio', 'CASA DE CULTURA', 'MEJOSTILLA-GREDOS'],
  [/^Centro Cívico "Raimundo Medina"/, 'colegio', 'CENTRO CÍVICO', 'RAIMUNDO MEDINA'], [/^Centro Cívico Mejostilla/, 'colegio', 'CENTRO CÍVICO', 'MEJOSTILLA'],
  [/^Centro de Creación Joven/, 'pabellon', 'CENTRO DE CREACIÓN JOVEN'], [/^Nuevo Centro del Conocimiento/, 'colegio', 'CENTRO DEL CONOCIMIENTO'],
  [/^Centro de Interpretacion de la Minería/, 'ladrillo', 'EMBARCADERO DE ALDEA MORET', 'CENTRO DE LA MINERÍA'],
  [/^Residencia Asistida/, 'residencia', 'RESIDENCIA ASISTIDA'], [/^Residencia Ciudad Jardín/, 'residencia', 'RESIDENCIA DE MAYORES'],
  [/^Residencia de Mayores/, 'residencia', 'RESIDENCIA CERVANTES'], [/^Residencia de ancianos/, 'residencia', 'RESIDENCIA SANTA TERESA'], [/^Residencia de mayores Ciudad/, 'residencia', 'RESIDENCIA DE MAYORES'],
  [/^Geryvida/, 'residencia', 'RESIDENCIA DE MAYORES'],
  [/^Pabellón Multiusos/, 'pabellon', 'PABELLÓN MULTIUSOS', 'CIUDAD DE CÁCERES'], [/^Pabellon polideportivo/, 'pabellon', 'CIUDAD DEPORTIVA'], [/^Pabellón San Jorge/, 'pabellon', 'PABELLÓN SAN JORGE'],
  [/^Pabellón polideportivo/, 'pabellon', 'PABELLÓN MUNICIPAL'], [/^Piscina climatizada/, 'pabellon', 'PISCINA CLIMATIZADA'], [/^Polideportivo Juan Serrano/, 'pabellon', 'PABELLÓN SERRANO MACAYO'],
  [/^Complejo Deportivo Maestro Kim/, 'pabellon', 'PABELLÓN MAESTRO KIM'], [/^Rocodromo/, 'pabellon', 'ROCÓDROMO'],
  [/^Estación de Autobuses/, 'oficial', 'ESTACIÓN DE AUTOBUSES'], [/^Estación de Cáceres/, 'oficial', 'CÁCERES', 'ESTACIÓN DE TREN'],
  [/^Tanatorio/, 'oficial', 'TANATORIO'],
];

const data = JSON.parse(readFileSync(join(ZONES, 'caceres.json'), 'utf8'));
const unpack = (list) => { const out = []; let [x, z] = [0, 0]; for (let i = 0; i < list.length; i += 2) { x += list[i]; z += list[i + 1]; out.push({ x: x / 100, z: z / 100 }); } return out; };
const inside = (p, q) => { let c = false; for (let i = 0, m = q.length - 1; i < q.length; m = i, i += 1) if (q[i].z > p.z !== q[m].z > p.z && p.x < ((q[m].x - q[i].x) * (p.z - q[i].z)) / (q[m].z - q[i].z) + q[i].x) c = !c; return c; };
const area = (q) => Math.abs(q.reduce((s, p, i) => { const r = q[(i + 1) % q.length]; return s + p.x * r.z - r.x * p.z; }, 0) / 2);
const mean = (q) => ({ x: q.reduce((s, p) => s + p.x, 0) / q.length, z: q.reduce((s, p) => s + p.z, 0) / q.length });
const blocks = data.blocks.map((b) => { const poly = unpack(b.poly); return { ...b, poly, at: mean(poly), area: area(poly) }; });

const roads = [];
const nodes = new Map();
const named = new Map();
const seen = new Set();
for (const file of readdirSync(join(HERE, 'cache')).filter((f) => /-osm\.json$/.test(f))) for (const e of JSON.parse(readFileSync(join(HERE, 'cache', file), 'utf8')).elements) {
  if (e.type === 'node') nodes.set(e.id, e);
  if (seen.has(e.type + e.id)) continue;
  seen.add(e.type + e.id);
  if (e.type === 'way' && /^(primary|secondary|tertiary|residential|unclassified|living_street|service|pedestrian)$/.test(e.tags?.highway ?? '')) roads.push(e);
  if (e.tags?.name && e.type !== 'relation' && !e.tags.highway) named.set(e.type + e.id, e);
}
const lineOf = (e) => e.nodes.map((n) => nodes.get(n)).filter(Boolean).map((n) => ground(n.lat, n.lon));
const streets = roads.flatMap((e) => { const l = lineOf(e); const cost = /service|pedestrian/.test(e.tags.highway) ? 12 : 0; return l.slice(1).map((b, i) => [l[i], b, cost]); });
const toStreet = (p) => {
  let best = Infinity;
  for (const [a, b, cost] of streets) {
    if (Math.abs(a.x - p.x) > 220 || Math.abs(a.z - p.z) > 220) continue;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) + cost);
  }
  return best;
};

const taken = new Set();
const out = [];
const blank = [];
for (const [test, look, text, second] of LIST) for (const e of named.values()) {
  const m = e.tags.name.match(test);
  if (!m) continue;
  const line = e.type === 'way' ? lineOf(e) : null;
  if (line && line.length < 4) continue;
  const p = line ? mean(line) : ground(e.lat, e.lon);
  // Los del casco viejo ya tienen su fachada, salvo el teatro.
  const bodies = blocks.filter((b) => !taken.has(b.id) && (!b.style || look === 'teatro') && b.area > 30 && (line ? inside(b.at, line) || inside(p, b.poly) : inside(p, b.poly)));
  if (bodies.length === 0) { blank.push(e.tags.name); continue; }
  const fill = (t) => t.replace(/\$1/g, (m[1] ?? '').replace(/"/g, '')).toUpperCase().replace('DONOSO CORTES', 'DONOSO CORTÉS');
  let sign = null;
  if (text) for (const b of bodies) b.poly.forEach((a, i) => {
    const q = b.poly[(i + 1) % b.poly.length];
    const len = Math.hypot(q.x - a.x, q.z - a.z);
    if (b.seen[i] !== 0 || len < 7) return;
    const mid = { x: (a.x + q.x) / 2, z: (a.z + q.z) / 2 };
    // Manda la calle; a igualdad, el lado largo del cuerpo alto.
    const score = toStreet(mid) - Math.min(len, 40) * 0.5 - b.floors * 2 - Math.min(b.area, 1200) / 150;
    if (!sign || score < sign.score) sign = { ...mid, len, score };
  });
  for (const b of bodies) taken.add(b.id);
  const wide = sign && Math.round(Math.min(sign.len - 1, second ? 9 : Math.max(8, Math.min(16, fill(text).length * 0.52))) * 10) / 10;
  out.push({
    look, ...(sign ? { name: fill(text), ...(second ? { under: fill(second) } : {}), sign: [Math.round(sign.x * 100) / 100, Math.round(sign.z * 100) / 100], wide } : {}),
    bodies: bodies.flatMap((b) => [Math.round(b.at.x * 10) / 10, Math.round(b.at.z * 10) / 10]),
  });
}
writeFileSync(join(ZONES, 'caceres-publicos.json'), `[\n${out.map((o) => JSON.stringify(o)).join(',\n')}\n]\n`);
console.log('edificios públicos:', out.length, 'con', taken.size, 'cuerpos; sin bloque:', blank.join(', '));
