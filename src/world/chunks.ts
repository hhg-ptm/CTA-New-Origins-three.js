import * as THREE from 'three';
import { mulberry32, pick } from '../core/rng';
import type { Materials } from '../render/materials';
import { Building, type BuildingDef } from './building';

export const CHUNK_W = 44;
export const CHUNK_D = 32;
export const CHUNK_ORIGIN_X = -22;
export const CHUNK_ORIGIN_Z = -25;

const PALETTE = [0xe2c6a6, 0xd9d3c6, 0xcdd3cc, 0xe3cfc0, 0xd8c9a6, 0xc9c6bd, 0xd2cabb, 0xc6cbc4] as const;

export interface WorldChunk {
  key: string;
  cx: number;
  cz: number;
  root: THREE.Group;
  buildings: Building[];
  npcs: ChunkNpcSpawn[];
  obstacles: WorldObstacle[];
}

export interface WorldObstacle { x0: number; x1: number; z0: number; z1: number }

export interface ChunkNpcSpawn {
  id: number;
  role: 'civilian' | 'police';
  waypoints: { x: number; z: number }[];
  speed: number;
}

export function chunkCoordsAt(x: number, z: number): { cx: number; cz: number } {
  return {
    cx: Math.floor((x - CHUNK_ORIGIN_X) / CHUNK_W),
    cz: Math.floor((z - CHUNK_ORIGIN_Z) / CHUNK_D),
  };
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

/**
 * Construye un chunk determinista de 44×32 m. El chunk (0, 0) conserva el
 * barrio de prueba original para mantener coordenadas, spawn y tests.
 */
export function buildChunk(
  cx: number,
  cz: number,
  mats: Materials,
  starterDefs?: { front: readonly BuildingDef[]; back: readonly BuildingDef[] },
): WorldChunk {
  const key = chunkKey(cx, cz);
  const root = new THREE.Group();
  root.name = `chunk-${key}`;

  const x0 = CHUNK_ORIGIN_X + cx * CHUNK_W;
  const z0 = CHUNK_ORIGIN_Z + cz * CHUNK_D;

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(CHUNK_W, CHUNK_D), mats.asphalt);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(x0 + CHUNK_W / 2, -0.05, z0 + CHUNK_D / 2);
  ground.receiveShadow = true;
  root.add(ground);

  // Aceras de la calle principal del bloque.
  const sidewalkZNorth0 = z0 + 19.7;
  const sidewalkZNorth1 = z0 + 20.9;
  const sidewalkZSouth0 = z0 + 27.9;
  const sidewalkZSouth1 = z0 + 29.1;
  addSidewalk(root, mats, x0 + 1, x0 + CHUNK_W - 1, sidewalkZNorth0, sidewalkZNorth1);
  addSidewalk(root, mats, x0 + 1, x0 + CHUNK_W - 1, sidewalkZSouth0, sidewalkZSouth1);

  const buildings: Building[] = [];
  const npcs: ChunkNpcSpawn[] = [];
  const obstacles: WorldObstacle[] = [];
  if (cx === 0 && cz === 0 && starterDefs) {
    for (const def of [...starterDefs.front, ...starterDefs.back]) {
      const building = new Building(mats, def);
      buildings.push(building);
      root.add(building.root);
    }
    addStarterProps(root, mats, obstacles);
    npcs.push(
      { id: 1, role: 'civilian', speed: 1.5, waypoints: [{ x: -12, z: -2.8 }, { x: 12, z: -2.8 }] },
      { id: 2, role: 'civilian', speed: 1.4, waypoints: [{ x: 10, z: 1.8 }, { x: -10, z: 1.8 }] },
      { id: 3, role: 'police', speed: 1.8, waypoints: [{ x: -16, z: -0.4 }, { x: 16, z: -0.4 }] },
    );
  } else {
    const seed = ((cx * 73856093) ^ (cz * 19349663)) >>> 0;
    const rnd = mulberry32(seed || 1);
    const baseId = 1000 + ((cx + 100) * 200 + (cz + 100)) * 20;

    // Hilera delantera (mirando a +Z hacia la calle del bloque).
    let cursorX = x0 + 4.5;
    let idx = 0;
    while (cursorX + 6.5 < x0 + CHUNK_W - 3.5) {
      const w = 5.5 + Math.floor(rnd() * 3) * 0.5;
      const d = 6.2 + Math.floor(rnd() * 2) * 0.5;
      const floors = rnd() < 0.38 ? 3 : 2;
      const def: BuildingDef = {
        id: baseId + idx,
        x0: cursorX,
        z0: z0 + 19.8 - d,
        w,
        d,
        floors,
        doorSide: 'zmax',
        tint: pick(rnd, PALETTE),
      };
      const building = new Building(mats, def);
      buildings.push(building);
      root.add(building.root);
      cursorX += w + (rnd() < 0.3 ? 1.2 : 0.5);
      idx += 1;
    }

    // Hilera trasera del bloque.
    cursorX = x0 + 5;
    while (cursorX + 8 < x0 + CHUNK_W - 4) {
      const w = 7 + Math.floor(rnd() * 3);
      const d = 6.8;
      const floors = rnd() < 0.65 ? 3 : 2;
      const def: BuildingDef = {
        id: baseId + 10 + idx,
        x0: cursorX,
        z0: z0 + 3,
        w,
        d,
        floors,
        doorSide: 'zmax',
        tint: pick(rnd, PALETTE),
      };
      const building = new Building(mats, def);
      buildings.push(building);
      root.add(building.root);
      cursorX += w + 1.4;
      idx += 1;
    }

    addBlockProps(root, mats, x0, z0, rnd);
    const npcRnd = mulberry32((seed ^ 0x6d2b79f5) || 1);
    const idBase = 10_000 + ((cx + 1000) * 2001 + (cz + 1000)) * 3;
    const west = x0 + 5.5;
    const east = x0 + CHUNK_W - 5.5;
    for (let i = 0; i < 2; i += 1) {
      const laneZ = z0 + 22.2 + i * 4;
      const reverse = npcRnd() < 0.5;
      const a = west + npcRnd() * 4;
      const b = east - npcRnd() * 4;
      npcs.push({
        id: idBase + i,
        role: 'civilian',
        speed: 1.25 + npcRnd() * 0.45,
        waypoints: reverse ? [{ x: b, z: laneZ }, { x: a, z: laneZ }] : [{ x: a, z: laneZ }, { x: b, z: laneZ }],
      });
    }
    const policeZ = z0 + 24.2;
    npcs.push({
      id: idBase + 2,
      role: 'police',
      speed: 1.65,
      waypoints: [{ x: west, z: policeZ }, { x: east, z: policeZ }],
    });
  }

  return { key, cx, cz, root, buildings, npcs, obstacles };
}

