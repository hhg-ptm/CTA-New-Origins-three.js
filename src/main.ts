import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './style.css';
import { CAMERA, FLOOR_M } from './config';
import { IsoCamera } from './render/camera';
import { DayNight } from './render/daynight';
import { LAMP_X, lampGlow } from './world/scenery';
import { createSky } from './render/sky';
import { Viewmodel } from './render/viewmodel';
import { Viewpoint } from './render/viewpoint';
import { Materials } from './render/materials';
import { World, SPAWN } from './world/world';
import { Player } from './player/player';
import { Inventory, type ItemDef } from './game/inventory';
import { Market, Wallet } from './game/economy';
import { CrimeTracker } from './game/crime';
import { NpcManager } from './game/npc';
import { NpcView } from './game/npcView';
import { footCollisionWorld, Vehicle } from './game/vehicle';
import {
  AMMO_CATALOG,
  Arsenal,
  SHOP_WEAPONS,
  WeaponRegistry,
  addIllegalWeapon,
  ammoById,
  ammoPackPrice,
  buyAmmoPack,
  buyShopWeapon,
  confiscateIllegalWeapons,
  findMeleeTarget,
  firstWallDistance,
  resolveShot,
  sellRegisteredWeapon,
  weaponById,
  type OwnedWeapon,
  type ShotOutcome,
  type WeaponDef,
} from './game/weapons';
import { createWeaponModel, createWeaponPickupModel } from './game/weaponView';
import { PICKUP_RADIUS } from './world/gunshop';
import type { ChunkPickupSpawn } from './world/chunks';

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
  weapon: element('hud-weapon'),
  ammo: element('hud-ammo'),
  action: element('hud-action'),
  toast: element('hud-toast'),
};
const tradeDialog = element('trade-dialog');
const tradeTitle = element('trade-title');
const tradeBuyTitle = element('trade-buy-title');
const tradeSellTitle = element('trade-sell-title');
const tradeBuy = element('trade-buy');
const tradeSell = element('trade-sell');
const tradeMessage = element('trade-message');
const reticle = element('reticle');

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

const view = new Viewpoint();
view.resize(window.innerWidth, window.innerHeight);
const viewmodel = new Viewmodel();
view.camera.add(viewmodel.root);
scene.add(view.camera);
const is3d = (): boolean => view.mode !== 'iso';
const activeCamera = (): THREE.Camera => (is3d() ? view.camera : iso.camera);
const SKY = new THREE.Color(0xd9bfa6);
const NIGHT = scene.background as THREE.Color;
const haze = new THREE.Fog(SKY, 25, 75);

function cycleView(): void {
  const mode = view.cycle();
  scene.background = is3d() ? SKY : NIGHT;
  scene.fog = is3d() ? haze : null;
  if (!is3d() && document.pointerLockElement) document.exitPointerLock();
  applyDaylight();
  renderer.shadowMap.needsUpdate = true;
  notify(mode === 'iso' ? 'Vista isométrica' : mode === 'third' ? 'Tercera persona (clic para capturar el ratón)' : 'Primera persona (clic para capturar el ratón)');
}

// -------------------------------------------------------------------- luces

const hemi = new THREE.HemisphereLight(0x9fb6cc, 0x2a2622, 1.15);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffe2b8, 2.4);
sun.position.set(-20, 14, 16);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
const shadowSpan = 22;
const shadowTexel = (shadowSpan * 2) / 2048;
sun.shadow.camera.left = -shadowSpan;
sun.shadow.camera.right = shadowSpan;
sun.shadow.camera.top = shadowSpan;
sun.shadow.camera.bottom = -shadowSpan;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 70;
scene.add(sun);
scene.add(sun.target);

const ambient = new THREE.AmbientLight(0x8899aa, 0.25);
scene.add(ambient);

const sky = createSky(SKY, sun.position);
sky.visible = false;
scene.add(sky);
// Reflejos suaves del cielo en metal y cristal.
const skyOnly = new THREE.Scene();
skyOnly.add(createSky(SKY, sun.position));
const skyReflection = new THREE.PMREMGenerator(renderer).fromScene(skyOnly).texture;

const cycle = new DayNight();
cycle.update(0);
// Las luces se crean una vez y solo cambian de intensidad, para no recompilar materiales.
const lampLights = LAMP_X.map((x) => {
  const light = new THREE.PointLight(0xffb45a, 0, 11, 1.4);
  light.position.set(x, 3.2, 3.6);
  scene.add(light);
  return light;
});
/** Luz de interior: sigue al jugador dentro de un edificio. */
const roomLight = new THREE.PointLight(0xffe3bd, 0, 11, 1);
scene.add(roomLight);
let indoorBlend = 0;

