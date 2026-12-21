import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './style.css';
import { CAMERA, FLOOR_M } from './config';
import { IsoCamera } from './render/camera';
import { Materials } from './render/materials';
import { World, SPAWN } from './world/world';
import { Player } from './player/player';
import { Inventory, type ItemDef } from './game/inventory';
import { Market, Wallet } from './game/economy';
import { CrimeTracker } from './game/crime';
import { NpcManager } from './game/npc';
import { NpcView } from './game/npcView';
import { footCollisionWorld, Vehicle } from './game/vehicle';

const mount = document.getElementById('viewport');
if (!mount) throw new Error('Falta #viewport en index.html');
const viewport: HTMLElement = mount;

function element(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Falta #${id} en index.html`);
  return node;
}

const hud = {
  fps: element('hud-fps'),
  cell: element('hud-cell'),
  building: element('hud-building'),
  floor: element('hud-floor'),
  cut: element('hud-cut'),
  height: element('hud-height'),
  weight: element('hud-weight'),
  items: element('hud-items'),
  money: element('hud-money'),
  wanted: element('hud-wanted'),
  action: element('hud-action'),
};
const tradeDialog = element('trade-dialog');
const tradeBuy = element('trade-buy');
const tradeSell = element('trade-sell');
const tradeMessage = element('trade-message');

// ------------------------------------------------------------------ renderer

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x171b20);

const iso = new IsoCamera();
iso.resize(window.innerWidth, window.innerHeight);

// -------------------------------------------------------------------- luces

