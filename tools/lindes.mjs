/**
 * Cerramientos de las parcelas: la tapia con verja que da a la calle, con su cancela y su portón, y la que separa un
 * patio de otro. Salen de las lindes del Catastro (`tools/cache/lindes.gml`, descarga oficial por municipio:
 * catastro.hacienda.gob.es/INSPIRE/CadastralParcels, fichero de Cáceres), quitando lo que ya cierra un edificio.
 *
 * Cada tramo sale como `[clase, x, z, dx, dz]`, en centímetros.
 */
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

/** En el orden de `FENCES` de `src/world/fences.ts`. */
export const [RAILED, PARTY, WICKET, GARAGE, MESH] = [0, 1, 2, 3, 4];
/** Alambrada de campo, de `cercas.mjs`. */
const WIRE = 14;
/** Lo que cierra cada finca por la calle y por la linde con otra, y el ancho de su entrada. */
const LINES = {
  home: [RAILED, PARTY, 1.1], school: [RAILED, PARTY, 4], block: [RAILED, PARTY, 3], walled: [PARTY, PARTY, 3],
  works: [MESH, MESH, 7], yard: [MESH, MESH, 5], rural: [WIRE, WIRE, 4],
};
/** Hasta cuánto se mete la tapia hacia dentro cuando la calle del mapa pisa la linde. */
const SHIFTS = [0, 0.5, 1, 1.5, 2];

/** Contorno de cada parcela que interesa, en coordenadas del juego. */
export async function boundaries(file, flat, wanted) {
  const found = new Map();
  let id = null;
  let outer = false;
  for await (const line of createInterface({ input: createReadStream(file, 'latin1') })) {
    const head = line.match(/<cp:CadastralParcel gml:id="ES\.SDGC\.CP\.([^"]+)"/);
    if (head) { id = head[1]; continue; }
    if (line.includes('<gml:exterior>')) outer = true;
    if (!outer || !id || !line.includes('posList')) continue;
    outer = false;
    const v = line.replace(/^[^>]*>/, '').replace(/<.*$/, '').trim().split(/\s+/).map(Number);
    const ring = [];
    for (let i = 0; i + 3 < v.length; i += 2) ring.push(flat(v[i], v[i + 1]));
    if (wanted(ring[0])) (found.get(id) ?? found.set(id, []).get(id)).push(ring);
  }
  return found;
}

/**
 * `kindOf(id, ring)` dice qué se cierra: una clase de `LINES` o nada. `built`, `street` y `barred` preguntan por un punto:
 * si hay edificio, si es calzada y si ahí no se puede poner tapia.
 */
