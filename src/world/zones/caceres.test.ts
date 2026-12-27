import { describe, expect, it, vi } from 'vitest';

vi.mock('../../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { from } from '../../core/level';
import { Vector3 } from 'three';
import { pointInPolygon } from '../../core/geom';
import { laneEnds, Route } from '../../core/roads';
import { Materials } from '../../render/materials';
import { localToWorld } from '../building';
import { isHuge, middle, surfaceAt } from '../chunks';
import { deckAt } from '../decks';
import { edgeFrame } from '../flats';
import { poolLevels } from '../leisure';
import { inReach } from '../reach';
import { DOOR_WIDTH, doorOf, isShop } from '../shops';
import { uncross, type StopPaint } from '../signalPosts';
import { World } from '../world';
import { isRoad } from '../zone';
import { Terrain } from '../terrain';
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
    expect(['gunshop', 'store', 'bar', 'clothes', 'barber'].map(count)).toEqual([7, 16, 23, 13, 11]);
    // Las viviendas, en `caceres-viviendas.test.ts`.
    for (const def of CACERES.buildings.filter((b) => isShop(b.kind))) {
      const out = localToWorld(def, def.x0 + doorOf(def) + DOOR_WIDTH / 2, def.z0 + def.d + 0.6);
      goTo(out.x, out.z);
      const shop = world.buildings.find((b) => b.def.id === def.id)!;
      // Los del centro comercial salen a la galería, que va por encima del aparcamiento.
      expect(Math.abs(from(shop.baseY, () => world.groundAt(out.x, out.z)) - shop.baseY), def.name).toBeLessThan(0.25);
      for (const clear of [0.6, 1.2]) {
        const p = localToWorld(def, def.x0 + doorOf(def) + DOOR_WIDTH / 2, def.z0 + def.d + clear);
        expect(from(shop.baseY, () => world.collide(p.x, p.z, 0.24, 0)), `${def.name} a ${clear} m`).toBe(false);
      }
    }
  }, 90000);

  it('las calles van por el asfalto y no cruzan edificios', () => {
    const { links } = CACERES.roads!;
    const leaves = new Set(links.map((o) => o.from));
    const wrong: string[] = [];
    for (const [i, link] of links.entries()) {
      const [a, b] = laneEnds(CACERES.roads!, i);
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
      for (let k = 0; k <= steps; k += 1) {
        const x = a.x + ((b.x - a.x) * k) / steps;
        const z = a.z + ((b.z - a.z) * k) / steps;
        if (inBlock(x, z)) wrong.push(`tramo ${i} cruza un edificio`);
        // El autobús también pasa por alguna calle de plataforma única, enlosada.
        const kind = surfaceAt(CACERES, x, z);
        if (!isRoad(kind) && kind !== 'cobble' && !(link.bus && kind === 'slabs') && deckAt(CACERES.decks!, x, z) === null) wrong.push(`tramo ${i} en ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
      // De cada tramo se puede seguir: nadie se queda en un callejón.
      if (!link.bus && !leaves.has(link.to)) wrong.push(`salida del tramo ${i}`);
    }
    expect(wrong).toEqual([]);
  }, 60000);

  it('ninguna calle da un escalón ni se inclina de lado', () => {
    const ground = (x: number, z: number): number => world.terrain.baseHeightAt(x, z);
    const near = (x: number, z: number): boolean => CACERES.decks!.some((d) => d.slabs.some((s) => s.poly.some((p) => Math.hypot(p.x - x, p.z - z) < 40)));
    const wrong: string[] = [];
    for (const [i] of CACERES.roads!.links.entries()) {
      const [a, b] = laneEnds(CACERES.roads!, i);
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length < 1) continue;
      const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
      for (let s = 0; s + 3 <= length; s += 3) {
        const [x, z] = [a.x + ux * s, a.z + uz * s];
        if (!inReach(CACERES, x, z) || near(x, z)) continue;
        const along = Math.abs(ground(x + ux * 3, z + uz * 3) - ground(x, z)) / 3;
        const across = Math.abs(ground(x - uz * 1.5, z + ux * 1.5) - ground(x + uz * 1.5, z - ux * 1.5)) / 3;
        if (along > 0.45 || across > 0.45) wrong.push(`${x.toFixed(0)}, ${z.toFixed(0)}: ${along.toFixed(2)} de cuesta, ${across.toFixed(2)} de lado`);
      }
    }
    expect(wrong).toEqual([]);
  }, 20000);

  it('las pistas están llanas y el terreno no asoma por ellas', () => {
    const wrong: string[] = [];
    const flat = (name: string, points: { x: number; z: number }[], x: number, z: number): void => {
      const y = world.terrain.drawnHeightAt(x, z);
      const off = Math.max(...points.map((p) => Math.abs(world.terrain.drawnHeightAt(p.x, p.z) - y)));
      if (off > 0.16) wrong.push(`${name} en ${x.toFixed(0)}, ${z.toFixed(0)}: ${off.toFixed(2)} m`);
    };
    for (const c of CACERES.courts!) {
      if (c.kind === 'atletismo') continue;
      const [cos, sin] = [Math.cos(c.angle), Math.sin(c.angle)];
      flat(c.kind, Array.from({ length: 121 }, (_, k) => { const [u, v] = [((k % 11) / 10 - 0.5) * (c.w - 0.5), (Math.floor(k / 11) / 10 - 0.5) * (c.d - 0.5)]; return { x: c.x + cos * u + sin * v, z: c.z - sin * u + cos * v }; }), c.x, c.z);
    }
    expect(wrong).toEqual([]);
  });

  it('las paradas de autobús están en la acera, y las piscinas, a ras de su jardín', () => {
    const wrong: string[] = [];
    for (const s of CACERES.buses!.stops) if (inBlock(s.x, s.z)) wrong.push(`parada ${s.name} en ${s.x}, ${s.z}`);
    for (const p of CACERES.pools!) {
      if (p.kind !== 'piscina') continue;
      const { y, foot } = poolLevels(p, (x, z) => world.terrain.drawnHeightAt(x, z));
      if (y - foot > 0.6) wrong.push(`piscina en ${p.poly[0]!.x}, ${p.poly[0]!.z}: ${(y - foot).toFixed(2)} m`);
    }
    expect(wrong).toEqual([]);
  });

  it('nadie circula ni aparca sobre una isleta', () => {
    const lanes = CACERES.roads!.links.map((_, i) => laneEnds(CACERES.roads!, i));
    const wrong: string[] = [];
    for (const { poly } of CACERES.islets ?? []) {
      const [xs, zs] = [poly.map((p) => p.x), poly.map((p) => p.z)];
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      for (const [i, [a, b]] of lanes.entries()) {
        if (Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 || Math.max(a.z, b.z) < z0 || Math.min(a.z, b.z) > z1) continue;
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
        for (let k = 0; k <= steps; k += 1) if (pointInPolygon(a.x + ((b.x - a.x) * k) / steps, a.z + ((b.z - a.z) * k) / steps, poly)) wrong.push(`tramo ${i}`);
      }
      for (const p of CACERES.parking) if (p.x > x0 - 3 && p.x < x1 + 3 && p.z > z0 - 3 && p.z < z1 + 3) for (const s of [-2, 0, 2]) if (pointInPolygon(p.x + Math.sin(p.heading) * s, p.z + Math.cos(p.heading) * s, poly)) wrong.push(`plaza en ${p.x}, ${p.z}`);
    }
    expect(wrong).toEqual([]);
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
        const goesOn = zebras.some((o) => o !== zebra && Math.abs(o.x - zebra.x) < 60 && Math.abs(o.z - zebra.z) < 60 && Math.abs((end.x - o.x) * Math.sin(o.angle) + (end.z - o.z) * Math.cos(o.angle)) < 4 && Math.abs((o.x - end.x) * Math.cos(o.angle) + (end.z - o.z) * Math.sin(o.angle)) < Math.max(o.left, o.right) + 5);
        if (!at(reach - 0.6) || (at(reach + 1.2) && !goesOn)) off += 1;
      }
      expect(zebras.filter((o, k) => k > i && Math.hypot(o.x - zebra.x, o.z - zebra.z) <= 3.8)).toEqual([]);
    });
    // Alguno cae donde el mapa no da el ancho de la calle: que sea la excepción.
    expect(off).toBeLessThan(zebras.length * 0.03);
  }, 20000);

  it('ningún paso queda al sesgo en la boca de un cruce, partido en dos ni pegado a otro', () => {
    const zebras = CACERES.zebras ?? [];
    const road = (x: number, z: number): boolean => isRoad(surfaceAt(CACERES, x, z));
    let [skewed, halved] = [0, 0];
    const close: string[] = [];
    zebras.forEach((z, i) => {
      const [s, c] = [Math.sin(z.angle), Math.cos(z.angle)];
      const kerb = (side: number, ahead: number): number => {
        let d = 0;
        while (d < 14 && road(z.x - c * side * d + s * ahead, z.z + s * side * d + c * ahead)) d += 0.2;
        return d;
      };
      const lean = [-1, 1].map((side) => [-1.9, 0, 1.9].map((ahead) => kerb(side, ahead))).map((k) => Math.max(...k) - Math.min(...k));
      if (Math.max(...lean) > 1.2) skewed += 1;
      if (kerb(-1, 0) > z.left + 2 || kerb(1, 0) > z.right + 2) halved += 1;
      for (const o of zebras.slice(i + 1)) {
        const [ahead, right] = [(o.x - z.x) * s + (o.z - z.z) * c, (z.x - o.x) * c + (o.z - z.z) * s];
        if (Math.abs(ahead) < 6.4 && Math.abs(right) < 4 && Math.abs(Math.cos(o.angle - z.angle)) > 0.8) close.push(`${z.x}, ${z.z}`);
      }
    });
    expect(close).toEqual([]);
    // Antes eran 220 y 141: los que quedan van a una isleta redonda o a una esquina sin sitio.
    expect(skewed).toBeLessThan(zebras.length * 0.02);
    expect(halved).toBeLessThan(zebras.length * 0.015);
  }, 90000);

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
    // Carriles por cuadros de 24 m: son miles y se consultan tres veces por plaza.
    const grid = new Map<string, typeof lanes>();
    for (const lane of lanes) {
      const [a, b] = lane;
      for (let i = Math.floor((Math.min(a.x, b.x) - 3) / 24); i <= Math.floor((Math.max(a.x, b.x) + 3) / 24); i += 1) for (let j = Math.floor((Math.min(a.z, b.z) - 3) / 24); j <= Math.floor((Math.max(a.z, b.z) + 3) / 24); j += 1) {
        const cell = grid.get(`${i},${j}`);
        if (cell) cell.push(lane);
        else grid.set(`${i},${j}`, [lane]);
      }
    }
    for (const bay of CACERES.parking!) {
      for (const s of [-1.9, 0, 1.9]) {
        const [x, z] = [bay.x + Math.sin(bay.heading) * s, bay.z + Math.cos(bay.heading) * s];
        const close = (grid.get(`${Math.floor(x / 24)},${Math.floor(z / 24)}`) ?? []).filter(([a, b]) => Math.min(a.x, b.x) < x + 3 && Math.max(a.x, b.x) > x - 3 && Math.min(a.z, b.z) < z + 3 && Math.max(a.z, b.z) > z - 3);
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

  // La portada del santuario va pegada a su fachada.
  it('monumentos, corrillos y rondas quedan en la calle', () => {
    // La portada y el lado de poniente del santuario van pegados a su fachada.
    for (const p of [...CACERES.monuments!.filter((m) => m.kind !== 'portada' && m.kind !== 'poniente'), ...CACERES.gatherings, ...CACERES.npcs.filter((n) => n.role === 'police').flatMap((n) => n.waypoints)]) {
      expect(inBlock(p.x, p.z), JSON.stringify(p)).toBe(false);
    }
  });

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
    while (!own.prefetch(place.x, place.z, 50, 2));
    own.updateChunks(place.x, place.z);
    expect(own.activeChunkCount()).toBeGreaterThan(20);
  }, 20000);

  it('los edificios grandes se sueltan al alejarse y al volver se choca con ellos', () => {
    const own = new World(new Materials(), CACERES);
    const big = CACERES.blocks.find((b) => isHuge(b.poly) && Math.hypot(middle(b.poly).x + 60, middle(b.poly).z - 75) < 300)!;
    const [edge, next] = [big.poly[0]!, big.poly[1]!];
    const wall = { x: (edge.x + next.x) / 2, z: (edge.z + next.z) / 2 };
    const hits = (): boolean => own.touches(wall.x, wall.z, 0.3, 0, big.y1 - 1);
    own.updateChunks(wall.x, wall.z);
    expect(hits()).toBe(true);
    const held = own.root.getObjectByName(`block-${big.id}`);
    expect(held).toBeDefined();
    own.updateChunks(wall.x + 900, wall.z);
    expect(own.root.getObjectByName(`block-${big.id}`)).toBeUndefined();
    expect(hits()).toBe(false);
    own.updateChunks(wall.x, wall.z);
    expect(hits()).toBe(true);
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
    world.showSolid(new Vector3(x, 0, z));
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

describe('suelo tras las naves', () => {
  it('la calle de detrás de Talleres Rosillo sigue su pendiente, sin montículos', () => {
    const ground = new Terrain(CACERES.terrain);
    const at = (x: number, z: number): number => ground.baseHeightAt(x, z);
    for (let x = -20; x < 4; x += 4) expect(Math.abs(at(x + 4, -357) - at(x, -357)), `${x}`).toBeLessThan(1.1);
    expect(at(-6, -357)).toBeLessThan(3);
  });
});