function applyDaylight(): void {
  sky.visible = is3d();
  sun.color.copy(cycle.sunColor);
  sun.intensity = cycle.sunPower;
  hemi.color.copy(cycle.hemiColor);
  hemi.groundColor.set(0x4a3b42);
  hemi.intensity = cycle.hemiPower;
  SKY.copy(cycle.sky);
  const uniforms = (sky.material as THREE.ShaderMaterial).uniforms;
  (uniforms.zenith!.value as THREE.Color).copy(cycle.zenith);
  (uniforms.sunDir!.value as THREE.Vector3).copy(cycle.sunOffset).normalize();
  renderer.toneMappingExposure = 1.08;
  scene.environment = is3d() ? skyReflection : null;
  scene.environmentIntensity = 0.3 * (1 - cycle.night * 0.8);
  lampGlow.emissiveIntensity = 0.15 + cycle.night * 2.6;
  for (const light of lampLights) light.intensity = cycle.night * 14;
}
applyDaylight();

let shadowClock = 0;
/** Avanza la hora e ilumina los interiores, que si no quedan a oscuras. */
function updateDayNight(dt: number, indoors: boolean, at: THREE.Vector3): void {
  cycle.update(dt);
  applyDaylight();
  indoorBlend += ((indoors ? 1 : 0) - indoorBlend) * (1 - Math.exp(-6 * dt));
  ambient.intensity = 0.25 + cycle.night * 0.15 + indoorBlend * 0.75;
  roomLight.position.set(at.x, at.y + 2.15, at.z);
  roomLight.intensity = indoorBlend * (5 + cycle.night * 4);
  sun.position.copy(sun.target.position).add(cycle.sunOffset);
  shadowClock += dt;
  if (shadowClock > 0.5) {
    shadowClock = 0;
    renderer.shadowMap.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ escena

const mats = new Materials();
const world = new World(mats);
scene.add(world.root);

const player = new Player(mats);
player.reset(SPAWN.x, SPAWN.z);
scene.add(player.root);
new GLTFLoader().load(
  `${import.meta.env.BASE_URL}models/survivor.glb?v=pixel-survivor-17`,
  ({ scene: character }) => {
    // Un poco de luz propia para que las figuras no se pierdan en la sombra.
    character.traverse((node) => {
      if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial) {
        node.material.emissive.set(0xffffff);
        node.material.emissiveMap = node.material.map;
        node.material.emissiveIntensity = 0.16;
      }
    });
    npcView.attachModel(character);
    player.attachModel(character, mats);
  },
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
const FREE_PUNCH = { damage: 18, range: 1.8, cooldownMs: 520 } as const;

const inventory = new Inventory(20);
// La armería es el primer destino útil: 180 $ alcanzan para pistola + munición.
const wallet = new Wallet(180);
const market = new Market();
const crime = new CrimeTracker();
const registry = new WeaponRegistry();
const arsenal = new Arsenal(registry);
const npcs = new NpcManager();
npcs.syncPopulation(world.npcSpawns);
const npcView = new NpcView(mats);
scene.add(npcView.root);
const lootedRooms = new Set<string>();
const pickedPickups = new Set<string>();
const pickupViews = new Map<string, THREE.Group>();
const pickupRoot = new THREE.Group();
pickupRoot.name = 'weapon-pickups';
scene.add(pickupRoot);

/** Boca del cañón en coordenadas locales de cada modelo de `weaponView`. */
const MUZZLE: Record<string, readonly [number, number]> = {
  knife: [0.3, 0.01],
  bat: [0.68, 0],
  pistol: [0.235, 0.022],
  pistol_unregistered: [0.235, 0.022],
  shotgun: [0.67, 0.045],
  smg: [0.45, 0.028],
};

// ------------------------------------------------------------- arma en mano

let shownWeaponId: string | null = null;

function syncEquippedWeapon(): void {
  const owned = arsenal.equipped(inventory);
  const id = owned?.weapon.id ?? null;
  if (id === shownWeaponId) return;
  shownWeaponId = id;
  if (!owned) {
    player.setWeapon(null);
    viewmodel.setWeapon(null);
    return;
  }
  const muzzle = MUZZLE[owned.weapon.id] ?? [0.25, 0.03];
  player.setWeapon(createWeaponModel(owned.weapon.id), muzzle[0], muzzle[1]);
  viewmodel.setWeapon(createWeaponModel(owned.weapon.id));
}

function selectWeaponSlot(index: number): void {
  if (vehicle.occupied || dialogOpen()) return;
  if (index < 0) {
    arsenal.holster();
    syncEquippedWeapon();
    notify('Guardas el arma.', 1400);
    return;
  }
  const target = arsenal.owned(inventory)[index];
  if (!target) return;
  if (arsenal.equippedId === target.weapon.id) {
    arsenal.holster();
    notify('Guardas el arma.', 1400);
  } else {
    arsenal.equip(inventory, target.weapon.id);
    notify(
      target.legal
        ? `Empuñas ${target.weapon.name} (${target.serial}).`
        : `Empuñas ${target.weapon.name} · sin licencia.`,
      1800,
    );
  }
  syncEquippedWeapon();
}

// ------------------------------------------------------------ mensajes HUD

let toastUntil = 0;

function notify(text: string, holdMs = 3200): void {
  hud.toast.textContent = text;
  hud.toast.hidden = false;
  toastUntil = performance.now() + holdMs;
}

// ------------------------------------------------------------------ puntería

const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const aimPoint = new THREE.Vector3();
const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, left: false, right: false };

/** Dirección (XZ) desde el jugador hasta el punto del plano de puntería bajo el cursor. */
function aimDirection(): { dx: number; dz: number } {
  if (is3d()) {
    // La mira está en el centro: se apunta a un punto lejano bajo ella, desde el personaje.
    const reach = view.distance + 12;
    return {
      dx: view.camera.position.x + view.forward.x * reach - player.position.x,
      dz: view.camera.position.z + view.forward.z * reach - player.position.z,
    };
  }
  pointerNdc.set((mouse.x / window.innerWidth) * 2 - 1, -(mouse.y / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointerNdc, iso.camera);
  aimPlane.constant = -(player.position.y + 0.95);
  const hit = raycaster.ray.intersectPlane(aimPlane, aimPoint);
  if (hit) {
    const dx = hit.x - player.position.x;
    const dz = hit.z - player.position.z;
    if (Math.hypot(dx, dz) > 0.35) return { dx, dz };
  }
  return { dx: player.facingX, dz: player.facingZ };
}

// ---------------------------------------------------------------- trazadoras

interface Tracer {
  mesh: THREE.Mesh;
  ttl: number;
}
const tracers: Tracer[] = [];
const tracerGeometry = new THREE.BoxGeometry(1, 1, 1);
const tracerMaterial = new THREE.MeshBasicMaterial({
  color: 0xffe08a,
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
});
const tracerStart = new THREE.Vector3();
const tracerEnd = new THREE.Vector3();

function spawnTracers(outcome: ShotOutcome): void {
  player.muzzleWorld(tracerStart);
  const startY = Math.max(tracerStart.y, player.position.y + 1.0);
  for (const pellet of outcome.pellets) {
    const ex = pellet.endX;
    const ez = pellet.endZ;
    const total = Math.hypot(ex - tracerStart.x, ez - tracerStart.z);
    if (total < 0.35) continue;
    const dx = (ex - tracerStart.x) / total;
    const dz = (ez - tracerStart.z) / total;
    const len = total - 0.3;
    const sx = tracerStart.x + dx * 0.3;
    const sz = tracerStart.z + dz * 0.3;
    const mesh = new THREE.Mesh(tracerGeometry, tracerMaterial);
    mesh.position.set(sx + dx * len * 0.5, startY, sz + dz * len * 0.5);
    tracerEnd.set(sx + dx * len, startY, sz + dz * len);
    mesh.lookAt(tracerEnd);
    mesh.scale.set(0.03, 0.03, len);
    mesh.frustumCulled = false;
    scene.add(mesh);
    tracers.push({ mesh, ttl: 0.085 });
  }
}

function updateTracers(dt: number): void {
  for (let i = tracers.length - 1; i >= 0; i -= 1) {
    const tracer = tracers[i]!;
    tracer.ttl -= dt;
    if (tracer.ttl <= 0) {
      scene.remove(tracer.mesh);
      tracers.splice(i, 1);
    }
  }
}

// ----------------------------------------------------------- armas en el suelo

function pickupVisual(spawn: ChunkPickupSpawn): THREE.Group {
  let group = pickupViews.get(spawn.id);
  if (!group) {
    group = createWeaponPickupModel(spawn.weaponId);
    group.position.set(spawn.x, spawn.floor * FLOOR_M, spawn.z);
    pickupRoot.add(group);
    pickupViews.set(spawn.id, group);
  }
  return group;
}

function syncPickups(): void {
  for (const spawn of world.weaponPickups) {
    const group = pickupVisual(spawn);
    group.visible = !pickedPickups.has(spawn.id);
  }
}

function pickupNear(): ChunkPickupSpawn | null {
  const px = player.position.x;
  const pz = player.position.z;
  for (const spawn of world.weaponPickups) {
    if (pickedPickups.has(spawn.id) || spawn.floor !== player.floor) continue;
    if (Math.hypot(px - spawn.x, pz - spawn.z) > PICKUP_RADIUS) continue;
    // Hay que estar dentro de la misma casa que el alijo, no en la calle.
    const home = world.buildingAt(spawn.x, spawn.z)?.def.id;
    const here = world.buildingAt(px, pz)?.def.id;
    if (home !== undefined && here !== home) continue;
    return spawn;
  }
  return null;
}

function takePickup(spawn: ChunkPickupSpawn): void {
  const weapon = weaponById(spawn.weaponId);
  if (!weapon) return;
  if (!addIllegalWeapon(inventory, weapon)) {
    notify('No puedes cargar con esa arma (peso o ya la tienes).');
    return;
  }
  pickedPickups.add(spawn.id);
  const group = pickupViews.get(spawn.id);
  if (group) group.visible = false;
  arsenal.equip(inventory, weapon.id);
  syncEquippedWeapon();
  notify(`${weapon.name}: sin registrar y sin licencia. Es ilegal llevarla a la vista.`, 4800);
}

// ------------------------------------------------------------ testigos y delito

function countWitnesses(px: number, pz: number, radius: number, floor: number): number {
  let count = 0;
  for (const agent of npcs.agents) {
    if (!agent.active || !agent.alive || agent.floor !== floor) continue;
    if (Math.hypot(agent.x - px, agent.z - pz) <= radius) count += 1;
  }
  return count;
}

function reportAssault(px: number, pz: number, atSec: number, radius = 12): void {
  const witnesses = countWitnesses(px, pz, radius, player.floor);
  if (witnesses <= 0) return;
  crime.report('assault', witnesses, px, pz, atSec);
  npcs.alertNear(px, pz, radius, 'flee');
}

/** Policías que ven al jugador: misma planta y sin muro entre medias. */
function policeWatching(px: number, pz: number, floor: number): number {
  let count = 0;
  for (const agent of npcs.agents) {
    if (!agent.active || !agent.alive || agent.role !== 'police' || agent.floor !== floor) continue;
    const dx = px - agent.x;
    const dz = pz - agent.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 10) continue;
    if (dist < 0.2) {
      count += 1;
      continue;
    }
    if (firstWallDistance(world, agent.x, agent.z, dx / dist, dz / dist, dist, floor) >= dist - 0.3) count += 1;
  }
  return count;
}

// ------------------------------------------------------------------- diálogos

type DialogMode = 'closed' | 'trade' | 'gunshop';
let dialogMode: DialogMode = 'closed';
let attackDelay = 0;
let illegalSeenTimer = 0;

function dialogOpen(): boolean {
  return dialogMode !== 'closed';
}

function tradeRow(
  label: string,
  detail: string,
  buttonText: string,
  disabled: boolean,
  onClick: () => void,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'trade-row';
  const info = document.createElement('span');
  info.className = 'trade-item';
  const title = document.createElement('b');
  title.textContent = label;
  const note = document.createElement('small');
  note.textContent = detail;
  info.append(title, note);
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = buttonText;
  button.disabled = disabled;
  button.addEventListener('click', onClick);
  row.append(info, button);
  return row;
}

function refreshHudNow(): void {
  updateHud(world.contains(player.position.x, player.position.z));
}

function renderTrade(): void {
  tradeTitle.textContent = 'Comercio';
  tradeBuyTitle.textContent = 'Comprar';
  tradeSellTitle.textContent = 'Vender';
  tradeBuy.replaceChildren();
  tradeSell.replaceChildren();
  for (const item of LOOT_ITEMS) {
    const price = market.buyPrice(item);
    const row = tradeRow(
      `${item.name} · $${price}`,
      `${item.weightKg} kg`,
      'Comprar',
      !wallet.canAfford(price) || !inventory.canAdd(item),
      () => {
        const success = market.buy(wallet, inventory, item);
        tradeMessage.textContent = success ? `Compraste ${item.name}.` : 'No tienes dinero o espacio suficiente.';
        renderTrade();
        refreshHudNow();
      },
    );
    row.dataset.buyItem = item.id;
    tradeBuy.append(row);
  }
  const slots = inventory.items();
  if (slots.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'trade-empty';
    empty.textContent = 'No tienes objetos para vender.';
    tradeSell.append(empty);
  }
  for (const slot of slots) {
    // Las armas solo pasan por el registro de la armería, nunca por el mercado callejero.
    if (slot.item.category === 'weapon') continue;
    const row = tradeRow(
      `${slot.item.name} ×${slot.qty} · $${market.sellPrice(slot.item)}`,
      slot.item.category === 'ammo' ? 'munición' : 'objeto',
      'Vender 1',
      false,
      () => {
        if (market.sell(wallet, inventory, slot.item, 1)) tradeMessage.textContent = `Vendiste ${slot.item.name}.`;
        renderTrade();
        refreshHudNow();
      },
    );
    row.dataset.sellItem = slot.item.id;
    tradeSell.append(row);
  }
}

function renderGunShop(): void {
  tradeTitle.textContent = 'Armería';
  tradeBuyTitle.textContent = 'Comprar';
  tradeSellTitle.textContent = 'Vender (solo con licencia)';
  tradeBuy.replaceChildren();
  tradeSell.replaceChildren();

  const note = document.createElement('p');
  note.className = 'trade-note';
  note.textContent = 'Cada arma comprada aquí se registra con su licencia. Las armas sin registrar no se compran ni se venden.';
  tradeBuy.append(note);

  for (const weapon of SHOP_WEAPONS) {
    const price = market.buyPrice(weapon);
    const owned = Boolean(inventory.slot(weapon.id));
    const detail = weapon.weaponType === 'firearm'
      ? `${weapon.damage} dmg${weapon.pellets > 1 ? ` ×${weapon.pellets} perdigones` : ''} · ${ammoById(weapon.ammoId)?.name ?? 'munición'}`
      : `${weapon.damage} dmg · cuerpo a cuerpo · alcance ${weapon.range} m`;
    const row = tradeRow(
      `${weapon.name} · $${price}`,
      owned ? `${detail} · ya la tienes` : detail,
      owned ? 'En tu inventario' : 'Comprar',
      owned || !wallet.canAfford(price) || !inventory.canAdd(weapon, 1),
      () => {
        const result = buyShopWeapon(wallet, inventory, market, registry, weapon, performance.now() / 1000);
        if (result.ok) {
          arsenal.equip(inventory, weapon.id);
          syncEquippedWeapon();
          tradeMessage.textContent = `Compraste ${weapon.name} · licencia ${result.serial}.`;
        } else {
          tradeMessage.textContent = result.reason === 'money'
            ? 'No tienes dinero suficiente.'
            : result.reason === 'weight'
              ? 'No puedes cargar con más peso.'
              : result.reason === 'owned'
                ? 'Ya tienes esa arma.'
                : 'Esa arma no está a la venta.';
        }
        renderGunShop();
        refreshHudNow();
      },
    );
    row.dataset.weapon = weapon.id;
    tradeBuy.append(row);
  }

  for (const ammo of AMMO_CATALOG) {
    const price = ammoPackPrice(ammo, market);
    const row = tradeRow(
      `${ammo.name} ×${ammo.packSize} · $${price}`,
      `Tienes ${inventory.count(ammo.id)}`,
      'Comprar',
      !wallet.canAfford(price) || !inventory.canAdd(ammo, ammo.packSize),
      () => {
        tradeMessage.textContent = buyAmmoPack(wallet, inventory, market, ammo)
          ? `Compraste ${ammo.name} ×${ammo.packSize}.`
          : 'No tienes dinero o espacio suficiente.';
        renderGunShop();
        refreshHudNow();
      },
    );
    row.dataset.ammo = ammo.id;
    tradeBuy.append(row);
  }

  const weapons = inventory.items().filter((slot) => slot.item.category === 'weapon');
  if (weapons.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'trade-empty';
    empty.textContent = 'No llevas armas.';
    tradeSell.append(empty);
  }
  for (const slot of weapons) {
    const weapon = weaponById(slot.item.id) ?? (slot.item as WeaponDef);
    const serial = typeof slot.meta?.serial === 'string' ? slot.meta.serial : '';
    const legal = slot.meta?.legal === true && registry.isLegal(serial);
    const row = tradeRow(
      `${weapon.name} · ${legal ? serial : 'sin licencia'}`,
      legal ? `Recompra $${market.sellPrice(weapon)}` : 'La armería no acepta armas sin licencia',
      legal ? 'Vender' : 'No admitida',
      !legal,
      () => {
        const result = sellRegisteredWeapon(wallet, inventory, market, registry, weapon.id);
        if (result.ok) {
          arsenal.prune(inventory);
          syncEquippedWeapon();
          tradeMessage.textContent = `Vendiste ${weapon.name} (${result.serial}) por $${result.price}.`;
        } else {
          tradeMessage.textContent = 'La armería solo recompra armas con licencia activa.';
        }
        renderGunShop();
        refreshHudNow();
      },
    );
    row.dataset.sellWeapon = weapon.id;
    tradeSell.append(row);
  }
}

function openDialog(mode: Exclude<DialogMode, 'closed'>): void {
  dialogMode = mode;
  keys.clear();
  mouse.left = false;
  mouse.right = false;
  if (mode === 'trade') {
    tradeMessage.textContent = 'Compra suministros o vende lo que llevas.';
    renderTrade();
  } else {
    tradeMessage.textContent = 'Bienvenido a la armería. Las armas legales se registran a tu nombre.';
    renderGunShop();
  }
  tradeDialog.hidden = false;
}

function closeDialog(): void {
  if (!dialogOpen()) return;
  dialogMode = 'closed';
  tradeDialog.hidden = true;
  keys.clear();
}

element('trade-close').addEventListener('click', closeDialog);
tradeDialog.addEventListener('click', (event) => { if (event.target === tradeDialog) closeDialog(); });

function nearMerchant(px: number, pz: number): boolean {
  return npcs.agents.some(
    (a) => a.active && a.alive && a.role === 'civilian' && a.floor === player.floor
      && Math.hypot(a.x - px, a.z - pz) < 2.6,
  );
}

function interact(): void {
  if (dialogOpen()) return;
  if (vehicle.occupied) {
    toggleVehicle();
    return;
  }
  const px = player.position.x;
  const pz = player.position.z;
  if (vehicle.canEnter(px, pz)) {
    toggleVehicle();
    return;
  }
  if (world.isAtGunShopCounter(px, pz, player.floor)) {
    openDialog('gunshop');
    return;
  }
  const pickup = pickupNear();
  if (pickup) {
    takePickup(pickup);
    return;
  }
  const building = world.buildingAt(px, pz);
  if (building) {
    const key = `${building.def.id}:${player.floor}`;
    if (lootedRooms.has(key)) return;
    const item = LOOT_ITEMS[(building.def.id + player.floor) % LOOT_ITEMS.length]!;
    if (!inventory.add(item, 1)) {
      notify('No puedes cargar con más peso.', 2500);
      return;
    }
    lootedRooms.add(key);
    notify(`Saquear: ${item.name}.`, 2500);
    refreshHudNow();
    // Si hay algún NPC cerca, puede dar la voz de alarma.
    const witnesses = countWitnesses(px, pz, 12, player.floor);
    if (witnesses > 0) {
      crime.report('theft', witnesses, px, pz, performance.now() / 1000);
      npcs.alertNear(px, pz, 12, 'flee');
    }
    return;
  }
  if (nearMerchant(px, pz)) openDialog('trade');
}

function tryAttack(): void {
  if (vehicle.occupied || dialogOpen() || attackDelay > 0) return;
  const nowSec = performance.now() / 1000;
  const aim = aimDirection();
  player.setAim(aim.dx, aim.dz, mouse.right);
  const px = player.position.x;
  const pz = player.position.z;
  const floor = player.floor;
  const owned = arsenal.equipped(inventory);

  if (!owned) {
    // Puñetazo sin arma: cono cuerpo a cuerpo corto.
    attackDelay = FREE_PUNCH.cooldownMs / 1000;
    player.attack();
    const target = findMeleeTarget(npcs.agents, px, pz, aim.dx, aim.dz, FREE_PUNCH.range, floor);
    if (target && npcs.damageAgent(target, FREE_PUNCH.damage)) reportAssault(px, pz, nowSec);
    return;
  }

  const weapon = owned.weapon;
  if (weapon.weaponType === 'melee') {
    attackDelay = weapon.cooldownMs / 1000;
    player.attack();
    const target = findMeleeTarget(npcs.agents, px, pz, aim.dx, aim.dz, weapon.range, floor);
    if (target && npcs.damageAgent(target, weapon.damage)) reportAssault(px, pz, nowSec);
    return;
  }

  const ammo = ammoById(weapon.ammoId);
  if (!ammo || inventory.count(ammo.id) <= 0) {
    attackDelay = 0.35;
    notify(`Sin munición (${ammo?.name ?? 'balas'}). La armería vende cajas.`, 2200);
    return;
  }
  inventory.remove(ammo.id, 1);
  attackDelay = weapon.cooldownMs / 1000;
  player.attack();
  const outcome = resolveShot({
    ox: px,
    oz: pz,
    dirX: aim.dx,
    dirZ: aim.dz,
    spreadRad: mouse.right ? weapon.aimSpreadRad : weapon.spreadRad,
    pellets: weapon.pellets,
    range: weapon.range,
    damage: weapon.damage,
    floor,
    world: footWorld,
    agents: npcs.agents,
  });
  spawnTracers(outcome);
  let hits = 0;
  for (const [agent, damage] of outcome.damageByAgent) {
    if (npcs.damageAgent(agent, damage)) hits += 1;
  }
  // Un disparo en público siempre alerta; acertar a alguien es además agresión.
  const hears = countWitnesses(px, pz, 16, floor);
  if (hears > 0) {
    crime.report('gunfire', hears, px, pz, nowSec);
    npcs.alertNear(px, pz, 16, 'flee');
  }
  if (hits > 0) reportAssault(px, pz, nowSec);
  refreshHudNow();
  if (hits > 0) notify(outcome.hitCount > 1 ? `Impacto (${outcome.hitCount} perdigones).` : 'Impacto.', 1200);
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
  if (event.code === 'Escape' && dialogOpen()) {
    closeDialog();
    return;
  }
  if (dialogOpen()) return;
  if (event.code === 'KeyR') resetPlayer();
  if (event.code === 'KeyO' && !event.repeat) cycleView();
  if (event.code === 'KeyT' && !event.repeat) {
    cycle.hour = (cycle.hour + 3) % 24;
    cycle.update(0);
    renderer.shadowMap.needsUpdate = true;
    notify(`Hora: ${cycle.label}`);
  }
  // F: interacción contextual única (coche, armería, armas del suelo, saqueo, comercio).
  if (event.code === 'KeyF' && !event.repeat) {
    event.preventDefault();
    interact();
  }
  // 1–4 eligen arma del inventario; 0 la guarda.
  if (event.code === 'Digit1') selectWeaponSlot(0);
  if (event.code === 'Digit2') selectWeaponSlot(1);
  if (event.code === 'Digit3') selectWeaponSlot(2);
  if (event.code === 'Digit4') selectWeaponSlot(3);
  if (event.code === 'Digit0') selectWeaponSlot(-1);
  if (event.code === 'Space') {
    event.preventDefault();
    if (!vehicle.occupied && !event.repeat) player.jump();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));

// Ratón: click izquierdo pega/dispara hacia el cursor; click derecho apunta.
renderer.domElement.addEventListener('mousedown', (event) => {
  if (dialogOpen()) return;
  // En 3D el primer clic solo captura el ratón.
  if (is3d() && !document.pointerLockElement) {
    void renderer.domElement.requestPointerLock();
    return;
  }
  if (event.button === 0) {
    mouse.left = true;
    tryAttack();
  } else if (event.button === 2) {
    mouse.right = true;
  }
});
window.addEventListener('mouseup', (event) => {
  if (event.button === 0) mouse.left = false;
  if (event.button === 2) mouse.right = false;
});
window.addEventListener('mousemove', (event) => {
  mouse.x = event.clientX;
  mouse.y = event.clientY;
  if (is3d() && document.pointerLockElement) view.look(event.movementX, event.movementY);
});
renderer.domElement.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('blur', () => {
  keys.clear();
  mouse.left = false;
  mouse.right = false;
});
window.addEventListener('wheel', (event) => {
  if (is3d()) view.zoomBy(event.deltaY);
  else iso.zoomBy(event.deltaY);
}, { passive: true });

function resetPlayer(): void {
  player.reset(SPAWN.x, SPAWN.z);
  iso.snapTo(new THREE.Vector3(SPAWN.x, 1, SPAWN.z));
  attackDelay = 0;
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
  renderer.render(scene, activeCamera());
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
    view.resize(width, height);
  }

  attackDelay = Math.max(0, attackDelay - dt);
  updateTracers(dt);
  syncEquippedWeapon();
  if (toastUntil > 0 && performance.now() >= toastUntil) {
    hud.toast.hidden = true;
    toastUntil = 0;
  }

  const onFoot = !vehicle.occupied;
  const aiming = onFoot && mouse.right && !dialogOpen();
  if (onFoot) {
    const aim = aimDirection();
    player.setAim(aim.dx, aim.dz, aiming);
  }
  const input = drive ?? {
    x: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
    z: (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
    run: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    speedScale: aiming ? 0.62 : 1,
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
    player.update(dt, input, is3d() ? view : basis, footWorld);
    // Mantener pulsado el click izquierdo repite el ataque/disparo según la cadencia.
    if (mouse.left && !dialogOpen()) tryAttack();
  }

  // Mira de apuntado bajo el cursor mientras se mantiene el click derecho.
  if (reticle.hidden === aiming) reticle.hidden = !aiming;
  if (aiming) {
    reticle.style.left = `${is3d() ? window.innerWidth / 2 : mouse.x}px`;
    reticle.style.top = `${is3d() ? window.innerHeight / 2 : mouse.y}px`;
  }

  const px = player.position.x;
  const pz = player.position.z;
  world.updateChunks(px, pz);
  npcs.syncPopulation(world.npcSpawns);
  syncPickups();
  const police = npcs.agents.filter((agent) => agent.active && agent.role === 'police');
  for (const officer of police) officer.behavior = crime.wantedLevel >= 2 ? 'chase' : 'patrol';
  npcs.update(dt, world, player.position.x, player.position.z);
  if (police.some((officer) => officer.behavior === 'chase' && Math.hypot(officer.x - px, officer.z - pz) < 0.9)) {
    const confiscated = confiscateIllegalWeapons(inventory, registry);
    arsenal.prune(inventory);
    syncEquippedWeapon();
    const fine = Math.min(wallet.balance, 25);
    wallet.spend(fine);
    crime.heat = 0;
    illegalSeenTimer = 0;
    for (const officer of police) officer.behavior = 'patrol';
    resetPlayer();
    notify(
      confiscated.length > 0
        ? `Detenido: ${confiscated.map((w) => w.name).join(', ')} confiscada(s) y multa de $${fine}.`
        : `Detenido: multa de $${fine}.`,
      4500,
    );
  }

  // Llevar a la vista un arma sin licencia delante de la policía es delito.
  if (onFoot && !dialogOpen()) {
    const equipped = arsenal.equipped(inventory);
    illegalSeenTimer = Math.max(0, illegalSeenTimer - dt);
    if (equipped && !equipped.legal && illegalSeenTimer <= 0) {
      const seen = policeWatching(px, pz, player.floor);
      if (seen > 0) {
        crime.report('illegal_weapon', seen, px, pz, now / 1000);
        npcs.alertNear(px, pz, 12, 'flee');
        illegalSeenTimer = 10;
        notify('Un agente te ha visto con un arma sin registrar.', 3600);
      }
    }
  } else {
    illegalSeenTimer = 0;
  }

  npcView.sync(npcs.agents, dt);
  crime.decay(dt, 0.8);

  eye.set(px, player.position.y + 1.15, pz);
  const inside = world.contains(px, pz);
  updateDayNight(dt, inside, player.position);
  if (is3d()) {
    world.showSolid();
    cuts = 0;
  } else {
    cuts = world.updateCutaway(px, pz, player.floor, eye, viewDir);
  }
  if (dialogOpen() && document.pointerLockElement) document.exitPointerLock();
  player.root.visible = !(view.mode === 'first' && !vehicle.occupied);
  viewmodel.root.visible = view.mode === 'first' && !vehicle.occupied;
  viewmodel.update(player.attackProgress, mouse.right, player.stepPhase);
  player.setSilhouette(false);

  cameraTarget.set(px, player.position.y + 1.0, pz);
  iso.follow(cameraTarget, dt);
  if (is3d()) {
    view.update(dt, {
      position: player.position,
      floor: player.floor,
      indoors: inside,
      aiming,
      heading: vehicle.occupied ? vehicle.heading : null,
    }, world);
  }

  const sx = Math.round(px / shadowTexel) * shadowTexel;
  const sz = Math.round(pz / shadowTexel) * shadowTexel;
  sun.position.set(sx, 0, sz).add(cycle.sunOffset);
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

function weaponLabel(owned: OwnedWeapon | null): string {
  if (!owned) return 'Desarmado';
  return owned.legal
    ? `${owned.weapon.name} · ${owned.serial}`
    : `${owned.weapon.name} · ILEGAL`;
}

function actionHint(px: number, pz: number): string {
  if (vehicle.occupied) return Math.abs(vehicle.speed) > 0.35 ? 'Espacio frenar · F salir' : 'F salir';
  if (dialogOpen()) return '—';
  if (vehicle.canEnter(px, pz)) return 'F entrar al coche';
  if (world.isAtGunShopCounter(px, pz, player.floor)) return 'F armería';
  if (pickupNear()) return 'F recoger arma';
  const building = world.buildingAt(px, pz);
  if (building) {
    return lootedRooms.has(`${building.def.id}:${player.floor}`) ? '—' : 'F saquear';
  }
  if (nearMerchant(px, pz)) return 'F comerciar';
  return '—';
}

function updateHud(inside: boolean): void {
  const px = player.position.x;
  const pz = player.position.z;
  const maxFloor = world.maxFloorAt(px, pz);
  hud.fps.textContent = fps.toFixed(1);
  hud.cell.textContent = `${px.toFixed(1)}, ${pz.toFixed(1)}`;
  hud.building.textContent = inside
    ? (world.buildingAt(px, pz)?.def.id ?? '—').toString()
    : 'calle';
  hud.floor.textContent = `${Math.min(player.floor + 1, maxFloor)} / ${maxFloor}`;
  hud.cut.textContent = inside ? (cuts > 0 ? `sí (${cuts})` : 'no') : 'fuera';
  hud.height.textContent = `${player.position.y.toFixed(2)} m`;
  hud.weight.textContent = `${inventory.totalWeight().toFixed(1)} / ${inventory.maxWeightKg} kg`;
  const list = inventory.items().map((s) => (s.qty > 1 ? `${s.item.name} ×${s.qty}` : s.item.name));
  hud.items.textContent = list.length > 0 ? list.join(', ') : 'vacío';
  hud.money.textContent = `$${wallet.balance}`;
  hud.wanted.textContent = `${crime.wantedLevel}`;
  const owned = arsenal.equipped(inventory);
  hud.weapon.textContent = weaponLabel(owned);
  if (!owned) {
    hud.ammo.textContent = '—';
  } else if (owned.weapon.weaponType === 'melee') {
    hud.ammo.textContent = 'cuerpo a cuerpo';
  } else {
    const ammo = ammoById(owned.weapon.ammoId);
    hud.ammo.textContent = ammo ? `×${inventory.count(ammo.id)} · ${ammo.name}` : '—';
  }
  hud.action.textContent = actionHint(px, pz);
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
    money: number;
    heat: number;
    wanted: number;
    dialog: DialogMode;
    pickups: string[];
    licenses: string[];
    aiming: boolean;
    tracers: number;
    jump: number;
    weaponDebug: Record<string, unknown>;
    weapon: { equipped: string | null; legal: boolean; serial: string; ammo: number; ammoId: string | null };
    npcs: Array<{
      id: number;
      role: string;
      x: number;
      z: number;
      floor: number;
      alive: boolean;
      health: number;
      behavior: string;
    }>;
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
      money: wallet.balance,
      heat: crime.heat,
      wanted: crime.wantedLevel,
      dialog: dialogMode,
      pickups: world.weaponPickups.filter((p) => !pickedPickups.has(p.id)).map((p) => p.id),
      licenses: registry.list().map((record) => `${record.serial}:${record.weaponId}`),
      aiming: player.isAiming,
      tracers: tracers.length,
      jump: player.jumpHeightNow,
      weaponDebug: player.debugWeapon(),
      weapon: (() => {
        const owned = arsenal.equipped(inventory);
        if (!owned) return { equipped: null, legal: false, serial: '', ammo: 0, ammoId: null };
        const ammoId = owned.weapon.ammoId ?? null;
        return {
          equipped: owned.weapon.id,
          legal: owned.legal,
          serial: owned.serial,
          ammo: ammoId ? inventory.count(ammoId) : 0,
          ammoId,
        };
      })(),
      npcs: npcs.agents
        .filter((agent) => agent.active)
        .map((agent) => ({
          id: agent.id,
          role: agent.role,
          x: Number(agent.x.toFixed(2)),
          z: Number(agent.z.toFixed(2)),
          floor: agent.floor,
          alive: agent.alive,
          health: agent.health,
          behavior: agent.behavior,
        })),
    };
  },
};
(window as unknown as { __cta: CtaApi }).__cta = api;

requestAnimationFrame(frame);
void CAMERA;