function addSidewalk(
  root: THREE.Group,
  mats: Materials,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
): void {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(x1 - x0, 0.14, z1 - z0),
    mats.surface('concrete', Math.round((x1 - x0) / 4), 1),
  );
  mesh.position.set((x0 + x1) / 2, -0.07, (z0 + z1) / 2);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  root.add(mesh);
}

function propBox(
  root: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
): void {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
}

function addBlockProps(
  root: THREE.Group,
  mats: Materials,
  x0: number,
  z0: number,
  rnd: () => number,
): void {
  const metal = mats.surface('metal', 1, 1);
  const plaster = mats.surface('plaster', 1, 1);
  const wood = mats.surface('wood', 1, 1);

  addStreetTree(root, mats, x0 + 3.2, z0 + 28.5, 0.9);
  addStreetTree(root, mats, x0 + CHUNK_W - 3.2, z0 + 28.5, 1.05);
  addGrassVerge(root, mats, x0 + CHUNK_W / 2, z0 + 30.7, rnd);

  for (let x = x0 + 6; x < x0 + CHUNK_W - 5; x += 8) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.1, 8), metal);
    pole.position.set(x, 2.05, z0 + 20.75);
    pole.castShadow = true;
    root.add(pole);
    propBox(root, 0.9, 0.1, 0.1, x + 0.45, 4.05, z0 + 20.75, metal);
    propBox(root, 0.36, 0.14, 0.28, x + 0.85, 3.97, z0 + 20.75, plaster);
  }

  for (let x = x0 + 9; x < x0 + CHUNK_W - 6; x += 11) {
    if (rnd() < 0.35) continue;
    propBox(root, 1.8, 0.1, 0.45, x, 0.45, z0 + 28.4, wood);
    propBox(root, 1.8, 0.42, 0.08, x, 0.66, z0 + 28.62, wood);
    propBox(root, 0.12, 0.45, 0.4, x - 0.78, 0.22, z0 + 28.4, metal);
    propBox(root, 0.12, 0.45, 0.4, x + 0.78, 0.22, z0 + 28.4, metal);
  }
}