const hemi = new THREE.HemisphereLight(0x9fb6cc, 0x2a2622, 1.15);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffe2b8, 2.4);
sun.position.set(14, 24, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
const shadowSpan = 14;
const shadowTexel = (shadowSpan * 2) / 1024;
sun.shadow.camera.left = -shadowSpan;
sun.shadow.camera.right = shadowSpan;
sun.shadow.camera.top = shadowSpan;
sun.shadow.camera.bottom = -shadowSpan;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 70;
scene.add(sun);
scene.add(sun.target);

scene.add(new THREE.AmbientLight(0x8899aa, 0.25));

// ------------------------------------------------------------------ escena

const mats = new Materials();
const world = new World(mats);
scene.add(world.root);

const player = new Player(mats);
player.reset(SPAWN.x, SPAWN.z);
scene.add(player.root);
new GLTFLoader().load(
  `${import.meta.env.BASE_URL}models/survivor.glb?v=pixel-survivor-17`,
  ({ scene: character }) => player.attachModel(character, mats),
  undefined,
  (error) => console.error('No se pudo cargar el personaje de Blender:', error),
);
const vehicle = new Vehicle(mats);
scene.add(vehicle.root);
const footWorld = footCollisionWorld(world, vehicle);

// ------------------------------------------------------------ sistemas juego

const LOOT_ITEMS: readonly ItemDef[] = [
  { id: 'canned_food', name: 'Conserva', weightKg: 0.4, baseValue: 10, stackable: true, category: 'supply' },
  { id: 'copper_wire', name: 'Cobre', weightKg: 0.8, baseValue: 18, stackable: true, category: 'loot' },
  { id: 'medkit', name: 'Botiquín', weightKg: 1.1, baseValue: 30, stackable: true, category: 'supply' },
];
const inventory = new Inventory(20);
const wallet = new Wallet(50);
const market = new Market();
const crime = new CrimeTracker();
const npcs = new NpcManager();
npcs.syncPopulation(world.npcSpawns);
const npcView = new NpcView(mats);
scene.add(npcView.root);
const lootedRooms = new Set<string>();
let attackReadyAt = 0;

function renderTrade(): void {
  tradeBuy.replaceChildren();
  tradeSell.replaceChildren();
  for (const item of LOOT_ITEMS) {
    const row = document.createElement('div');
    row.className = 'trade-row';
    const label = document.createElement('span');
    label.textContent = `${item.name} · $${market.buyPrice(item)}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Comprar';
    button.disabled = !wallet.canAfford(market.buyPrice(item)) || !inventory.canAdd(item);
    button.addEventListener('click', () => {
      const success = market.buy(wallet, inventory, item);
      tradeMessage.textContent = success ? `Compraste ${item.name}.` : 'No tienes dinero o espacio suficiente.';
      renderTrade();
    });
    row.append(label, button);
    tradeBuy.append(row);
  }
  const slots = inventory.items();
  if (slots.length === 0) tradeSell.textContent = 'No tienes objetos para vender.';
  for (const slot of slots) {
    const row = document.createElement('div');
    row.className = 'trade-row';
    const label = document.createElement('span');
    label.textContent = `${slot.item.name} ×${slot.qty} · $${market.sellPrice(slot.item)}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Vender 1';
    button.addEventListener('click', () => {
      if (market.sell(wallet, inventory, slot.item, 1)) tradeMessage.textContent = `Vendiste ${slot.item.name}.`;
      renderTrade();
    });
    row.append(label, button);
    tradeSell.append(row);
  }
}

function openTrade(): void {
  tradeMessage.textContent = 'Compra suministros o vende lo que llevas.';
  renderTrade();
  tradeDialog.hidden = false;
  keys.clear();
}

function closeTrade(): void {
  tradeDialog.hidden = true;
  keys.clear();
}

element('trade-close').addEventListener('click', closeTrade);
tradeDialog.addEventListener('click', (event) => { if (event.target === tradeDialog) closeTrade(); });

function interact(): void {
  if (vehicle.occupied) return;
  if (!tradeDialog.hidden) return;
  const px = player.position.x;
  const pz = player.position.z;
  const building = world.buildingAt(px, pz);
  if (building) {
    const key = `${building.def.id}:${player.floor}`;
    if (lootedRooms.has(key)) return;
    const item = LOOT_ITEMS[(building.def.id + player.floor) % LOOT_ITEMS.length]!;
    if (!inventory.add(item, 1)) return;
    lootedRooms.add(key);

    // Si hay algún NPC cerca en la calle, puede dar la voz de alarma.
    let witnesses = 0;
    for (const a of npcs.agents) {
      if (!a.active || !a.alive) continue;
      if (Math.hypot(a.x - px, a.z - pz) < 12) witnesses += 1;
    }
    if (witnesses > 0) {
      crime.report('theft', witnesses, px, pz, performance.now() / 1000);
      npcs.alertNear(px, pz, 12, 'flee');
    }
    return;
  }

  // En la calle, E abre comercio si hay un civil cercano.
  const nearMerchant = npcs.agents.some((a) => a.active && a.alive && a.role === 'civilian' && Math.hypot(a.x - px, a.z - pz) < 2.6);
  if (nearMerchant) openTrade();
}

function attack(): void {
  if (vehicle.occupied || !tradeDialog.hidden) return;
  const now = performance.now();
  if (now < attackReadyAt) return;
  attackReadyAt = now + 650;
  player.attack();
  const px = player.position.x;
  const pz = player.position.z;
  const target = npcs.damageNearest(px, pz, 1.8, 35);
  if (!target) return;
  const witnesses = npcs.agents.filter(
    (agent) => agent.active && agent.alive && Math.hypot(agent.x - px, agent.z - pz) < 12,
  ).length;
  crime.report('assault', witnesses, px, pz, now / 1000);
  npcs.alertNear(px, pz, 12, 'flee');
}

function toggleVehicle(): void {
  if (vehicle.occupied) {
    const exit = vehicle.exit(world);
    if (!exit) return;
    player.reset(exit.x, exit.z);
    player.root.visible = true;
    return;
  }
  if (vehicle.enter(player.position.x, player.position.z)) player.root.visible = false;
}

// ------------------------------------------------------------------- input

const keys = new Set<string>();
window.addEventListener('keydown', (event) => {
  keys.add(event.code);
  if (event.code === 'Escape' && !tradeDialog.hidden) closeTrade();
  if (!tradeDialog.hidden) return;
  if (event.code === 'KeyR') resetPlayer();
  if (event.code === 'KeyE' && !event.repeat) interact();
  if (event.code === 'KeyF' && !event.repeat) {
    event.preventDefault();
    toggleVehicle();
  }
  if (event.code === 'KeyQ' && !event.repeat) attack();
  if (event.code === 'Space' && vehicle.occupied) event.preventDefault();
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
window.addEventListener('wheel', (event) => {
  iso.zoomBy(event.deltaY);
}, { passive: true });

function resetPlayer(): void {
  player.reset(SPAWN.x, SPAWN.z);
  iso.snapTo(new THREE.Vector3(SPAWN.x, 1, SPAWN.z));
}

// ------------------------------------------------------------------ basis

iso.camera.updateMatrixWorld(true);
const right = new THREE.Vector3().setFromMatrixColumn(iso.camera.matrixWorld, 0);
right.y = 0;
right.normalize();
const forward = new THREE.Vector3()
  .crossVectors(right, new THREE.Vector3(0, 1, 0))
  .normalize()
  .negate();
const basis = { forward, right };
const viewDir = new THREE.Vector3();
// Dirección hacia la cámara: es la que usan el corte y la silueta para saber
// si un muro se interpone entre el personaje y el observador.
iso.viewDirection(viewDir).negate();
const eye = new THREE.Vector3();
const cameraTarget = new THREE.Vector3();

// ------------------------------------------------------------------- bucle

const clock = { last: performance.now() };
let frames = 0;
let fps = 0;
let cuts = 0;
let hudAt = performance.now();
let viewW = window.innerWidth;
let viewH = window.innerHeight;
let drive: { x: number; z: number; run: boolean } | null = null;
let lastShadowX = Number.NaN;
let lastShadowY = Number.NaN;
let lastShadowZ = Number.NaN;
let lastCuts = -1;
let lastGhosts = -1;

iso.snapTo(new THREE.Vector3(player.position.x, 1, player.position.z));

function frame(): void {
  const now = performance.now();
  const dt = Math.min((now - clock.last) / 1000, 0.05);
  clock.last = now;
  step(dt, now);
  renderer.render(scene, iso.camera);
  requestAnimationFrame(frame);
}

function step(dt: number, now: number): void {
  world.updateWind(now / 1000);
  // El canvas manda: si la ventana cambia de tamaño sin disparar `resize`,
  // la frustum se recalcula igualmente (evita vistas "zoom" fantasma).
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  if (width !== viewW || height !== viewH) {
    viewW = width;
    viewH = height;
    renderer.setSize(width, height, false);
    iso.resize(width, height);
  }

  const input = drive ?? {
    x: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
    z: (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
    run: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  };
  if (vehicle.occupied) {
    vehicle.update(dt, {
      throttle: (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
      steer: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
      boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      brake: keys.has('Space'),
    }, world, npcs.agents);
    player.position.set(vehicle.x, 0, vehicle.z);
    player.root.position.copy(player.position);
  } else {
    player.update(dt, input, basis, footWorld);
  }
  const px = player.position.x;
  const pz = player.position.z;
  world.updateChunks(px, pz);
  npcs.syncPopulation(world.npcSpawns);
  const police = npcs.agents.filter((agent) => agent.active && agent.role === 'police');
  for (const officer of police) officer.behavior = crime.wantedLevel >= 2 ? 'chase' : 'patrol';
  npcs.update(dt, world, player.position.x, player.position.z);
  if (police.some((officer) => officer.behavior === 'chase' && Math.hypot(officer.x - px, officer.z - pz) < 0.9)) {
    wallet.spend(Math.min(wallet.balance, 25));
    crime.heat = 0;
    for (const officer of police) officer.behavior = 'patrol';
    resetPlayer();
  }
  npcView.sync(npcs.agents, dt);
  crime.decay(dt, 0.8);

  eye.set(px, player.position.y + 1.15, pz);
  const inside = world.contains(px, pz);
  cuts = world.updateCutaway(px, pz, player.floor, eye, viewDir);
  player.setSilhouette(false);

  cameraTarget.set(px, player.position.y + 1.0, pz);
  iso.follow(cameraTarget, dt);

  const sx = Math.round(px / shadowTexel) * shadowTexel;
  const sz = Math.round(pz / shadowTexel) * shadowTexel;
  sun.position.set(sx + 14, 24, sz + 10);
  sun.target.position.set(sx, 0, sz);

  const npcInShadow = npcs.agents.some(
    (a) => a.active && Math.abs(a.x - sx) <= shadowSpan + 2 && Math.abs(a.z - sz) <= shadowSpan + 2,
  );

  if (
    npcInShadow ||
    sx !== lastShadowX ||
    sz !== lastShadowZ ||
    Math.abs(player.position.y - lastShadowY) > 0.01 ||
    cuts !== lastCuts ||
    world.ghostIds.length !== lastGhosts
  ) {
    lastShadowX = sx;
    lastShadowY = player.position.y;
    lastShadowZ = sz;
    lastCuts = cuts;
    lastGhosts = world.ghostIds.length;
    renderer.shadowMap.needsUpdate = true;
  }

  frames += 1;
  if (now - hudAt > 250) {
    fps = frames / ((now - hudAt) / 1000);
    hudAt = now;
    frames = 0;
    updateHud(inside);
  }
}

function updateHud(inside: boolean): void {
  const maxFloor = world.maxFloorAt(player.position.x, player.position.z);
  hud.fps.textContent = fps.toFixed(1);
  hud.cell.textContent = `${player.position.x.toFixed(1)}, ${player.position.z.toFixed(1)}`;
  hud.building.textContent = inside
    ? (world.buildingAt(player.position.x, player.position.z)?.def.id ?? '—').toString()
    : 'calle';
  hud.floor.textContent = `${Math.min(player.floor + 1, maxFloor)} / ${maxFloor}`;
  hud.cut.textContent = inside ? (cuts > 0 ? `sí (${cuts})` : 'no') : 'fuera';
  hud.height.textContent = `${player.position.y.toFixed(2)} m`;
  hud.weight.textContent = `${inventory.totalWeight().toFixed(1)} / ${inventory.maxWeightKg} kg`;
  const list = inventory.items().map((s) => `${s.item.name} ×${s.qty}`);
  hud.items.textContent = list.length > 0 ? list.join(', ') : 'vacío';
  hud.money.textContent = `$${wallet.balance}`;
  hud.wanted.textContent = `${crime.wantedLevel}`;
  hud.action.textContent = vehicle.occupied
    ? Math.abs(vehicle.speed) > 0.35 ? 'Espacio frenar · F salir' : 'F salir'
    : vehicle.canEnter(player.position.x, player.position.z) ? 'F entrar al coche'
    : npcs.agents.some((agent) => agent.active && agent.alive && Math.hypot(agent.x - player.position.x, agent.z - player.position.z) < 1.8)
      ? 'Q golpear'
      : '—';
}

// --------------------------------------------------------------- redimension

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  iso.resize(window.innerWidth, window.innerHeight);
});

// --------------------------------------------------------------- API de prueba

interface CtaApi {
  ready: boolean;
  teleport(x: number, z: number, floor?: number): void;
  project(x: number, y: number, z: number): [number, number];
  bench(frames?: number): number;
  advance(steps?: number, dtMs?: number): void;
  drive(x: number, z: number, steps?: number): void;
  setZoom(value: number): void;
  pick(sx: number, sy: number): Array<Record<string, unknown>>;
  state(): {
    x: number;
    z: number;
    y: number;
    floor: number;
    cuts: number;
    fps: number;
    zoom: number;
    building: number | null;
    ghosts: number[];
    cam: [number, number, number];
    frustum: [number, number];
    vehicle: { x: number; z: number; heading: number; speed: number; occupied: boolean };
  };
}

const api: CtaApi = {
  ready: true,
  teleport(x: number, z: number, floor = 0): void {
    player.reset(x, z);
    if (floor > 0) {
      player.position.y = floor * FLOOR_M + 0.04;
      player.floor = floor;
    }
    iso.snapTo(new THREE.Vector3(x, 1 + floor * FLOOR_M, z));
  },
  project(x: number, y: number, z: number): [number, number] {
    const v = new THREE.Vector3(x, y, z).project(iso.camera);
    return [(v.x * 0.5 + 0.5) * window.innerWidth, (-v.y * 0.5 + 0.5) * window.innerHeight];
  },
  bench(count = 8): number {
    const start = performance.now();
    for (let i = 0; i < count; i += 1) renderer.render(scene, iso.camera);
    return (performance.now() - start) / count;
  },
  advance(steps = 30, dtMs = 16.7): void {
    let t = performance.now();
    for (let i = 0; i < steps; i += 1) {
      t += dtMs;
      step(dtMs / 1000, t);
    }
    renderer.render(scene, iso.camera);
    // El reloj simulado de `advance` va por delante del real: refrescar el HUD
    // aquí y devolver el reloj a `performance.now()` para que el siguiente
    // fotograma real no herede un salto de tiempo ni un HUD atrasado.
    updateHud(world.contains(player.position.x, player.position.z));
    hudAt = performance.now();
    frames = 0;
    clock.last = hudAt;
  },
  drive(x: number, z: number, steps = 30): void {
    drive = { x, z, run: false };
    api.advance(steps, 16.7);
    drive = null;
  },
  setZoom(value: number): void {
    iso.setZoom(value);
    renderer.render(scene, iso.camera);
  },
  pick(sx: number, sy: number) {
    const ndc = new THREE.Vector2((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1);
    const caster = new THREE.Raycaster();
    caster.setFromCamera(ndc, iso.camera);
    return caster.intersectObjects(scene.children, true).slice(0, 5).map((hit) => {
      const object = hit.object as THREE.Mesh;
      const geometry = object.geometry as THREE.BoxGeometry;
      let visible = true;
      let node: THREE.Object3D | null = object;
      while (node) {
        if (!node.visible) visible = false;
        node = node.parent;
      }
      return {
        parent: object.parent?.name ?? '',
        kind: object.parent?.parent?.name ?? '',
        visible,
        pos: [object.position.x, object.position.y, object.position.z].map((v) => +v.toFixed(2)),
        size: geometry.parameters
          ? [geometry.parameters.width ?? 0, geometry.parameters.height ?? 0, geometry.parameters.depth ?? 0].map(
              (v: number) => +v.toFixed(2),
            )
          : null,
        dist: +hit.distance.toFixed(2),
      };
    });
  },
  state() {
    return {
      x: player.position.x,
      z: player.position.z,
      y: player.position.y,
      floor: player.floor,
      cuts,
      fps,
      zoom: iso.camera.zoom,
      building: world.buildingAt(player.position.x, player.position.z)?.def.id ?? null,
      ghosts: world.ghostIds,
      cam: [iso.camera.position.x, iso.camera.position.y, iso.camera.position.z],
      frustum: [iso.camera.left, iso.camera.right],
      vehicle: {
        x: vehicle.x,
        z: vehicle.z,
        heading: vehicle.heading,
        speed: vehicle.speed,
        occupied: vehicle.occupied,
      },
    };
  },
};
(window as unknown as { __cta: CtaApi }).__cta = api;

requestAnimationFrame(frame);
void CAMERA;
