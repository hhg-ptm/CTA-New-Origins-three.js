import { describe, expect, it, vi } from 'vitest';

vi.mock('../../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { Vector3 } from 'three';
import { Site, type Talk, type Task } from '../../game/corners';
import { pointInPolygon } from '../../core/geom';
import { laneEnds, Route } from '../../core/roads';
import { Materials } from '../../render/materials';
import { localToWorld } from '../building';
import { surfaceAt } from '../chunks';
import { deckAt } from '../decks';
import { edgeFrame } from '../flats';
import { DOOR_WIDTH, doorOf } from '../shops';
import { uncross, type StopPaint } from '../signalPosts';
import { World } from '../world';
import { isRoad } from '../zone';
import { CACERES } from './caceres';

const world = new World(new Materials(), CACERES);
const goTo = (x: number, z: number): void => void world.updateChunks(x, z);
/** Edificios por cuadros de 32 m: son miles y se consulta por cada árbol. */
const blocksBy = new Map<string, (typeof CACERES.blocks)[number][]>();
for (const b of CACERES.blocks) {
  const poly = [...b.poly, ...(b.flats?.notch?.poly ?? [])];
  const [xs, zs] = [poly.map((p) => Math.floor(p.x / 32)), poly.map((p) => Math.floor(p.z / 32))];
  for (let i = Math.min(...xs); i <= Math.max(...xs); i += 1) for (let j = Math.min(...zs); j <= Math.max(...zs); j += 1) blocksBy.set(`${i},${j}`, [...(blocksBy.get(`${i},${j}`) ?? []), b]);
}
const inBlock = (x: number, z: number): boolean => (blocksBy.get(`${Math.floor(x / 32)},${Math.floor(z / 32)}`) ?? []).some((b) => pointInPolygon(x, z, b.flats?.notch?.poly ?? b.poly));

describe('Cáceres', () => {
  it('se sale a pie llano y sin tropezar de cada comercio', () => {
    const count = (kind: string): number => CACERES.buildings.filter((b) => b.kind === kind).length;
    expect(['gunshop', 'store', 'bar', 'clothes', 'barber'].map(count)).toEqual([5, 9, 13, 8, 7]);
    for (const def of CACERES.buildings) {
      const out = localToWorld(def, def.x0 + doorOf(def) + DOOR_WIDTH / 2, def.z0 + def.d + 0.6);
      goTo(out.x, out.z);
      const shop = world.buildings.find((b) => b.def.id === def.id)!;
      expect(Math.abs(world.terrain.heightAt(out.x, out.z) - shop.baseY)).toBeLessThan(0.25);
      for (const clear of [0.6, 1.2]) {
        const p = localToWorld(def, def.x0 + doorOf(def) + DOOR_WIDTH / 2, def.z0 + def.d + clear);
        expect(world.collide(p.x, p.z, 0.24, 0), `${def.name} a ${clear} m`).toBe(false);
      }
    }
  }, 20000);

  it('las calles van por el asfalto y no cruzan edificios', () => {
    const { links } = CACERES.roads!;
    for (const [i, link] of links.entries()) {
      const [a, b] = laneEnds(CACERES.roads!, i);
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
      for (let k = 0; k <= steps; k += 1) {
        const x = a.x + ((b.x - a.x) * k) / steps;
        const z = a.z + ((b.z - a.z) * k) / steps;
        expect(inBlock(x, z), `tramo ${i}`).toBe(false);
        // El autobús también pasa por alguna calle de plataforma única, enlosada.
        expect(isRoad(surfaceAt(CACERES, x, z)) || surfaceAt(CACERES, x, z) === 'cobble' || deckAt(CACERES.decks!, x, z) !== null || (link.bus && surfaceAt(CACERES, x, z) === 'slabs'), `tramo ${i} en ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
      }
      // De cada tramo se puede seguir: nadie se queda en un callejón.
      expect(link.bus || links.some((o) => o.from === link.to), `salida del tramo ${i}`).toBe(true);
    }
  }, 20000);

  it('nadie circula ni aparca sobre una isleta', () => {
    const { links } = CACERES.roads!;
    for (const { poly } of CACERES.islets ?? []) {
      const [xs, zs] = [poly.map((p) => p.x), poly.map((p) => p.z)];
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      for (const i of links.keys()) {
        const [a, b] = laneEnds(CACERES.roads!, i);
        if (Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 || Math.max(a.z, b.z) < z0 || Math.min(a.z, b.z) > z1) continue;
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
        for (let k = 0; k <= steps; k += 1) expect(pointInPolygon(a.x + ((b.x - a.x) * k) / steps, a.z + ((b.z - a.z) * k) / steps, poly), `tramo ${i}`).toBe(false);
      }
      for (const p of CACERES.parking) for (const s of [-2, 0, 2]) expect(pointInPolygon(p.x + Math.sin(p.heading) * s, p.z + Math.cos(p.heading) * s, poly), `plaza en ${p.x}, ${p.z}`).toBe(false);
    }
  });

  it('los pasos de peatones van de bordillo a bordillo y no se pisan', () => {
    const zebras = CACERES.zebras ?? [];
    const road = (x: number, z: number): boolean => isRoad(surfaceAt(CACERES, x, z));
    expect(zebras.length).toBeGreaterThan(30);
    let off = 0;
    zebras.forEach((zebra, i) => {
      const sin = Math.sin(zebra.angle);
      const cos = Math.cos(zebra.angle);
      for (const [side, reach] of [[-1, zebra.left], [1, zebra.right]] as const) {
        const at = (d: number): boolean => road(zebra.x - side * d * cos, zebra.z + side * d * sin);
        // Llega casi al bordillo y no se sube a la acera.
        // Salvo que al otro lado del cebreado siga el paso de la otra calzada.
        const end = { x: zebra.x - side * (reach + 1.2) * cos, z: zebra.z + side * (reach + 1.2) * sin };
        const goesOn = zebras.some((o) => o !== zebra && Math.abs((end.x - o.x) * Math.sin(o.angle) + (end.z - o.z) * Math.cos(o.angle)) < 4 && Math.abs((o.x - end.x) * Math.cos(o.angle) + (end.z - o.z) * Math.sin(o.angle)) < Math.max(o.left, o.right) + 5);
        if (!at(reach - 0.6) || (at(reach + 1.2) && !goesOn)) off += 1;
      }
      for (const other of zebras.slice(i + 1)) expect(Math.hypot(other.x - zebra.x, other.z - zebra.z)).toBeGreaterThan(3.8);
    });
    // Alguno cae donde el mapa no da el ancho de la calle: que sea la excepción.
    expect(off).toBeLessThan(zebras.length * 0.03);
  });

  it('las rayas de los pasos salen rectas, a escuadra con los bordillos', () => {
    const crooked = (CACERES.zebras ?? []).filter((z) => {
      const [s, c] = [Math.sin(z.angle), Math.cos(z.angle)];
      let [off, all] = [0, 0];
      for (let right = -z.left + 0.25; right < z.right; right += 1) for (let ahead = -1.9; ahead < 2; ahead += 0.95) {
        all += 1;
        if (!isRoad(surfaceAt(CACERES, z.x - c * right + s * ahead, z.z + s * right + c * ahead))) off += 1;
      }
      return off / all > 0.06;
    });
    expect(crooked).toEqual([]);
  });

  it('los locales caben en su fachada, no se pisan y ninguno lleva una marca real', () => {
    const real = /burger ?king|mcdonald|telepizza|domino|100 montaditos|carrefour|\bspar\b|\bdia\b|unide|santander|bbva|caixa|unicaja|sabadell|bankinter|\babanca|vodafone|correos|tagliatella|\bnh\b|hilton|parador|atrio/i;
    let count = 0;
    for (const block of CACERES.blocks) {
      const locals = block.flats?.locals ?? [];
      const notch = block.flats?.notch;
      for (const l of locals) {
        count += 1;
        const { origin, along, out, len } = edgeFrame(notch?.arcade && notch.edge === l.edge ? notch.poly : block.poly, l.edge);
        expect(l.a >= 0 && l.b <= len && l.b - l.a > 2.5, l.name).toBe(true);
        expect(locals.some((o) => o !== l && o.edge === l.edge && o.a < l.b && o.b > l.a), `${l.name} pisa a otro`).toBe(false);
        const c = (l.a + l.b) / 2;
        expect(inBlock(origin.x + along.x * c + out.x, origin.z + along.z * c + out.z), `${l.name} tapado`).toBe(false);
        expect(l.name).not.toMatch(real);
      }
    }
    expect(count).toBeGreaterThan(180);
  });

  it('ninguna plaza de aparcamiento invade un carril', () => {
    const lanes = CACERES.roads!.links.map((_, i) => laneEnds(CACERES.roads!, i));
    for (const bay of CACERES.parking!) {
      for (const s of [-1.9, 0, 1.9]) {
        const [x, z] = [bay.x + Math.sin(bay.heading) * s, bay.z + Math.cos(bay.heading) * s];
        const close = lanes.filter(([a, b]) => Math.min(a.x, b.x) < x + 3 && Math.max(a.x, b.x) > x - 3 && Math.min(a.z, b.z) < z + 3 && Math.max(a.z, b.z) > z - 3);
        const near = Math.min(...close.map(([a, b]) => {
          const [dx, dz] = [b.x - a.x, b.z - a.z];
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
          return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
        }));
        expect(near, `plaza en ${bay.x}, ${bay.z}`).toBeGreaterThan(2);
      }
    }
  });

  it('en las glorietas el conductor conoce suficiente recorrido', () => {
    const { nodes, links } = CACERES.roads!;
    links.forEach((_, i) => {
      const route = new Route(CACERES.roads!, i, () => 0.4);
      const p = route.at(18);
      const a = nodes[links[i]!.from]!;
      expect(Math.hypot(p.x - a.x, p.z - a.z)).toBeGreaterThan(3);
    });
  });

  it('las plazas de aparcamiento, los bancos y el inicio están libres de edificios', () => {
    for (const p of [...CACERES.parking!, ...CACERES.benches, ...CACERES.lamps.filter((l) => l.kind !== 'mural'), ...CACERES.trees, ...CACERES.shrubs!, ...CACERES.hedges!.flatMap((h) => h.line), CACERES.spawn]) expect(inBlock(p.x, p.z)).toBe(false);
    // Los faroles de pared cuelgan justo de la fachada y miran a la calle.
    for (const { x, z, angle } of CACERES.lamps.filter((l) => l.kind === 'mural')) {
      expect(inBlock(x - Math.sin(angle!) * 0.1, z - Math.cos(angle!) * 0.1)).toBe(true);
      expect(inBlock(x + Math.sin(angle!) * 0.6, z + Math.cos(angle!) * 0.6)).toBe(false);
    }
    goTo(CACERES.spawn.x, CACERES.spawn.z);
    expect(world.collide(CACERES.spawn.x, CACERES.spawn.z, 0.27, 0)).toBe(false);
  });

  it('monumentos, corrillos y rondas quedan en la calle', () => {
    for (const p of [...CACERES.monuments!, ...CACERES.gatherings, ...CACERES.npcs.filter((n) => n.role === 'police').flatMap((n) => n.waypoints)]) {
      expect(inBlock(p.x, p.z), JSON.stringify(p)).toBe(false);
    }
  });

  it('la gente de cada rincón cabe en su sitio, fuera de la calzada y sin pisar a otros', () => {
    const wrong: string[] = [];
    const check = (what: string, x: number, z: number, radius = 0.22): void => {
      if (inBlock(x, z)) wrong.push(`${what} dentro de un edificio`);
      else if (world.collide(x, z, radius, 0)) wrong.push(`${what} tropieza en ${x.toFixed(1)}, ${z.toFixed(1)}`);
      if (isRoad(surfaceAt(CACERES, x, z))) wrong.push(`${what} en la calzada`);
    };
    for (const def of CACERES.corners!) {
      goTo(def.x, def.z);
      if (def.path) {
        def.path.forEach((from, i) => {
          const to = def.path![(i + 1) % def.path!.length]!;
          const len = Math.hypot(to.x - from.x, to.z - from.z);
          for (let s = 0; s < len; s += 0.5) {
            const [x, z] = [from.x + ((to.x - from.x) * s) / len, from.z + ((to.z - from.z) * s) / len];
            if (Math.floor(s) % 20 === 0) goTo(x, z);
            check(`${def.id} tramo ${i} a ${s} m`, x, z, 0.3);
          }
        });
        continue;
      }
      const site = new Site(def, 0, () => 0.5);
      def.cast.forEach((c, i) => { const s = site.slot(i); const at = s.front ?? s; check(`${def.id}: ${c.name}`, at.x, at.z); });
      const heights = def.cast.map((_, i) => { const s = site.slot(i); return world.terrain.heightAt(s.x, s.z); });
      if (Math.max(...heights) - Math.min(...heights) > 1) wrong.push(`${def.id}: demasiada cuesta`);
      for (const g of CACERES.gatherings) if (Math.hypot(g.x - def.x, g.z - def.z) < 4) wrong.push(`${def.id} encima de ${g.kind}`);
      // Los encargos llevan a sitios a los que se llega.
      const stage = { def, hour: 12, memory: {}, bag: new Set<string>(), money: 99, me: def, rnd: () => 0.5, earn() {}, say() {}, act() {}, move() {}, note() {}, hearsay() {}, cheer() {}, flash() {}, world: (at: readonly [number, number]) => site.place(at), task(t: Task) { for (const s of t.steps) check(`${def.id}: «${s.label}»`, s.x, s.z); } };
      const walk = (talk: Talk): void => { for (const r of talk.replies) { const next = r.then(stage); if (next && typeof next === 'object') walk(next); } };
      def.cast.forEach((_, i) => walk(def.talk(stage, i)));
      for (const k of def.incidents) walk(k.offer(stage));
    }
    expect([...new Set(wrong)]).toEqual([]);
  }, 60000);

  it('un puesto recogido ni se ve ni estorba', () => {
    const own = new World(new Materials(), CACERES);
    const at = CACERES.corners!.find((c) => c.id === 'mercadillo')!;
    own.dress(at.id, false);
    own.updateChunks(at.x, at.z);
    for (let i = 0; i < 60; i += 1) own.prefetch(at.x, at.z, 1, 1);
    const set = [...own['chunks'].values()].map((c) => c?.sets.get(at.id)).find(Boolean)!;
    expect(set.root.visible).toBe(false);
    expect(own.collide(at.x, at.z, 0.2, 0)).toBe(false);
    own.dress(at.id, true);
    expect(set.root.visible).toBe(true);
    expect(own.collide(at.x, at.z, 0.2, 0)).toBe(true);
    // También pieza a pieza: el puesto del centro se quita y se vuelve a poner.
    const middle = set.parts.findIndex((p) => Math.hypot(p.x - at.x, p.z - at.z) < 0.6);
    expect(set.parts.length).toBeGreaterThanOrEqual(3);
    own.dressPart(at.id, middle, false);
    expect(own.collide(at.x, at.z, 0.2, 0)).toBe(false);
    own.dressPart(at.id, middle, true);
    expect(own.collide(at.x, at.z, 0.2, 0)).toBe(true);
  }, 30000);

  it('cada dependiente y cada policía tiene su propio número', () => {
    const ids = CACERES.npcs.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('recorrer la ciudad no acumula trozos sin fin', () => {
    const place = { x: CACERES.spawn.x, z: CACERES.spawn.z };
    const own = new World(new Materials(), CACERES);
    for (let i = 0; i < 26; i += 1) own.updateChunks(place.x - i * 24, place.z + i * 12);
    expect(own.root.children.length).toBeLessThan(150);
    // Al volver se rehace lo que se soltó.
    own.updateChunks(place.x, place.z);
    expect(own.activeChunkCount()).toBeGreaterThan(20);
  }, 20000);

  it('prepara lo que viene y lo activa al terminarlo', () => {
    const before = world.activated.length;
    goTo(CACERES.spawn.x - 40, CACERES.spawn.z + 75);
    const eager = world.activated.length;
    for (let i = 0; i < 60; i += 1) world.prefetch(CACERES.spawn.x - 40, CACERES.spawn.z + 75, 50);
    expect(before).toBeGreaterThan(0);
    expect(world.updateChunks(CACERES.spawn.x - 40, CACERES.spawn.z + 75) || eager > 0).toBe(true);
    expect(world.updateChunks(CACERES.spawn.x - 40, CACERES.spawn.z + 75)).toBe(false);
  });

  it('un tejado inclinado que tapa al jugador se aparta', () => {
    // Junto a las letras de la plaza, con la cámara baja tras una casa a dos aguas.
    const [x, z] = [514.55, -519.59];
    goTo(x, z);
    world.updateCutaway(x, z, 0, new Vector3(505, -3, -542));
    expect(world.ghostIds.length).toBeGreaterThan(0);
    world.showSolid();
  });

  it('se cruza el Arco de la Estrella y se pasea bajo los soportales', () => {
    const arch = CACERES.monuments!.find((m) => m.kind === 'arco')!;
    goTo(arch.x, arch.z);
    const [s, c] = [Math.sin(arch.angle!), Math.cos(arch.angle!)];
    for (let d = -2.5; d <= 2.5; d += 0.25) expect(world.collide(arch.x + s * d, arch.z + c * d, 0.27, 0), `a ${d} m`).toBe(false);
    for (const off of [-3.6, 3.6]) expect(world.collide(arch.x + c * off, arch.z - s * off, 0.27, 0)).toBe(true);
    const covered = CACERES.blocks.filter((b) => b.flats?.notch?.arcade);
    expect(covered.length).toBeGreaterThan(15);
  });

  it('en la plaza de toros se entra por la puerta grande y solo por ella', () => {
    const { x, z, r, gate } = CACERES.bullring!;
    goTo(x, z);
    const blocked = (angle: number, d: number): boolean => world.collide(x + Math.sin(angle) * d, z + Math.cos(angle) * d, 0.27, 0);
    for (let d = 0; d <= r + 2; d += 0.25) expect(blocked(gate, d), `a ${d} m`).toBe(false);
    for (let k = 1; k < 26; k += 1) {
      const angle = gate + (k * Math.PI * 2) / 26;
      expect(Array.from({ length: 60 }, (_, i) => r - 14 + i * 0.25).some((d) => blocked(angle, d)), `tramo ${k}`).toBe(true);
    }
    // Los arcos no estorban a calles ni casas.
    for (const b of CACERES.blocks) for (const p of b.poly) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(r);
  });

  it('las escaleras de la calle acaban en la acera', () => {
    for (const s of CACERES.steps!) for (const k of [-0.45, 0, 0.45]) {
      const p = { x: s.x + Math.sin(s.angle) * s.length * k, z: s.z + Math.cos(s.angle) * s.length * k };
      expect(['asphalt', 'setts'], `${s.x}, ${s.z}`).not.toContain(surfaceAt(CACERES, p.x, p.z));
    }
  });

  it('dos líneas de detención que confluyen no se cruzan', () => {
    const line = (angle: number): StopPaint => ({ x: 0, z: 0, angle, left: 3, right: 3 });
    const [a, b] = [line(0.2), { ...line(0.9), x: 1 }];
    uncross([a, b]);
    expect(Math.min(a.left, a.right) + Math.min(b.left, b.right)).toBeLessThan(3);
  });
});
