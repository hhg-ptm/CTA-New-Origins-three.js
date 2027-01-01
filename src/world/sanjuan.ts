import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import type { Materials } from '../render/materials';
import { climber } from './garden';
import { Quads } from './quads';
import type { Ground } from './slope';
import type { BlockDef } from './zone';
import { JUAN_PARTS } from './zones/caceres-sanjuan';

type Solids = { poly: Vec2[]; top: number }[];
interface Side { origin: Vec2; along: Vec2; out: Vec2; len: number }

/** La iglesia de San Juan a pie de calle: contrafuertes escalonados, dos portadas ojivales, reloj, óculo, rosetón y campanas. */
export function dressSanJuan(body: THREE.Object3D, mats: Materials, def: BlockDef, rank: number, street: Ground): Solids {
  const [part, , base] = JUAN_PARTS[rank]!;
  const solids: Solids = [];
  const quads = new Quads();
  const stone = mats.surface('ashlar');
  const granite = mats.surface('granite');
  const dark = mats.solid(0x17191b, 0.75);
  const iron = mats.solid(0x26282a, 0.5, 0.5);
  const middle = { x: def.poly.reduce((s, p) => s + p.x, 0) / def.poly.length, z: def.poly.reduce((s, p) => s + p.z, 0) / def.poly.length };

  /** Sistema local en el paño de `a` a `b`, con el exterior lejos del centro del cuerpo. */
  const face = (a: Vec2, b: Vec2): Side => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    let along = { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
    let origin = a;
    let out = { x: -along.z, z: along.x };
    if ((middle.x - a.x) * out.x + (middle.z - a.z) * out.z > 0) {
      [origin, along] = [b, { x: -along.x, z: -along.z }];
      out = { x: -along.z, z: along.x };
    }
    quads.frame(origin, along, out);
    return { origin, along, out, len };
  };
  const spot = (s: Side, x: number, d: number): Vec2 => ({ x: s.origin.x + s.along.x * x + s.out.x * d, z: s.origin.z + s.along.z * x + s.out.z * d });
  /** Dónde cae un punto del mapa a lo largo de un paño. */
  const abscissa = (s: Side, p: Vec2): number => (p.x - s.origin.x) * s.along.x + (p.z - s.origin.z) * s.along.z;
  const floorAt = (s: Side, x: number, d = 0.4): number => { const p = spot(s, x, d); return street(p.x, p.z); };
  const place = (s: Side, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, d: number): void => {
    const mesh = new THREE.Mesh(geometry, material);
    const p = spot(s, x, d);
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(s.along.x, 0, s.along.z), new THREE.Vector3(0, 1, 0), new THREE.Vector3(s.out.x, 0, s.out.z));
    mesh.applyMatrix4(basis.setPosition(p.x, y, p.z));
    body.add(mesh);
  };
  const plate = (s: Side, shape: THREE.Shape, material: THREE.Material, x: number, y: number, from: number, deep: number): void =>
    place(s, new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 10 }), material, x, y, from);
  /** Contrafuerte en tres cuerpos que se van metiendo, cada uno con su vierteaguas inclinado. */
  const buttress = (s: Side, x: number, wide: number, deep: number, top: number): void => {
    const foot = Math.min(floorAt(s, x, deep), floorAt(s, x)) - 0.8;
    const tall = top - foot;
    const steps = [[0, 0.62, deep], [0.62, 0.86, deep * 0.72], [0.86, 1, deep * 0.45]] as const;
    for (const [from, to, d] of steps) {
      const [y0, y1] = [foot + tall * from, foot + tall * to];
      quads.box(stone, x - wide / 2, x + wide / 2, y0, y1, d);
      const next = steps.find(([f]) => f === to)?.[2] ?? 0;
      const cap = new THREE.Shape([[0, 0], [d + 0.07, 0], [d + 0.07, 0.08], [next, (d - next) * 1.1 + 0.08], [0, (d - next) * 1.1 + 0.08]].map(([u, v]) => new THREE.Vector2(u, v)));
      const geometry = new THREE.ExtrudeGeometry(cap, { depth: wide + 0.1, bevelEnabled: false }).rotateY(-Math.PI / 2);
      place(s, geometry, granite, x + wide / 2 + 0.05, y1, 0);
    }
    quads.box(granite, x - wide / 2 - 0.08, x + wide / 2 + 0.08, foot, floorAt(s, x, deep) + 0.55, deep + 0.08);
    solids.push({ poly: [spot(s, x - wide / 2, -0.1), spot(s, x + wide / 2, -0.1), spot(s, x + wide / 2, deep), spot(s, x - wide / 2, deep)], top });
  };
  /** Contorno de un arco apuntado; `half`, media luz, y `spring`, el arranque. */
  const ogive = (half: number, spring: number): THREE.Shape => {
    const shape = new THREE.Shape();
    const r = half * 1.5;
    const apex = Math.sqrt(r * r - (r - half) ** 2);
    shape.moveTo(-half, 0);
    shape.lineTo(half, 0);
    shape.lineTo(half, spring);
    shape.absarc(half - r, spring, r, 0, Math.atan2(apex, r - half), false);
    shape.absarc(r - half, spring, r, Math.PI - Math.atan2(apex, r - half), Math.PI, false);
    shape.closePath();
    return shape;
  };
  /** Portada ojival de tres arquivoltas, con puerta de clavos. */
  const portal = (s: Side, x: number, half: number, spring: number): void => {
    const y = floorAt(s, x);
    // De fuera adentro: cada rosca va más metida que la anterior.
    for (const [grow, material, out] of [[0.95, granite, 0.3], [0.66, stone, 0.34], [0.58, granite, 0.35], [0.32, stone, 0.38], [0.24, granite, 0.39]] as const) {
      const ring = ogive(half + grow, spring);
      ring.holes.push(new THREE.Path(ogive(half + grow - 0.24, spring).getPoints(10)));
      plate(s, ring, material, x, y - 0.1, 0, out - grow * 0.28);
    }
    plate(s, ogive(half + 0.02, spring), mats.timber(0x6e3524), x, y, 0.01, 0.05);
    quads.box(dark, x - 0.02, x + 0.02, y, y + spring + half * 1.2, 0.08);
    const nail = mats.solid(0x2c2622, 0.45, 0.6);
    for (let u = -half + 0.2; u < half - 0.1; u += 0.27) for (let v = 0.3; v < spring; v += 0.36) quads.box(nail, x + u - 0.03, x + u + 0.03, y + v, y + v + 0.06, 0.1);
    for (const side of [-1, 1]) {
      const at = x + side * (half + 0.98);
      quads.box(granite, at - 0.16, at + 0.16, y - 0.3, y + spring + 0.1, 0.3);
      quads.box(granite, at - 0.24, at + 0.24, y + spring + 0.02, y + spring + 0.26, 0.38);
    }
    quads.box(granite, x - half - 1.1, x + half + 1.1, y - 0.5, y + 0.08, 0.7);
  };
  const cornice = (s: Side, y: number, deep = 0.26): void => {
    quads.box(granite, -deep * 0.5, s.len + deep * 0.5, y - 0.42, y - 0.24, deep * 0.55);
    quads.box(granite, -deep, s.len + deep, y - 0.24, y + 0.03, deep);
  };
  const plinth = (s: Side): void => {
    const [low, high] = [Math.min(floorAt(s, 0), floorAt(s, s.len)), Math.max(floorAt(s, 0), floorAt(s, s.len))];
    quads.box(granite, 0, s.len, low - 0.8, high + 0.55, 0.09);
  };
  /** Ventana pequeña y honda, con marco de sillar. */
  const slit = (s: Side, x: number, y: number, half: number, tall: number): void => {
    quads.frame(s.origin, s.along, s.out);
    quads.box(granite, x - half - 0.18, x + half + 0.18, y - 0.18, y + tall + 0.18, 0.05);
    quads.pane(dark, x - half, x + half, y, y + tall, 0.06);
    for (const u of [-0.33, 0.33]) quads.box(iron, x + half * u - 0.012, x + half * u + 0.012, y, y + tall, 0.08);
  };
  /** Hueco redondo con molduras; `spokes`, los radios de tracería. */
  const rose = (s: Side, x: number, y: number, r: number, spokes: number): void => {
    place(s, new THREE.CircleGeometry(r, 28), mats.solid(0x2b3a44, 0.25, 0.2), x, y, 0.02);
    for (const [at, thick] of [[r, 0.13], [r * 1.22, 0.09]] as const) place(s, new THREE.TorusGeometry(at, thick, 6, 30), granite, x, y, 0.05);
    for (let k = 0; k < spokes; k += 1) {
      const turn = (k / spokes) * Math.PI * 2;
      const bar = new THREE.BoxGeometry(0.09, r * 0.72, 0.1).translate(0, r * 0.62, 0).rotateZ(turn);
      place(s, bar, granite, x, y, 0.05);
    }
    if (spokes > 0) place(s, new THREE.TorusGeometry(r * 0.27, 0.06, 5, 16), granite, x, y, 0.05);
  };
  /** Pináculo con su bola. */
  const finial = (p: Vec2, y: number, size: number): void => {
    const profile = [[0.34, 0], [0.34, 0.3], [0.2, 0.42], [0.16, 0.85], [0.3, 0.98], [0.3, 1.08], [0.1, 1.22], [0.24, 1.42], [0.24, 1.6], [0.08, 1.78], [0, 1.95]] as const;
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r * size, h * size)), 10), granite);
    mesh.position.set(p.x + (middle.x - p.x) * 0.06, y, p.z + (middle.z - p.z) * 0.06);
    body.add(mesh);
  };
  const quoins = (s: Side, top: number): void => {
    for (let y = def.y0 + 1; y < top - 0.5; y += 0.56) {
      const w = Math.round(y / 0.56) % 2 ? 0.85 : 0.55;
      quads.box(granite, 0, w, y, y + 0.54, 0.025);
      quads.box(granite, s.len - w, s.len, y, y + 0.54, 0.025);
    }
  };
  const at = (x: number, z: number): Vec2 => ({ x, z });

  const sides = def.poly.map((p, i) => face(p, def.poly[(i + 1) % def.poly.length]!));
  /** El paño que mira más hacia un rumbo. */
  const towards = (x: number, z: number): Side => {
    const s = sides.reduce((a, b) => (b.out.x * x + b.out.z * z > a.out.x * x + a.out.z * z ? b : a));
    quads.frame(s.origin, s.along, s.out);
    return s;
  };
  for (const s of sides) {
    quads.frame(s.origin, s.along, s.out);
    if (part !== 'torre') plinth(s);
    cornice(s, def.y1, part === 'torre' ? 0.34 : 0.26);
    if (part !== 'nave' && part !== 'presbiterio') quoins(s, def.y1);
  }

  if (part === 'nave') {
    const street1 = towards(-0.54, -0.84);
    buttress(street1, abscissa(street1, at(362, -350.3)), 1.55, 1.7, def.y1 - 0.9);
    buttress(street1, abscissa(street1, at(356.6, -346.8)), 1.35, 1.5, def.y1 - 1.3);
    portal(street1, abscissa(street1, at(364.9, -352.2)), 0.85, 2.3);
    const square = towards(0.54, 0.84);
    for (const [x, z] of [[376.9, -342.6], [371.6, -339.1], [364.9, -334.7]] as const) buttress(square, abscissa(square, at(x, z)), 1.6, 1.8, def.y1 - 0.9);
    portal(square, abscissa(square, at(374.2, -340.9)), 0.95, 2.3);
    const door = abscissa(square, at(374.2, -340.9));
    quads.box(granite, door - 2, door + 2, floorAt(square, door) + 5.1, floorAt(square, door) + 5.35, 0.16);
    // El hastial de poniente: una ventanita y la planta del jazmín que lo tapa medio.
    const gable = towards(-0.84, 0.54);
    slit(gable, gable.len * 0.46, base + 5.2, 0.32, 0.8);
    const y = floorAt(gable, gable.len / 2);
    for (const [x, tall, spread] of [[0.28, 3.1, 1.5], [0.42, 4, 1.8], [0.58, 3.3, 1.7], [0.72, 3.4, 1.4]] as const)
      for (const mesh of climber(mats, gable, gable.len * x, y + 0.1, y + tall, spread, x !== 0.42, 990 + Math.round(x * 100))) body.add(mesh);
  } else if (part === 'reloj') {
    const front = towards(-0.54, -0.84);
    // El reloj: esfera de piedra con anillo de hierro, marcas y agujas a las diez y diez.
    const [x, y] = [front.len * 0.45, base + 8];
    place(front, new THREE.CircleGeometry(0.66, 26), mats.solid(0x8d7d66, 0.9), x, y, 0.03);
    place(front, new THREE.TorusGeometry(0.68, 0.09, 6, 28), iron, x, y, 0.05);
    for (let k = 0; k < 12; k += 1) place(front, new THREE.BoxGeometry(0.05, k % 3 ? 0.12 : 0.2, 0.03).translate(0, 0.5, 0).rotateZ((k / 12) * Math.PI * 2), iron, x, y, 0.06);
    for (const [long, turn] of [[0.32, 0.95], [0.48, -1.05]] as const) place(front, new THREE.BoxGeometry(0.05, long, 0.03).translate(0, long / 2, 0).rotateZ(turn), iron, x, y, 0.08);
    const west = towards(-0.9, 0.35);
    slit(west, west.len * 0.5, base + 6.8, 0.36, 1.05);
    for (const p of [at(363.1, -360.6), at(371.5, -366), at(366.6, -352.6)]) finial(p, def.y1, 0.85);
    // Antepecho calado entre los pináculos.
    for (const s of [towards(-0.54, -0.84), towards(-0.9, 0.35)]) {
      quads.frame(s.origin, s.along, s.out);
      quads.box(granite, 0.2, s.len - 0.2, def.y1 + 0.04, def.y1 + 0.2, 0.02, -0.25);
    }
  } else if (part === 'capilla') {
    const front = towards(-0.54, -0.84);
    rose(front, front.len * 0.5, base + 3.9, 0.42, 0);
    slit(front, front.len * 0.46, base + 6.2, 0.24, 0.6);
    // Escudo en la esquina.
    const shield = new THREE.Shape([[-0.35, 0.8], [-0.35, 0.3], [0, 0], [0.35, 0.3], [0.35, 0.8]].map(([u, v]) => new THREE.Vector2(u, v)));
    plate(front, shield, granite, front.len - 0.7, base + 5.6, 0, 0.14);
  } else if (part === 'torre') {
    for (const s of sides) {
      quads.frame(s.origin, s.along, s.out);
      const [x, y] = [s.len / 2, def.y1 - 4.1];
      quads.box(granite, -0.08, s.len + 0.08, y - 0.42, y - 0.22, 0.14);
      const arch = (half: number): THREE.Shape => {
        const shape = new THREE.Shape();
        shape.moveTo(-half, 0);
        shape.lineTo(half, 0);
        shape.lineTo(half, 2.1);
        shape.absarc(0, 2.1, half, 0, Math.PI, false);
        shape.closePath();
        return shape;
      };
      const rim = arch(1.02);
      rim.holes.push(new THREE.Path(arch(0.72).getPoints(10)));
      plate(s, rim, granite, x, y, 0, 0.1);
      plate(s, arch(0.72), dark, x, y, 0, 0.03);
      // La campana, con su yugo.
      const bell = new THREE.LatheGeometry([[0.44, 0], [0.4, 0.08], [0.3, 0.3], [0.26, 0.62], [0.16, 0.78], [0, 0.8]].map(([r, h]) => new THREE.Vector2(r, h)), 14).scale(1, 1, 0.35);
      place(s, bell, mats.solid(0x6d5c38, 0.45, 0.65), x, y + 0.85, 0.12);
      quads.box(mats.timber(0x4b3524), x - 0.5, x + 0.5, y + 1.66, y + 1.86, 0.2);
    }
    for (const p of def.poly) finial(p, def.y1, 0.8);
  } else if (part === 'abside') {
    for (const [i, s] of sides.entries()) {
      const [p, q] = [def.poly[i]!, def.poly[(i + 1) % def.poly.length]!];
      // Los paños que dan a los otros cuerpos no se ven.
      if (s.out.x < 0.1 && s.out.z > -0.6) continue;
      if (Math.max(p.x, q.x) < 384) continue;
      quads.frame(s.origin, s.along, s.out);
      for (const x of [0.32, s.len - 0.32]) quads.box(stone, x - 0.34, x + 0.34, base - 1.4, def.y1 - 1.1, 0.42);
      for (const x of [0.32, s.len - 0.32]) quads.box(granite, x - 0.38, x + 0.38, def.y1 - 1.1, def.y1 - 0.92, 0.47);
    }
    const garden = towards(0.75, -0.6);
    rose(garden, garden.len * 0.5, base + 7.7, 1.05, 8);
  } else if (part === 'sacristia') {
    const north = towards(0.8, -0.6);
    slit(north, north.len * 0.5, base + 4.6, 0.26, 0.9);
    const lamp = towards(-0.5, -0.86);
    slit(lamp, lamp.len * 0.5, base + 4.6, 0.24, 0.8);
  } else if (part === 'sala') {
    const south = towards(0.6, 0.8);
    slit(south, south.len * 0.5, base + 3.6, 0.3, 0.8);
  } else if (part === 'presbiterio') {
    const south = towards(0.7, 0.7);
    slit(south, south.len * 0.35, base + 8, 0.4, 1.3);
  } else {
    const south = towards(0.6, 0.8);
    slit(south, south.len * 0.5, base + 2.4, 0.22, 0.6);
  }
  quads.build(body);
  return solids;
}