export function fenceOff(parcels, { kindOf, gridOf, inside, dist, built, street, barred, along }) {
  const out = [];
  const list = [...parcels].flatMap(([id, rings]) => rings.map((ring) => ({ id, ring, kind: kindOf(id, ring) })));
  const near = gridOf(list, (p) => p.ring, 1);
  const owner = (q, me) => near(q).find((p) => p !== me && inside(q, p.ring));
  const count = {};
  /** `turn` da la vuelta al tramo para que el patio quede siempre a la izquierda. */
  const push = (kind, p, q, turn = 1) => {
    const [a, b] = turn > 0 ? [p, q] : [q, p];
    if (dist(a, b) < 0.35) return;
    out.push([kind, ...[a.x, a.z, b.x - a.x, b.z - a.z].map((n) => Math.round(n * 100))]);
    count[kind] = (count[kind] ?? 0) + 1;
  };
  for (const me of list) {
    if (!me.kind) continue;
    const [front, side, gate] = LINES[me.kind];
    const { ring } = me;
    const area = ring.reduce((n, p, i) => { const q = ring[(i + 1) % ring.length]; return n + p.x * q.z - q.x * p.z; }, 0) / 2;
    const turn = area > 0 ? 1 : -1;
    const fronts = [];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const len = dist(a, b);
      if (len < 0.4) return;
      const [ux, uz] = [(b.x - a.x) / len, (b.z - a.z) / len];
      const n = Math.max(1, Math.round(len / 0.5));
      const at = (t) => ({ x: a.x + ux * len * t, z: a.z + uz * len * t });
      const inward = (p, s) => ({ x: p.x - uz * turn * s, z: p.z + ux * turn * s });
      const shifts = [];
      const classes = Array.from({ length: n }, (_, k) => {
        const p = at((k + 0.5) / n);
        shifts[k] = SHIFTS.find((s) => !street(inward(p, s))) ?? 0;
        const out = { x: p.x + uz * turn * 0.6, z: p.z - ux * turn * 0.6 };
        const deep = { x: p.x - uz * turn * 0.5, z: p.z + ux * turn * 0.5 };
        if (built(p) || built(out) || built(deep) || barred(inward(p, shifts[k]))) return -1;
        if (shifts[k] && (built(inward(p, shifts[k])) || built(inward(p, shifts[k] + 0.5)))) return -1;
        const other = owner(out, me);
        // La medianera se levanta una sola vez.
        if (other) return other.kind && other.id < me.id ? -1 : 1;
        return 0;
      });
      for (let k = 0; k < n;) {
        let e = k + 1;
        while (e < n && classes[e] === classes[k] && shifts[e] === shifts[k]) e += 1;
        const [p, q] = [inward(at(k / n), shifts[k]), inward(at(e / n), shifts[k])];
        // El quiebro entre un tramo metido hacia dentro y el que sigue.
        if (k && classes[k] >= 0 && classes[k - 1] >= 0 && shifts[k] !== shifts[k - 1]) push(classes[k] ? side : front, inward(at(k / n), shifts[k - 1]), p, turn);
        if (classes[k] === 1) push(side, p, q);
        else if (classes[k] === 0) fronts.push({ p, q, len: dist(p, q), ux, uz });
        k = e;
      }
    });
    // La entrada, en el lado que da a la calle más próxima; a igual distancia, en el más largo.
    const door = fronts.filter((f) => f.len > gate + 0.4).map((f) => ({ f, d: along({ x: (f.p.x + f.q.x) / 2, z: (f.p.z + f.q.z) / 2 }) - f.len * 0.3 })).sort((m, n) => m.d - n.d)[0]?.f;
    // Un bloque o una hilera de casas tiene entrada por cada lado largo que da a la calle.
    const more = me.kind === 'block' ? fronts.filter((f) => f.len > 18 && along({ x: (f.p.x + f.q.x) / 2, z: (f.p.z + f.q.z) / 2 }) < 14) : [];
    for (const f of fronts) {
      const on = (s) => ({ x: f.p.x + f.ux * s, z: f.p.z + f.uz * s });
      const line = front;
      if (f !== door && !more.includes(f)) { push(line, f.p, f.q, turn); continue; }
      if (me.kind !== 'home') {
        // El portón de una nave o de un colegio está abierto de día.
        const from = (f.len - gate) / 2;
        push(line, f.p, on(from), turn);
        push(line, on(from + gate), f.q, turn);
        continue;
      }
      const drive = f.len > 5.6 ? 2.8 : 0;
      const flip = Math.abs(Math.round(f.p.x + f.p.z)) % 2 === 0;
      const edge = drive ? 0.5 : (f.len - gate) / 2;
      const parts = [[line, edge], [WICKET, gate], ...(drive ? [[line, 0.3], [GARAGE, drive]] : [])];
      const rest = f.len - parts.reduce((n, [, l]) => n + l, 0);
      parts.push([line, rest]);
      if (flip) parts.reverse();
      let s = 0;
      for (const [kind, l] of parts) { push(kind, on(s), on(s + l), turn); s += l; }
    }
  }
  console.log('cerramientos: verja', count[RAILED], 'medianera', count[PARTY], 'cancelas', count[WICKET], 'portones', count[GARAGE], 'malla', count[MESH], 'alambrada', count[WIRE]);
  return out;
}