function addStarterProps(root: THREE.Group, mats: Materials, obstacles: WorldObstacle[]): void {
  const metal = mats.surface('metal', 1, 1);
  const plaster = mats.surface('plaster', 1, 1);
  const concrete = mats.surface('concrete', 1, 1);
  const wood = mats.surface('wood', 1, 1);

  addStreetTree(root, mats, -18.5, 3.35, 0.9);
  addStreetTree(root, mats, 18.5, 3.35, 1.05);
  addStarterParking(root, mats, obstacles);

  // Farolas a lo largo de la acera norte.
  for (const x of [-13.5, -6.5, 0.5, 7.5, 14.5]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.1, 10), metal);
    pole.position.set(x, 2.05, -4.25);
    pole.castShadow = true;
    root.add(pole);
    propBox(root, 0.9, 0.1, 0.1, x + 0.45, 4.05, -4.25, metal);
    propBox(root, 0.36, 0.14, 0.28, x + 0.85, 3.97, -4.25, plaster);
  }

  // Bancos en la acera sur.
  for (const x of [-10, -1.5, 8.5]) {
    propBox(root, 1.8, 0.1, 0.45, x, 0.45, 3.4, wood);
    propBox(root, 1.8, 0.42, 0.08, x, 0.66, 3.62, wood);
    propBox(root, 0.12, 0.45, 0.4, x - 0.78, 0.22, 3.4, metal);
    propBox(root, 0.12, 0.45, 0.4, x + 0.78, 0.22, 3.4, metal);
  }

  // Contenedores junto a los portales.
  propBox(root, 0.62, 0.92, 0.62, -12.4, 0.46, -4.35, metal);
  propBox(root, 0.62, 0.92, 0.62, -11.65, 0.46, -4.35, concrete);
  propBox(root, 0.62, 0.92, 0.62, 5.6, 0.46, -4.35, metal);

  // Jardineras.
  for (const x of [-4.6, 11.2]) {
    propBox(root, 1.1, 0.5, 0.6, x, 0.25, 3.35, concrete);
    propBox(root, 0.95, 0.5, 0.45, x, 0.7, 3.35, plaster);
  }

  // Alcantarillas.
  propBox(root, 0.6, 0.06, 0.6, -6.2, 0.0, -0.6, metal);
  propBox(root, 0.6, 0.06, 0.6, 6.8, 0.0, 1.2, metal);
}

/** Área de aparcamiento de prueba con pintura desgastada y plazas amplias. */
function addStarterParking(root: THREE.Group, mats: Materials, obstacles: WorldObstacle[]): void {
  const lot = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 10),
    mats.asphalt,
  );
  lot.rotation.x = -Math.PI / 2;
  lot.position.set(0, -0.047, 10.8);
  lot.receiveShadow = true;
  root.add(lot);

  const paint = mats.solid(0xc8c2ad, 0.95);
  const stripe = (w: number, d: number, x: number, z: number): void => {
    const mark = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), paint);
    mark.position.set(x, -0.038, z);
    mark.receiveShadow = true;
    root.add(mark);
  };

  // Dos hileras de cuatro plazas, separadas por un pasillo de circulación.
  const bayWidth = 3.4;
  const startX = -13.6;
  for (let i = 0; i <= 8; i += 1) {
    const x = startX + i * bayWidth;
    stripe(0.055, 4.1, x, 8.25);
    stripe(0.055, 4.1, x, 13.35);
  }
  stripe(27.2, 0.055, 0, 6.2);
  stripe(27.2, 0.055, 0, 10.3);
  stripe(27.2, 0.055, 0, 15.4);
  addParkedCar(root, mats, 0, 8.25);
  obstacles.push({ x0: -1.05, x1: 1.05, z0: 6.05, z1: 10.45 });
}

