import { laneEnds, linksNear, type RoadNet } from '../core/roads';
import { pointInPolygon, type Vec2 } from '../core/geom';
import { LEAN_M } from '../core/gesture';
import type { PathGrid } from '../core/path';
import { mulberry32 } from '../core/rng';
import { FACE, localToWorld } from '../world/building';
import { waitingSpots } from '../world/busStops';
import { blockColumns } from '../world/structures';
import { DOOR_WIDTH, doorOf, isShop, planOf } from '../world/shops';
import { edgeFrame, flatBays } from '../world/flats';
import { doorAlong } from '../world/locals';
import { portalsOf } from '../world/portals';
import { isRoad, type LocalDef, type SurfaceKind, type ZoneDef } from '../world/zone';

export type SpotKind = 'bench' | 'view' | 'lean' | 'sweep' | 'counter' | 'home' | 'work' | 'stop' | 'shop' | 'window';

/** Sitio en el que la gente hace algo. */
export interface Spot extends Vec2 {
  id: string;
  kind: SpotKind;
  /** Rumbo al que se mira estando ahí. */
  face: number;
  /** Punto libre por el que se llega, si el sitio en sí no se puede pisar. */
  front?: Vec2;
  /** Parada de autobús a la que pertenece, y si se espera sentado. */
  stop?: number;
  sit?: boolean;
  /** Puerta de una casa que no se ve por dentro: se abre con llave y se desaparece tras ella. */
  portal?: true;
  /** Local al que se entra o cuyo escaparate se mira. */
  local?: LocalDef;
}

export interface Landmark extends Vec2 {
  name: string;
}

export interface Places {
  spots: readonly Spot[];
  /** Puntos de acera y plaza por los que se pasea. */
  strolls: readonly Vec2[];
  landmarks: readonly Landmark[];
  /** Punto alrededor del que se ha buscado. */
  center?: Vec2;
  /** Barrio a pie de un punto: dentro de uno mismo no hace falta pisar la calzada. */
  ward?(p: Vec2): number;
  /** ¿Es calzada? Se cruza, pero nadie se para en ella. */
  road?(x: number, z: number): boolean;
}

export interface PlaceWorld {
  collide(x: number, z: number, radius: number, floor: number): boolean;
  surfaceAt(x: number, z: number): SurfaceKind;
  contains(x: number, z: number): boolean;
  /** ¿Es del jugador esa casa? Ningún vecino entra en ella. */
  mine?(house: number): boolean;
}

type PlaceZone = Pick<ZoneDef, 'estates' | 'benches' | 'views' | 'buildings' | 'blocks' | 'bounds' | 'buses'>;

/** Radio que se estudia alrededor del jugador. */
export const SURVEY_M = 60;
const STROLL_STEP = 2.5;

/**
 * Busca sitios alrededor de un punto a partir del mapa: nadie los coloca a mano,
 * salvo bancos y vistas. Va cediendo el paso para repartirse entre fotogramas.
 * Con `brisk` basta con lo que se ve al pasar de largo: portales, tiendas y las
 * aceras de esas calles, sin estudiar por dónde se anda ni en qué pared apoyarse.
 */
