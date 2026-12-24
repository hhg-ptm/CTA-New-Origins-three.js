import * as THREE from 'three';
import { localBoard, paintBoard } from '../render/localSigns';
import type { Materials } from '../render/materials';
import type { AbRect, BuildingDef } from './building';
import { box, buildPlant, lathe } from './kit';
import type { LocalLook } from './locals';
import type { ShopFront } from './shopPlan';
import { bladeSign } from './signage';
import type { ZoneDef } from './zone';
import { DOOR_WIDTH, doorOf, isShop, shopWindows } from './shops';

/** Fachadas de los comercios con estilo propio: revestimiento, rótulo, toldo y lo que sacan a la puerta. */

const lookOfSign = ({ sign }: ShopFront): LocalLook => ({ board: sign.board, ink: sign.ink, font: sign.font });

/** Pinta los rótulos al cargar, para que no lo hagan al acercarse. */
export function prepareSigns(zone: ZoneDef): void {
  if (typeof document === 'undefined') return;
  for (const { fit, name } of zone.buildings) if (fit && name) paintBoard(name, lookOfSign(fit.front));
  for (const { name, look, logo } of zone.halls ?? []) for (const colors of [look, logo ?? look]) paintBoard(name, { ...look, board: colors.board, ink: colors.ink });
}

const TILE = 0.21;
/** Alto del azulejo de fachada. */
const TILE_TOP = TILE * 5 + 0.1;

/** Material de un paño de la fachada; añade a `parent` las juntas y piezas que lleve encima. */
export function wallCladding(mats: Materials, { clad }: ShopFront, parent: THREE.Group, at: { a: number; b: number; y0: number; y1: number; face: number }): THREE.Material {
  const { a, b, y0, y1, face } = at;
  const put = (mat: THREE.Material, x0: number, x1: number, low: number, high: number, out: number): void => {
    if (x1 - x0 < 0.02 || high - low < 0.02) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, high - low, 0.02), mat);
    mesh.position.set((x0 + x1) / 2, (low + high) / 2, face + out);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };
  if (clad.kind === 'timber') {
    // Listón cada cuatro palmos, como en las portadas de madera.
    const wood = mats.timber(new THREE.Color(clad.color).multiplyScalar(0.78).getHex());
    for (let x = Math.ceil(a / 0.3) * 0.3; x < b; x += 0.3) put(wood, x - 0.025, x + 0.025, y0, y1, 0.005);
    return mats.timber(clad.color);
  }
  if (clad.kind === 'tiles') {
    const tones = [mats.solid(clad.color, 0.22), mats.solid(clad.second ?? 0xf0ead8, 0.22)];
    for (let row = 0; row < 5; row += 1) {
      const low = 0.1 + row * TILE;
      for (let col = Math.floor(a / TILE); col * TILE < b; col += 1) {
        put(tones[Math.abs(col + row) % 2]!, Math.max(a, col * TILE + 0.004), Math.min(b, (col + 1) * TILE - 0.004), Math.max(y0, low + 0.004), Math.min(y1, low + TILE - 0.004), 0);
      }
    }
    put(tones[0]!, a, b, Math.max(y0, TILE_TOP), Math.min(y1, TILE_TOP + 0.07), 0.01);
    return mats.plasterTinted(clad.second ?? 0xf0ead8);
  }
  if (clad.kind === 'stone') {
    if (clad.color === 0xffffff) return mats.surface('ashlar');
    // Placas pulidas con su junta.
    const joint = mats.solid(new THREE.Color(clad.color).multiplyScalar(0.7).getHex(), 0.8);
    for (let x = Math.ceil(a / 0.8) * 0.8; x < b; x += 0.8) put(joint, x - 0.012, x + 0.012, y0, y1, -0.007);
    put(joint, a, b, Math.max(y0, 1.2), Math.min(y1, 1.224), -0.007);
    return mats.solid(clad.color, 0.35);
  }
  return mats.plasterTinted(clad.color);
}

/** Cosas de pie junto a la fachada: dos sitios, en los extremos, si no estorban la puerta. */
function standSpots(def: BuildingDef): { x: number; kind: 'pots' | 'planters' | 'barrels'; w: number }[] {
  const kind = def.fit?.front.extras?.find((e): e is 'pots' | 'planters' | 'barrels' => e === 'pots' || e === 'planters' || e === 'barrels');
  if (!kind) return [];
  const w = kind === 'planters' ? 0.9 : 0.5;
  const door = doorOf(def) + DOOR_WIDTH / 2;
  return [0.2 + w / 2, def.w - 0.2 - w / 2].filter((x) => Math.abs(x - door) > 1.05 + w / 2).map((x) => ({ x: def.x0 + x, kind, w }));
}