function addParkedCar(root: THREE.Group, mats: Materials, x: number, z: number): void {
  const car = new THREE.Group();
  car.name = 'parked-compact-car';
  car.position.set(x, 0, z);
  const paint = mats.solid(0x687a78, 0.42, 0.18);
  const trim = mats.solid(0x252a2d, 0.72, 0.08);
  const lamp = mats.solid(0xe4d9b7, 0.3);
  const tail = mats.solid(0x8e3830, 0.4);
  const box = (w: number, h: number, d: number, px: number, py: number, pz: number, material: THREE.Material): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    car.add(mesh);
  };
  box(1.86, 0.48, 4.0, 0, 0.62, 0, paint);
  box(1.62, 0.52, 1.95, 0, 1.08, -0.12, paint);
  box(1.48, 0.34, 1.55, 0, 1.1, -0.1, mats.glass);
  box(1.88, 0.12, 0.14, 0, 0.49, 1.87, trim);
  box(1.88, 0.12, 0.14, 0, 0.49, -1.87, trim);
  for (const wx of [-0.94, 0.94]) for (const wz of [-1.25, 1.25]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 10), trim);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.34, wz);
    wheel.castShadow = true;
    car.add(wheel);
  }
  for (const hx of [-0.62, 0.62]) {
    box(0.32, 0.15, 0.035, hx, 0.73, 2.02, lamp);
    box(0.32, 0.15, 0.035, hx, 0.73, -2.02, tail);
  }
  root.add(car);
}

/** Árbol ornamental low-poly. La copa usa pocas piezas y materiales cacheados. */
function addStreetTree(root: THREE.Group, mats: Materials, x: number, z: number, scale: number): void {
  const tree = new THREE.Group();
  tree.name = 'wind-tree';
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.2, 1.55, 6),
    mats.solid(0x57412f, 0.96),
  );
  trunk.position.y = 0.78;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const foliage = mats.solid(0x536b42, 0.95);
  const crownPivot = new THREE.Group();
  crownPivot.name = 'wind-crown';
  crownPivot.position.y = 1.45;
  crownPivot.userData.windPhase = Math.abs(x * 13.7 + z * 5.3) % (Math.PI * 2);
  tree.add(crownPivot);
  for (const [px, py, pz, radius] of [
    [0, 0.6, 0, 0.83],
    [-0.38, 1.02, 0.08, 0.62],
    [0.4, 0.97, -0.06, 0.66],
    [0.02, 1.43, 0.02, 0.52],
  ]) {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 1), foliage);
    crown.position.set(px, py, pz);
    // La copa oscila; mantenerla fuera del shadow map evita que sus sombras
    // queden desfasadas entre las actualizaciones discretas del sol.
    crown.castShadow = false;
    crown.receiveShadow = true;
    crownPivot.add(crown);
  }
  root.add(tree);
}

/** Bordes de césped roto con arbustos bajos, inspirados en la referencia visual. */
function addGrassVerge(root: THREE.Group, mats: Materials, x: number, z: number, rnd: () => number): void {
  const shape = new THREE.Shape();
  shape.moveTo(-2.2, -0.5);
  shape.lineTo(-1.65, -0.72);
  shape.lineTo(-0.9, -0.62);
  shape.lineTo(-0.2, -0.78);
  shape.lineTo(0.65, -0.56);
  shape.lineTo(1.45, -0.72);
  shape.lineTo(2.15, -0.42);
  shape.lineTo(1.95, 0.38);
  shape.lineTo(1.1, 0.62);
  shape.lineTo(0.15, 0.5);
  shape.lineTo(-0.7, 0.7);
  shape.lineTo(-1.6, 0.46);
  shape.closePath();
  const patch = new THREE.Mesh(new THREE.ShapeGeometry(shape), mats.surface('grass', 1, 1));
  patch.rotation.x = -Math.PI / 2;
  patch.position.set(x, 0.012, z);
  patch.receiveShadow = true;
  root.add(patch);

  const shrubMat = mats.solid(0x59683c, 0.98);
  const shrubLight = mats.solid(0x71814b, 0.98);
  const count = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < count; i += 1) {
    const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22 + rnd() * 0.16, 1), i % 2 ? shrubMat : shrubLight);
    shrub.position.set(x + (rnd() - 0.5) * 3.6, 0.18, z + (rnd() - 0.5) * 0.7);
    shrub.scale.y = 0.72 + rnd() * 0.45;
    shrub.castShadow = true;
    shrub.receiveShadow = true;
    root.add(shrub);
  }
}