export function* surveyPlaces(zone: PlaceZone, world: PlaceWorld, grid: PathGrid, center: Vec2, brisk?: RoadNet): Generator<void, Places, void> {
  const near = (p: Vec2, extra = 0): boolean => Math.hypot(p.x - center.x, p.z - center.z) < SURVEY_M + extra;
  const estates = (zone.estates ?? []).filter((e) => near(e.door, 60));
  const enclosed = (p: Vec2): boolean => estates.some((e) => pointInPolygon(p.x, p.z, e.poly));
  // Desde dentro de una finca solo se llegaría a la propia finca: la calle se mira desde su puerta.
  const from = estates.find((e) => pointInPolygon(center.x, center.z, e.poly))?.door ?? center;
  const reach = brisk ? () => true : yield* grid.reach(from, SURVEY_M);
  const spots: Spot[] = [];
  const landmarks: Landmark[] = [];
  const add = (spot: Spot): void => {
    if (near(spot) && !enclosed(spot) && reach(spot.front ?? spot)) spots.push(spot);
  };

  zone.benches.forEach((b, i) => {
    // Son miles: el que no está cerca, ni se mira por dónde se sienta uno.
    if (!near(b, 1)) return;
    const sin = Math.sin(b.angle);
    const cos = Math.cos(b.angle);
    const at = (x: number, z: number): Vec2 => ({ x: b.x + x * cos + z * sin, z: b.z - x * sin + z * cos });
    for (const side of [-0.45, 0.45]) {
      add({ id: `bench-${i}${side < 0 ? 'a' : 'b'}`, kind: 'bench', face: b.angle, ...at(side, -0.02), front: at(side, 0.62) });
    }
  });
  zone.views.forEach((v, i) => add({ id: `view-${i}`, kind: 'view', x: v.x, z: v.z, face: v.angle }));

  zone.buses?.stops.forEach((stop, i) => waitingSpots(stop).forEach(({ seat, ...at }, n) => {
    if (seat || !isRoad(world.surfaceAt(at.x, at.z))) add({ id: `stop-${i}-${n}`, kind: 'stop', stop: i, sit: seat, ...at });
  }));

  /** Se apoya en la fachada, en un tramo macizo, si delante hay acera. `face`: de `at` a la cara del muro. */
  const lean = (id: string, at: Vec2, nx: number, nz: number, face = 0): void => {
    if (brisk) return;
    const off = face + LEAN_M;
    const front = { x: at.x + nx * (off + 0.45), z: at.z + nz * (off + 0.45) };
    const kind = world.surfaceAt(front.x, front.z);
    if (kind === 'soil' || kind === 'field' || isRoad(kind) || world.collide(front.x, front.z, 0.3, 0)) return;
    add({ id: `lean-${id}`, kind: 'lean', x: at.x + nx * off, z: at.z + nz * off, face: Math.atan2(nx, nz), front });
  };
  for (const b of zone.buildings) {
    if (!near({ x: b.x0, z: b.z0 }, 20)) continue;
    const out = b.doorSide === 'zmax' ? 1 : -1;
    const frontZ = b.doorSide === 'zmax' ? b.z0 + b.d : b.z0;
    const door = b.x0 + doorOf(b) + DOOR_WIDTH / 2;
    const inside = localToWorld(b, door, frontZ - out * 1.7);
    const step = localToWorld(b, door, frontZ + out * 0.8);
    const facing = Math.atan2(step.x - inside.x, step.z - inside.z);
    if (isShop(b.kind)) {
      const plan = planOf(b);
      const at = localToWorld(b, b.x0 + plan.client.x, b.z0 + plan.client.z);
      const clerk = localToWorld(b, b.x0 + plan.clerk.x, b.z0 + plan.clerk.z);
      add({ id: `counter-${b.id}`, kind: 'counter', ...at, face: Math.atan2(clerk.x - at.x, clerk.z - at.z) });
    } else if (!world.mine?.(b.id)) {
      add({ id: `home-${b.id}`, kind: 'home', ...inside, face: facing });
    }
    add({ id: `sweep-${b.id}`, kind: 'sweep', ...step, face: facing + 0.7 });
    if (b.name) landmarks.push({ name: spoken(b.name), ...step });
    // Entre los huecos que pone `Building` en cada cara.
    const faces = [[b.x0 + (2.2 + b.w * 0.66) / 2, frontZ, 0, out], [b.x0 + b.w * 0.2 + 2.4, frontZ - out * b.d, 0, -out],
      [b.x0, b.z0 + b.d * 0.45 + 2.1, -1, 0], [b.x0 + b.w, b.z0 + b.d * 0.45 + 2.1, 1, 0]] as const;
    faces.forEach(([x, z, nx, nz], side) => {
      // Delante de un escaparate no se apoya nadie.
      if (side === 0 && isShop(b.kind)) return;
      const at = localToWorld(b, x, z);
      const ahead = localToWorld(b, x + nx, z + nz);
      lean(`${b.id}-${side}`, at, ahead.x - at.x, ahead.z - at.z, FACE);
    });
    yield;
  }
  for (const { id, poly, flats } of zone.blocks) {
    if (!near(poly[0]!, 30)) continue;
    (flats?.locals ?? []).forEach((local, n) => {
      const { origin, along, out } = edgeFrame(flats!.notch?.arcade ? flats!.notch.poly : poly, local.edge);
      const at = (s: number, d: number): Vec2 => ({ x: origin.x + along.x * s + out.x * d, z: origin.z + along.z * s + out.z * d });
      const face = Math.atan2(-out.x, -out.z);
      const door = doorAlong(local);
      add({ id: `shop-${id}-${n}`, kind: 'shop', face, local, ...at(door, 0.62) });
      // El escaparate, al lado contrario de la puerta.
      add({ id: `window-${id}-${n}`, kind: 'window', face, local, ...at(door < (local.a + local.b) / 2 ? local.b - 1.5 : local.a + 1.5, 0.95) });
    });
    for (const at of portalsOf(id)) add({ ...at, kind: 'home', portal: true });
    const mid = { x: poly.reduce((n, p) => n + p.x, 0) / poly.length, z: poly.reduce((n, p) => n + p.z, 0) / poly.length };
    poly.forEach((a, edge) => {
      if (flats && (flats.seen[edge] !== 0 || flats.notch?.edge === edge)) return;
      const b = poly[(edge + 1) % poly.length]!;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      let nx = (b.z - a.z) / length;
      let nz = -(b.x - a.x) / length;
      // Con patios y entrantes el centro no vale: el contorno de los bloques viene siempre en el mismo sentido.
      if (!flats && (mid.x - a.x) * nx + (mid.z - a.z) * nz > 0) [nx, nz] = [-nx, -nz];
      const columns = flats ? flatBays(length) : blockColumns(length);
      for (let c = 1; c < columns; c += 1) {
        const k = c / columns;
        lean(`${id}-${edge}-${c}`, { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }, nx, nz);
      }
    });
    yield;
  }

  const strolls: Vec2[] = [];
  const pavement = (p: Vec2): boolean => {
    const kind = world.surfaceAt(p.x, p.z);
    return (kind === 'slabs' || kind === 'paving' || kind === 'mosaic' || kind === 'cobble') && !enclosed(p) && !world.contains(p.x, p.z) && !world.collide(p.x, p.z, 0.3, 0);
  };
  const road = (x: number, z: number): boolean => isRoad(world.surfaceAt(x, z)) && !world.contains(x, z);
  if (brisk) {
    for (const link of linksNear(brisk, center, SURVEY_M)) {
      const [a, b] = laneEnds(brisk, link);
      const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
      for (let s = 1.5; s < length; s += 5) for (const side of [-1, 1]) {
        const p = [2.6, 4, 5.4, 6.8, 8.2].map((off) => ({ x: a.x + ux * s - uz * off * side, z: a.z + uz * s + ux * off * side })).find(pavement);
        if (p && near(p) && !strolls.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.8)) strolls.push(p);
      }
      yield;
    }
    return { spots, strolls, landmarks, center: { ...center }, road };
  }
  const rnd = mulberry32(11);
  const { bounds } = zone;
  const x0 = Math.max(bounds.x0, center.x - SURVEY_M);
  const x1 = Math.min(bounds.x1, center.x + SURVEY_M);
  const z1 = Math.min(bounds.z1, center.z + SURVEY_M);
  for (let z = Math.max(bounds.z0, center.z - SURVEY_M); z < z1; z += STROLL_STEP) {
    for (let x = x0; x < x1; x += STROLL_STEP) {
      const p = { x: x + rnd() * 1.4, z: z + rnd() * 1.4 };
      if (pavement(p) && reach(p)) strolls.push(p);
    }
    yield;
  }
  if (!grid.toll) return { spots, strolls, landmarks, center: { ...center }, road };
  const ward = yield* grid.wards(from, SURVEY_M);
  // A las isletas entre carriles no se va a pasear.
  const size = new Map<number, number>();
  const wards = strolls.map((p) => ward(p));
  for (const w of wards) size.set(w, (size.get(w) ?? 0) + 1);
  return { spots, strolls: strolls.filter((_, i) => wards[i] !== 0 && size.get(wards[i]!)! > 25), landmarks, center: { ...center }, ward, road };
}

/** Lo mismo, de una vez (al cargar y en las pruebas). */
export function findPlaces(zone: PlaceZone, world: PlaceWorld, grid: PathGrid, center: Vec2): Places {
  const work = surveyPlaces(zone, world, grid, center);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** Un comercio, como se nombra al hablar: «la barbería La Concepción». */
function spoken(name: string): string {
  const words = name.toLowerCase().split(' ').map((w) => (/^(y|de|del)$/.test(w) ? w : w[0]!.toUpperCase() + w.slice(1)));
  const first = words[0]!;
  if (/^(La|El|Caza|Modas)$/.test(first)) return words.join(' ');
  return `${/(a|Boutique)$/.test(first) ? 'la' : 'el'} ${[first.toLowerCase(), ...words.slice(1)].join(' ')}`;
}