const STAND = 0.42;

export const frontSolids = (def: BuildingDef, wall: number): AbRect[] =>
  standSpots(def).map(({ x, w }) => ({ x0: x - w / 2, x1: x + w / 2, z0: wall, z1: wall + 0.06 + STAND }));

function lantern(mats: Materials, parent: THREE.Object3D, x: number, y: number, z: number): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const iron = mats.solid(0x25272a, 0.55, 0.6);
  box(g, 0.08, 0.26, 0.02, 0, 0, 0.01, iron);
  box(g, 0.025, 0.025, 0.24, 0, 0.1, 0.12, iron);
  for (const k of [-0.055, 0.055]) for (const d of [-0.055, 0.055]) box(g, 0.012, 0.2, 0.012, k, -0.06, 0.22 + d, iron);
  box(g, 0.09, 0.17, 0.09, 0, -0.06, 0.22, mats.solid(0xffe2a0, 0.3));
  lathe(g, iron, [[0.1, 0], [0.03, 0.08], [0, 0.1]], 0, 0.04, 0.22);
  box(g, 0.13, 0.015, 0.13, 0, -0.165, 0.22, iron);
  parent.add(g);
}

/** Rótulo, toldo y adornos. `high` va con la planta de encima; `low`, con la de abajo. */
export function dressFront(mats: Materials, def: BuildingDef, high: THREE.Object3D, low: THREE.Object3D, wall: number): void {
  const { front } = def.fit!;
  const { sign, awning, extras = [] } = front;
  const middle = def.x0 + def.w / 2;
  const iron = mats.solid(0x25272a, 0.55, 0.6);
  const edge = mats.solid(sign.trim, 0.45, 0.3);
  const board = mats.solid(sign.board, 0.6);
  const y = 2.86;

  const g = new THREE.Group();
  g.position.set(middle, y, wall);
  const w = Math.min(sign.form === 'iron' ? 2.6 : 4.4, def.w - 1.2);
  const h = w / 8;
  if (sign.form === 'band') {
    // Faja de lado a lado, con el filo encendido de su color.
    const full = def.w + 0.2;
    box(g, full, 0.62, 0.12, 0, 0, 0.06, board);
    for (const s of [-1, 1]) box(g, full + 0.04, 0.04, 0.16, 0, s * 0.31, 0.08, edge);
  } else if (sign.form === 'frame') {
    box(g, w + 0.14, h + 0.14, 0.1, 0, 0, 0.05, board);
    for (const s of [-1, 1]) {
      box(g, w + 0.24, 0.05, 0.15, 0, s * (h / 2 + 0.07), 0.075, edge);
      box(g, 0.05, h + 0.14, 0.15, s * (w / 2 + 0.09), 0, 0.075, edge);
    }
  } else {
    // Tabla colgada de una barra de forja con volutas.
    box(g, w + 0.5, 0.03, 0.03, 0, h / 2 + 0.2, 0.16, iron);
    for (const s of [-1, 1]) {
      box(g, 0.03, 0.03, 0.16, s * (w / 2 + 0.2), h / 2 + 0.2, 0.08, iron);
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16, Math.PI * 1.6), iron);
      curl.position.set(s * (w / 2 + 0.16), h / 2 + 0.1, 0.16);
      g.add(curl);
      box(g, 0.014, 0.16, 0.014, s * w * 0.38, h / 2 + 0.12, 0.16, iron);
    }
    box(g, w + 0.08, h + 0.1, 0.05, 0, 0, 0.16, board);
  }
  const face = localBoard(def.name!, lookOfSign(front), w, h);
  if (face) {
    face.position.z = sign.form === 'band' ? 0.124 : sign.form === 'frame' ? 0.104 : 0.189;
    g.add(face);
  }
  high.add(g);
  if (front.blade && isShop(def.kind)) {
    const blade = bladeSign(mats, def.kind, 0.62, [sign.board, sign.trim]);
    blade.position.set(def.x0 + def.w - 0.2, 3.62, wall);
    high.add(blade);
  }

  if (awning) {
    const cloths = awning.colors.map((c) => mats.cloth(c));
    const spans = awning.over === 'all' ? [{ a: 0.3, b: def.w - 0.3 }] : shopWindows(def).map(({ a, b }) => ({ a: a - 0.15, b: b + 0.15 }));
    const slab = (mat: THREE.Material, x: number, sw: number, sy: number, z: number, sh: number, sd: number, tilt = 0): void => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), mat);
      mesh.position.set(def.x0 + x, sy, wall + z);
      mesh.rotation.x = tilt;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      high.add(mesh);
    };
    for (const { a, b } of spans) {
      const count = awning.kind === 'stripes' ? Math.round((b - a) / 0.3) : 1;
      for (let i = 0; i < count; i += 1) {
        const sw = (b - a) / count;
        const x = a + (i + 0.5) * sw;
        const mat = cloths[i % cloths.length]!;
        if (awning.kind === 'round') {
          // Capota: cuatro paños en arco.
          for (let k = 0; k < 4; k += 1) {
            const mid = ((k + 0.5) * Math.PI) / 8;
            slab(mat, x, sw, 1.96 + Math.cos(mid) * 0.5, 0.02 + Math.sin(mid) * 0.72, 0.025, 0.28, 0.12 + mid * 0.95);
          }
          slab(mat, x, sw, 1.9, 0.74, 0.14, 0.02);
        } else {
          slab(mat, x, sw, 2.26, 0.55, 0.025, 1.15, 0.27);
          slab(mat, x, sw, 2.02, 1.1, 0.17, 0.02);
        }
      }
      if (awning.kind === 'round') for (const x of [a, b]) {
        const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.5, 12, 0, Math.PI / 2), cloths[0]!);
        cheek.scale.x = 1.44;
        cheek.rotation.y = x === a ? -Math.PI / 2 : Math.PI / 2;
        // El cuarto de círculo se abre hacia la calle en los dos costados.
        if (x === b) cheek.scale.x = -1.44;
        cheek.position.set(def.x0 + x, 1.96, wall + 0.02);
        high.add(cheek);
      }
    }
  }

  const door = def.x0 + doorOf(def);
  if (extras.includes('lanterns')) {
    if (awning?.over === 'all') for (const x of [def.x0 + 0.1, def.x0 + def.w - 0.1]) lantern(mats, high, x, 2.9, wall);
    else for (const x of [door - 0.36, door + DOOR_WIDTH + 0.36]) lantern(mats, high, x, 1.95, wall);
  }
  if (extras.includes('menu')) {
    // La carta, en su marco junto a la puerta.
    const x = door + DOOR_WIDTH + 0.36;
    const frame = new THREE.Group();
    frame.position.set(x, 1.3, wall);
    box(frame, 0.3, 0.5, 0.04, 0, 0, 0.03, mats.timber(front.joinery));
    box(frame, 0.25, 0.44, 0.01, 0, 0, 0.052, mats.solid(0x22302a, 0.9));
    for (let i = 0; i < 6; i += 1) box(frame, 0.12 + ((i * 5) % 3) * 0.03, 0.012, 0.006, -0.03, 0.15 - i * 0.055, 0.059, mats.solid(i ? 0xe9e2d0 : 0xf0c650, 0.9));
    low.add(frame);
  }
  for (const { x, kind, w: wide } of standSpots(def)) {
    const at = new THREE.Group();
    at.position.set(x, 0, wall + 0.06 + STAND / 2);
    if (kind === 'barrels') {
      const wood = mats.timber(0x7a4d2c);
      lathe(at, wood, [[0, 0], [0.19, 0], [0.235, 0.3], [0.235, 0.6], [0.19, 0.9], [0, 0.9]], 0, 0, 0);
      for (const [k, r] of [[0.12, 0.215], [0.45, 0.245], [0.78, 0.215]] as const) lathe(at, iron, [[r, 0], [r, 0.05]], 0, k, 0);
    } else if (kind === 'planters') {
      box(at, wide, 0.42, STAND - 0.04, 0, 0.21, 0, mats.solid(front.joinery, 0.6));
      for (const s of [-0.24, 0.24]) {
        const bush = new THREE.Group();
        bush.position.set(s, 0.16, 0);
        buildPlant(bush, mats);
        at.add(bush);
      }
    } else buildPlant(at, mats);
    low.add(at);
  }
}
