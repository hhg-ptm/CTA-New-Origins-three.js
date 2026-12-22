import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './style.css';
import { FLOOR_M, GROUND_VIEWS } from './config';
import { IsoCamera } from './render/camera';
import { DayNight } from './render/daynight';
import { LAMP_HEIGHT, lampGlow } from './world/structures';
import { PROTOTIPO } from './world/zones/prototipo';
import { installGrade } from './render/grade';
import { createSky } from './render/sky';
import { CarWear } from './render/carWear';
import { GunFx, type Surface } from './render/gunfx';
import { Viewmodel } from './render/viewmodel';
import { HIT_AT, SHELL_S } from './game/hold';
import { Viewpoint } from './render/viewpoint';
import { Materials, wind } from './render/materials';
import { installMist, mistUniforms } from './render/mist';
import { buildHorizon } from './world/horizon';
import { World } from './world/world';
import { Player } from './player/player';
import { Inventory } from './game/inventory';
import { Market, Wallet } from './game/economy';
import { CrimeTracker, gravity, type CrimeKind } from './game/crime';
import { NpcManager, type NpcAgent } from './game/npc';
import { PoliceForce, type Suspect } from './game/police';
import { Bubbles, type Speaker } from './game/bubbles';
import { Crowd, type Presence } from './game/mind';
import type { Traits } from './game/persona';
import { findPlaces, surveyPlaces, type Places } from './game/places';
import { PathGrid } from './core/path';
import { Sound } from './audio/sound';
import type { SoundName } from './audio/synth';
import { NpcView } from './game/npcView';
import { Traffic, type PlayerBody } from './game/traffic';
import { BLAST_M, DRIVER_SEAT, footCollisionWorld, Vehicle, NUDGE, type Struck } from './game/vehicle';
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
  rayCircleT,
  resolveShot,
  sellRegisteredWeapon,
  weaponById,
  type OwnedWeapon,
  type ShotOutcome,
  type WeaponDef,
} from './game/weapons';
import { createWeaponModel, createWeaponPickupModel, weaponHold } from './game/weaponView';
import { PICKUP_RADIUS } from './world/gunshop';
import type { PickupSpawn } from './world/zone';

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
  draws: element('hud-draws'),
  tris: element('hud-tris'),
  cell: element('hud-cell'),
  building: element('hud-building'),
  floor: element('hud-floor'),
  cut: element('hud-cut'),
  height: element('hud-height'),
  money: element('hud-money'),
  wanted: element('hud-wanted'),
  health: element('hud-health'),
  weapon: element('hud-weapon'),
  ammo: element('hud-ammo'),
  action: element('hud-action'),
  toast: element('hud-toast'),
};
const shopDialog = element('shop-dialog');
const shopTitle = element('shop-title');
const shopBuyTitle = element('shop-buy-title');
const shopSellTitle = element('shop-sell-title');
const shopBuy = element('shop-buy');
const shopSell = element('shop-sell');
const shopMessage = element('shop-message');
const reticle = element('reticle');

// ------------------------------------------------------------------ renderer

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
installGrade(renderer);
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
// Se reinicia a mano en cada fotograma para contar también el pase de sombras.
renderer.info.autoReset = false;
viewport.appendChild(renderer.domElement);

// Antes de compilar ningún material.
installMist();
const scene = new THREE.Scene();

const iso = new IsoCamera();
iso.resize(window.innerWidth, window.innerHeight);

const view = new Viewpoint();
view.resize(window.innerWidth, window.innerHeight);
const viewmodel = new Viewmodel();
view.camera.add(viewmodel.root);
scene.add(view.camera);
const is3d = (): boolean => view.mode !== 'iso';
const activeCamera = (): THREE.Camera => (is3d() ? view.camera : iso.camera);
const SKY = new THREE.Color(0xd8c6dc);
const haze = new THREE.Fog(SKY, 25, 75);
// Fog copia el color: se comparte el objeto para que siga a la hora del día.
haze.color = SKY;
scene.background = SKY;
scene.fog = haze;

function cycleView(): void {
  const mode = view.cycle();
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
const shadowSpan = 30;
const shadowTexel = (shadowSpan * 2) / 2048;
sun.shadow.camera.left = -shadowSpan;
sun.shadow.camera.right = shadowSpan;
sun.shadow.camera.top = shadowSpan;
sun.shadow.camera.bottom = -shadowSpan;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 120;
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

function haloTexture(): THREE.Texture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    const r = Math.hypot((i % size) - 31.5, Math.floor(i / size) - 31.5) / 32;
    const v = 255 * Math.max(0, 1 - r) ** 2.6;
    data.set([v, v, v, 255], i * 4);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const cycle = new DayNight();
cycle.update(0);
// Las luces se crean una vez y solo cambian de intensidad, para no recompilar materiales.
const world = new World(new Materials(), PROTOTIPO);
const SPAWN = world.zone.spawn;
/** Resplandor de las farolas en el aire húmedo. */
const haloMaterial = new THREE.SpriteMaterial({ color: 0xffb765, map: haloTexture(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const lampLights = world.zone.lamps.map((at) => {
  const light = new THREE.PointLight(0xffb45a, 0, 13, 1.4);
  light.position.set(at.x, world.terrain.heightAt(at.x, at.z) + LAMP_HEIGHT - 0.1, at.z);
  scene.add(light);
  const halo = new THREE.Sprite(haloMaterial);
  halo.position.copy(light.position);
  halo.scale.setScalar(4.2);
  scene.add(halo);
  return light;
});
/** Luz de interior: sigue al jugador dentro de un edificio. */
const roomLight = new THREE.PointLight(0xffe3bd, 0, 11, 1);
scene.add(roomLight);
let indoorBlend = 0;

const AIR = new THREE.Color(0xc8d2ec);
const GLOW = new THREE.Color();
const GLOW_OUT = { r: 0, g: 0, b: 0 };
const WARM_SUN = new THREE.Color(0xffe0b8);
function applyDaylight(): void {
  sky.visible = is3d();
  sun.color.copy(cycle.sunColor).lerp(WARM_SUN, 0.5 * (1 - cycle.night));
  sun.intensity = cycle.sunPower;
  hemi.color.copy(cycle.hemiColor);
  hemi.groundColor.set(0x4a3b42);
  hemi.intensity = cycle.hemiPower * 1.3;
  // De día el aire tira a azul pálido; al amanecer y al atardecer conserva el tono del cielo.
  const noon = Math.max(0, 1 - Math.abs(cycle.hour - 13) / 6.5);
  SKY.copy(cycle.sky).lerp(AIR, 0.75 * noon);
  const dawn = Math.max(0, 1 - Math.abs(cycle.hour - 7.5) / 3.5);
  mistUniforms.uMistAir.value.x = 0.01 + dawn * 0.008 + cycle.night * 0.002;
  mistUniforms.uMistAir.value.y = 0.12 + dawn * 0.2 + cycle.night * 0.06;
  mistUniforms.uMistSunDir.value.copy(cycle.sunOffset).normalize();
  GLOW.copy(cycle.sunColor).lerp(SKY, 0.35 + cycle.night * 0.6).getRGB(GLOW_OUT, THREE.SRGBColorSpace);
  mistUniforms.uMistSunColor.value.set(GLOW_OUT.r, GLOW_OUT.g, GLOW_OUT.b);
  haloMaterial.opacity = cycle.night * 0.5;
  const uniforms = (sky.material as THREE.ShaderMaterial).uniforms;
  uniforms.drift!.value = wind.value;
  (uniforms.zenith!.value as THREE.Color).copy(cycle.zenith);
  (uniforms.sunDir!.value as THREE.Vector3).copy(cycle.sunOffset).normalize();
  renderer.toneMappingExposure = 1.2;
  scene.environment = skyReflection;
  scene.environmentIntensity = 0.42 * (1 - cycle.night * 0.8);
  lampGlow.emissiveIntensity = 0.15 + cycle.night * 2.6;
  for (const light of lampLights) light.intensity = cycle.night * 14;
  world.mats.curtain.emissiveIntensity = cycle.night * 1.1;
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
  shadowClock += dt;
  if (shadowClock > 0.5) {
    shadowClock = 0;
    renderer.shadowMap.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ escena

const mats = world.mats;
scene.add(world.root);
scene.add(buildHorizon(mats, world.terrain));

const player = new Player(mats);
player.reset(SPAWN.x, SPAWN.z, world.groundAt(SPAWN.x, SPAWN.z));
scene.add(player.root);
new GLTFLoader().load(
  `${import.meta.env.BASE_URL}models/person.glb`,
  ({ scene: figure }) => {
    npcView.attachModel(figure);
    player.attachModel(figure, mats);
  },
  undefined,
  (error) => console.error('No se pudo cargar el personaje:', error),
);
/** Coche propio, aparcado en su plaza al empezar. */
const homeCar = new Vehicle(world.zone.car);
/** El que lleva el jugador, o el último que llevó. */
let vehicle = homeCar;

/** Estado de cada coche que no hace falta para moverlo: chapa, humo y restos. */
interface Care {
  wear: CarWear | null;
  smoke: number;
  wreck: number;
  /** Lo ha tiroteado el jugador. */
  shot: boolean;
}
const cares = new Map<Vehicle, Care>();
function careOf(car: Vehicle): Care {
  let care = cares.get(car);
  if (!care) {
    care = { wear: null, smoke: 0, wreck: 0, shot: false };
    cares.set(car, care);
  }
  return care;
}
/** Los daños visibles se preparan con el primer golpe: la mayoría nunca los usa. */
function wearOf(car: Vehicle): CarWear | null {
  const care = careOf(car);
  if (!care.wear && car.body.children.length > 0) care.wear = new CarWear(car.body, car.root);
  return care.wear;
}

const PAINTS = [0x8c2f2a, 0xc9c4b6, 0x3d5a3f, 0xb98a2e, 0x4a4f58, 0x7a8fa3, 0x5a2f45] as const;
const traffic = new Traffic(world.zone.traffic, world.zone.roads, world, () => fleet, {
  honk(car) {
    sound.play('horn', car, { gain: 0.45, reach: 26 });
    crowd.honked(car.x, car.z, car.heading, false);
  },
  bail(driver, car) {
    npcs.adopt(driver);
    crowd.ousted(driver, player.position.x, player.position.z, car === vehicle);
    sound.play('doorOpen', car, { gain: 0.5 });
  },
  struck: (hits, car) => struckByTraffic(hits, car),
  crashed: (car) => crashCar(car, false),
  hidden: (x, z) => unseen(x, z),
  renew(car, at) {
    // Si era el último del jugador, vuelve a contar el suyo.
    if (car === vehicle) vehicle = homeCar;
    car.renew(at);
    car.settle(world);
    careOf(car).wear?.repair();
    Object.assign(careOf(car), { smoke: 0, wreck: 0, shot: false });
  },
});
/** Se apaga solo para medir lo que cuesta. */
let trafficOn = true;
/** Todos los coches que hay en la calle. */
let fleet: readonly Vehicle[] = [homeCar];
function countFleet(): void {
  fleet = [homeCar, ...traffic.cars.filter((t) => t.out).map((t) => t.car)];
}

new GLTFLoader().load(`${import.meta.env.BASE_URL}models/compact-car.glb`, (gltf) => {
  homeCar.attachModel(gltf.scene, 0x2f5668);
  traffic.cars.forEach(({ car }, i) => car.attachModel(gltf.scene, PAINTS[i % PAINTS.length]!));
  wearOf(homeCar);
  renderer.shadowMap.needsUpdate = true;
});
homeCar.settle(world);
scene.add(homeCar.root, ...traffic.cars.map((t) => t.car.root));

/** Parado estorba a la gente aunque lleve conductor; en marcha, se apartan. */
const carStopped = (car: Vehicle): boolean => Math.abs(car.speed) < 0.5;
/** Para balas y miradas cuenta cualquier coche menos el del jugador. */
const footWorld = footCollisionWorld(world, () => fleet);
/** A pie no se choca con uno en marcha: atropella. */
const strollWorld = footCollisionWorld(world, () => fleet, (car) => !car.occupied && carStopped(car));
const crowdWorld = footCollisionWorld(world, () => fleet, carStopped);

const seenAt = new THREE.Vector3();
/** Fuera del encuadre y no pegado al jugador. */
function unseen(x: number, z: number): boolean {
  if (Math.hypot(x - player.position.x, z - player.position.z) < 12) return false;
  const y = world.groundAt(x, z);
  for (const [ox, oy, oz] of [[0, 0.7, 0], [2.4, 0.7, 0], [-2.4, 0.7, 0], [0, 0.7, 2.4], [0, 0.7, -2.4]] as const) {
    seenAt.set(x + ox, y + oy, z + oz).project(activeCamera());
    if (Math.abs(seenAt.x) < 1.05 && Math.abs(seenAt.y) < 1.05 && seenAt.z < 1) return false;
  }
  return true;
}

// ------------------------------------------------------------ sistemas juego

const FREE_PUNCH = { damage: 18, range: 1.8, cooldownMs: 520 } as const;

const inventory = new Inventory();
// La armería es el primer destino útil: 180 € alcanzan para pistola + munición.
const wallet = new Wallet(180);
const market = new Market();
const crime = new CrimeTracker();
const registry = new WeaponRegistry();
const arsenal = new Arsenal(registry);
const npcs = new NpcManager();
npcs.syncPopulation(world.npcSpawns);
const paths = new PathGrid(world, world.zone.bounds);
const npcView = new NpcView(mats, world);
scene.add(npcView.root);
const pickedPickups = new Set<string>();
const pickupViews = new Map<string, THREE.Group>();
const pickupRoot = new THREE.Group();
pickupRoot.name = 'weapon-pickups';
scene.add(pickupRoot);

// ------------------------------------------------------------------- sonido

const sound = new Sound();

/** Pisada según el suelo: tierra, madera de las plantas altas o piedra. */
function stepSound(x: number, z: number, floor: number): SoundName {
  if (world.contains(x, z)) return floor > 0 ? 'stepWood' : 'stepStone';
  return world.surfaceAt(x, z) === 'soil' ? 'stepEarth' : 'stepStone';
}
player.onStep = (force) => sound.play(stepSound(player.position.x, player.position.z, player.floor), null, { gain: force * 0.5 });
npcView.onStep = (agent, force) => sound.play(stepSound(agent.x, agent.z, agent.floor), agent, { gain: force * 0.4, reach: 4 });

const GUN_SOUND: Record<string, SoundName> = { shotgun: 'shotgun', smg: 'smg' };
const IMPACT_SOUND: Record<Surface, SoundName> = {
  stone: 'hitStone', wood: 'hitWood', metal: 'hitMetal', glass: 'hitGlass', earth: 'hitEarth',
};

// ------------------------------------------------------------- arma en mano

let shownWeaponId: string | null = null;

/** Recarga en curso: cuándo acaba y, si va cartucho a cartucho, cuántos faltan. */
let reload: { weapon: WeaponDef; left: number; dropAt: number; shells: number; next: number } | null = null;

function startReload(): void {
  const owned = arsenal.equipped(inventory);
  if (!owned || reload || vehicle.occupied || dialogOpen()) return;
  const { weapon } = owned;
  const missing = arsenal.missing(inventory, weapon);
  if (missing <= 0) return;
  const shells = weapon.reloadMs ? 0 : missing;
  const seconds = weapon.reloadMs ? weapon.reloadMs / 1000 : 0.2 + shells * SHELL_S + 0.45;
  reload = { weapon, left: seconds, dropAt: seconds * 0.73, shells, next: 0.2 + SHELL_S * 0.8 };
  player.hold.reload(seconds, shells);
}

function updateReload(dt: number): void {
  if (!reload) return;
  const spent = (part: number): boolean => {
    const at = (reload!.weapon.reloadMs ?? 0) / 1000 * (1 - part);
    return before > at && before - dt <= at;
  };
  const before = reload.left;
  if (vehicle.occupied || arsenal.equippedId !== reload.weapon.id) {
    reload = null;
    player.hold.cancelReload();
    return;
  }
  reload.left -= dt;
  if (reload.shells > 0) {
    reload.next -= dt;
    if (reload.next <= 0) {
      sound.play('shell', null, { gain: 0.5 });
      arsenal.load(inventory, reload.weapon, 1);
      reload.shells -= 1;
      if (reload.shells === 0) sound.play('pump', null, { gain: 0.55, delay: 0.2 });
      reload.next += SHELL_S;
    }
  } else if (reload.weapon.reloadMs && before > reload.dropAt && reload.left <= reload.dropAt) {
    fx.magazine(player.ejectWorld(new THREE.Vector3()));
  }
  if (reload.weapon.reloadMs) {
    if (spent(0.15)) sound.play('magOut', null, { gain: 0.5 });
    if (spent(0.57)) sound.play('magIn', null, { gain: 0.55 });
    if (spent(0.77)) sound.play('rack', null, { gain: 0.55 });
  }
  if (reload.left > 0) return;
  arsenal.load(inventory, reload.weapon);
  reload = null;
  refreshHudNow();
}

function syncEquippedWeapon(): void {
  const owned = arsenal.equipped(inventory);
  const id = owned?.weapon.id ?? null;
  if (id === shownWeaponId) return;
  shownWeaponId = id;
  reload = null;
  if (!owned) {
    player.setWeapon(null);
    viewmodel.setWeapon(null);
    return;
  }
  player.setWeapon(createWeaponModel(owned.weapon.id), weaponHold(owned.weapon.id));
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
    sound.play(target.weapon.weaponType === 'firearm' ? 'rack' : 'whoosh', null, { gain: 0.35 });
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
let aimedCar: THREE.Vector3 | null = null;
const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, left: false, right: false, middle: false };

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
  // Sobre el coche se apunta a la chapa, la luna o la rueda que hay bajo el cursor.
  aimedCar = null;
  if (arsenal.equippedId !== null && !vehicle.occupied) {
    for (const car of fleet) {
      const at = car.pick(raycaster.ray);
      if (at && (!aimedCar || at.distanceTo(raycaster.ray.origin) < aimedCar.distanceTo(raycaster.ray.origin))) aimedCar = at;
    }
  }
  const hit = aimedCar ? aimPoint.copy(aimedCar) : raycaster.ray.intersectPlane(aimPlane, aimPoint);
  if (hit) {
    const dx = hit.x - player.position.x;
    const dz = hit.z - player.position.z;
    if (Math.hypot(dx, dz) > 0.35) return { dx, dz };
  }
  return { dx: player.facingX, dz: player.facingZ };
}

// ------------------------------------------------------------- efectos de tiro

/** Suelo bajo un punto: terreno en la calle y el forjado de esa planta dentro. */
function floorUnder(x: number, z: number, y: number): number {
  const base = world.groundAt(x, z);
  if (!world.contains(x, z)) return base;
  const level = Math.max(0, Math.floor((y - base + 0.1) / FLOOR_M));
  return base + level * FLOOR_M + (level > 0 ? 0.04 : 0);
}

const fx = new GunFx(floorUnder);
scene.add(fx.root);
const muzzleAt = new THREE.Vector3();
const shotEnd = new THREE.Vector3();
const shotDir = new THREE.Vector3();
const hitNormal = new THREE.Vector3();
const bulletRay = new THREE.Raycaster();
const PLAIN = new THREE.Color(0xb8ab94);

/** Mallas a la vista que pueden recibir una bala; las hojas no la paran. */
function bulletTargets(node: THREE.Object3D, out: THREE.Mesh[]): THREE.Mesh[] {
  if (!node.visible) return out;
  if (node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh) && !(node.material as THREE.Material).alphaTest) out.push(node);
  for (const child of node.children) bulletTargets(child, out);
  return out;
}

function surfaceOf(material: THREE.MeshStandardMaterial): Surface {
  if (material === world.mats.glass || material.name === 'Glass') return 'glass';
  const kind = String(material.userData.surface ?? '');
  if (kind === 'metal' || material.name) return 'metal';
  if (kind === 'timber' || kind === 'leaf') return 'wood';
  return kind === 'soil' || kind === 'grass' ? 'earth' : 'stone';
}

/** Bala contra un coche desde `muzzleAt` hacia `shotDir`: atraviesa las lunas y para en lo sólido. */
function shootCar(car: Vehicle, damage: number): boolean {
  const wear = wearOf(car);
  bulletRay.set(muzzleAt, shotDir);
  bulletRay.near = 0;
  bulletRay.far = 45;
  let touched = false;
  for (const hit of bulletRay.intersectObjects(bulletTargets(car.root, []), false)) {
    if (!hit.face) continue;
    const mesh = hit.object as THREE.Mesh;
    hitNormal.copy(hit.face.normal).transformDirection(mesh.matrixWorld);
    if (hitNormal.dot(shotDir) > 0) hitNormal.negate();
    if (!touched) shotEnd.copy(hit.point);
    touched = true;
    const glass = mesh.name.startsWith('Glass');
    const lamp = mesh.name.startsWith('Lamp');
    const tyre = car.tyreOf(mesh);
    const local = car.root.worldToLocal(hit.point.clone());
    fx.impact(hit.point, hitNormal, glass || lamp ? 'glass' : 'metal', PLAIN, null);
    if ((glass || lamp) && wear?.smash(mesh, hit.point)) {
      fx.shatter(hit.point, hitNormal, glass ? 24 : 9);
      sound.play('hitGlass', hit.point, { gain: 0.8 });
    }
    if (tyre >= 0 && !car.flat[tyre]) for (let i = 0; i < 5; i += 1) fx.smoke(hit.point, 0, 0.35);
    car.shot(tyre >= 0 ? 'tyre' : glass ? 'glass' : lamp ? 'lamp' : 'body', local.z, damage, tyre);
    if (glass) continue;
    if (tyre < 0 && !lamp) wear?.hole(hit.point, hitNormal);
    break;
  }
  return touched;
}

/** Humo, fuego y explosión del coche, lo conduzca alguien o no. */
const carSpot = new THREE.Vector3();
function updateCarState(car: Vehicle, dt: number): void {
  const care = careOf(car);
  const onEngine = (): THREE.Vector3 => car.root.localToWorld(carSpot.set((Math.random() - 0.5) * 0.7, 0.92, 1.1 + Math.random() * 0.5));
  care.smoke -= dt;
  if (car.wrecked) {
    care.wreck += dt;
    if (care.wreck < 25 && care.smoke <= 0) {
      care.smoke = 0.045 + care.wreck * 0.012;
      if (Math.random() < 0.6) fx.smoke(onEngine().setY(carSpot.y + 0.5), 0.95, 1.6);
      if (care.wreck < 14) fx.flame(car.root.localToWorld(carSpot.set((Math.random() - 0.5) * 1.1, 1, (Math.random() - 0.5) * 2.8)), 1.35 * Math.max(0.4, 1 - care.wreck / 16));
    }
    // El siniestro se retira cuando nadie lo mira.
    if (car === homeCar && care.wreck > 40 && Math.hypot(player.position.x - car.x, player.position.z - car.z) > 26) newCar();
    return;
  }
  if (car.fuse >= 0) {
    if (care.smoke <= 0) {
      care.smoke = 0.045;
      fx.flame(onEngine(), 0.6 + (1 - car.fuse / 6) * 0.8);
      if (Math.random() < 0.6) fx.smoke(onEngine().setY(carSpot.y + 0.6), 0.95, 1.3);
    }
  } else if (car.health < 55 && care.smoke <= 0) {
    const bad = 1 - car.health / 55;
    care.smoke = 0.3 - bad * 0.2;
    fx.smoke(onEngine(), bad * 0.85, 0.6 + bad * 0.6);
  }
  if (car.burn(dt)) explodeCar(car);
}

function explodeCar(car: Vehicle): void {
  const care = careOf(car);
  care.wreck = 0;
  carSpot.set(car.x, car.y + 0.8, car.z);
  fx.blast(carSpot);
  wearOf(car)?.burnOut();
  sound.play('shotgun', car, { gain: 1, rate: 0.45, reach: 45 });
  sound.play('crash', car, { gain: 1, rate: 0.7, reach: 45 });
  if (Math.hypot(car.x - player.position.x, car.z - player.position.z) < 18) kickCamera(0.35, 0.3, 0.3);
  const inside = car.occupied;
  for (const a of npcs.agents) {
    const far = Math.hypot(a.x - car.x, a.z - car.z);
    if (!a.active || !a.alive || a.floor !== 0 || far > BLAST_M) continue;
    const push = 9 * (1 - far / BLAST_M) + 2;
    npcs.runOver(a, 130 * (1 - far / BLAST_M), ((a.x - car.x) / (far || 1)) * push, ((a.z - car.z) / (far || 1)) * push);
  }
  const dx = player.position.x - car.x;
  const dz = player.position.z - car.z;
  const far = Math.hypot(dx, dz);
  if (inside) hurtPlayer(MAX_HEALTH, 0, 1);
  else if (far < BLAST_M && player.floor === 0) hurtPlayer(120 * (1 - far / BLAST_M), dx / (far || 1), dz / (far || 1));
  crowd.gunshot(car.x, car.z);
  traffic.alarm(car.x, car.z);
  for (const other of fleet) {
    const gap = Math.hypot(other.x - car.x, other.z - car.z);
    if (other !== car && gap < BLAST_M) other.hurt(70 * (1 - gap / BLAST_M) + 15);
  }
  if (care.shot) commit('vandalism', car.x, car.z, 26, true);
  care.shot = false;
}

/** Coche nuevo en su plaza. */
function newCar(): void {
  homeCar.renew(world.zone.car);
  homeCar.settle(world);
  const care = careOf(homeCar);
  care.wear?.repair();
  Object.assign(care, { smoke: 0, wreck: 0, shot: false });
}

/** Choque de un coche contra algo: chapa, faros y, si era otro coche, también el otro. */
function crashCar(car: Vehicle, mine: boolean): void {
  sound.play('crash', car, { gain: Math.min(1, car.crash / 8) });
  const force = Math.min(1, (car.crash - 1.5) / 8);
  const way = Math.sign(car.crashZ) || 1;
  const crumple = (one: Vehicle, x: number, z: number, to: number): void => {
    one.hurt(force * 26);
    const broken = wearOf(one)?.dent(x, 0.58, z, to, force) ?? [];
    if (broken.length > 0) fx.shatter(one.root.localToWorld(shotEnd.set(x, 0.62, -to * 2)), hitNormal.set(0, 0.2, 0), 14);
  };
  crumple(car, car.crashX, car.crashZ, -way);
  if (mine) kickCamera(Math.min(0.25, car.crash * 0.03), Math.sin(car.heading), Math.cos(car.heading));
  car.root.updateWorldMatrix(true, false);
  const at = car.root.localToWorld(new THREE.Vector3(car.crashX, 0.6, way * 2.3));
  const other = fleet.find((c) => c !== car && c.collides(at.x, at.z, 0.35));
  if (!other) return;
  other.root.updateWorldMatrix(true, false);
  const spot = other.root.worldToLocal(at);
  crumple(other, THREE.MathUtils.clamp(spot.x, -0.75, 0.75), THREE.MathUtils.clamp(spot.z, -1.9, 1.9), spot.z > 0 ? -1 : 1);
  if (mine) traffic.bumped(other, force);
}

/** Balas, impactos y sangre de un disparo ya resuelto. */
function showShot(outcome: ShotOutcome, damage = 0, carAt: THREE.Vector3 | null = null): void {
  const targets = outcome.pellets.some((p) => p.hitWall) ? bulletTargets(world.root, []) : [];
  // Con ocho perdigones bastan unos pocos golpes.
  let heard = 0;
  const impact = (name: SoundName): void => {
    heard += 1;
    if (heard <= 3) sound.play(name, shotEnd, { gain: 0.5, delay: 0.02 * heard, reach: 7 });
  };
  for (const pellet of outcome.pellets) {
    shotEnd.set(pellet.endX, floorUnder(pellet.endX, pellet.endZ, player.position.y + 1) + 1.2, pellet.endZ);
    if (pellet.hitAgent) {
      fx.tracer(muzzleAt, shotEnd);
      fx.blood(shotEnd, pellet.dx, pellet.dz, 0.5);
      impact('hitBody');
      continue;
    }
    const struckCar = pellet.hitWall ? fleet.find((car) => car.collides(pellet.endX, pellet.endZ, 0.3)) : undefined;
    if (struckCar) {
      // Hacia la altura a la que se apuntaba, con la dispersión del disparo.
      const reach = carAt ? Math.hypot(carAt.x - muzzleAt.x, carAt.z - muzzleAt.z) : pellet.distance;
      shotDir.set(pellet.dx * reach, (carAt?.y ?? shotEnd.y - 0.35) - muzzleAt.y, pellet.dz * reach).normalize();
      if (shootCar(struckCar, damage)) {
        // Solo los disparos del jugador hacen daño aquí.
        if (damage > 0) careOf(struckCar).shot = true;
        if (damage > 0) traffic.alarm(struckCar.x, struckCar.z, 2);
        impact('hitMetal');
        fx.tracer(muzzleAt, shotEnd);
        continue;
      }
    }
    if (pellet.hitWall) {
      // El choque se calcula en planta; aquí se busca el punto real de la malla.
      shotDir.subVectors(shotEnd, muzzleAt);
      const reach = shotDir.length();
      bulletRay.set(muzzleAt, shotDir.normalize());
      bulletRay.near = Math.max(0, reach - 1.2);
      bulletRay.far = reach + 0.7;
      const hit = bulletRay.intersectObjects(targets, false).find((h) => h.face);
      if (hit) {
        const mesh = hit.object as THREE.Mesh;
        const material = mesh.material as THREE.MeshStandardMaterial;
        hitNormal.copy(hit.face!.normal).transformDirection(mesh.matrixWorld);
        if (hitNormal.dot(shotDir) > 0) hitNormal.negate();
        const surface = surfaceOf(material);
        shotEnd.copy(hit.point);
        impact(IMPACT_SOUND[surface]);
        // En el coche la marca se quedaría flotando al moverse.
        fx.impact(hit.point, hitNormal, surface, material.color ?? PLAIN, surface === 'metal' || surface === 'glass' ? null : mesh);
      } else {
        fx.impact(shotEnd, hitNormal.copy(shotDir).negate(), 'stone', PLAIN, null);
        impact('hitStone');
      }
    }
    fx.tracer(muzzleAt, shotEnd);
  }
}

/** Golpe lanzado que aún no ha llegado. */
let swing: { left: number; damage: number; range: number; dx: number; dz: number; blade: boolean } | null = null;

function updateSwing(dt: number): void {
  if (!swing) return;
  swing.left -= dt;
  if (swing.left > 0) return;
  const { damage, range, dx, dz, blade } = swing;
  swing = null;
  if (vehicle.occupied) return;
  const { x, z } = player.position;
  const target = findMeleeTarget(npcs.agents, x, z, dx, dz, range, player.floor);
  if (!target) return;
  const len = Math.hypot(dx, dz) || 1;
  if (!npcs.damageAgent(target, damage, dx / len, dz / len)) return;
  sound.play(blade ? 'blade' : 'punch', target, { gain: damage > 30 ? 0.9 : 0.7, rate: damage > 30 ? 0.8 : 1 });
  shotEnd.set(target.x - (dx / len) * 0.18, target.y + 1.25, target.z - (dz / len) * 0.18);
  if (blade || damage > 30) fx.blood(shotEnd, dx / len, dz / len, blade ? 0.6 : 0.2);
  kickCamera(0.05, dx / len, dz / len);
  reportAssault(target, x, z);
}

/** Sacudida corta de la cámara al disparar o golpear. */
const shake = new THREE.Vector3();
function kickCamera(force: number, dx: number, dz: number): void {
  shake.set(-dx * force, force * 0.4, -dz * force);
}

// ----------------------------------------------------------- armas en el suelo

function pickupVisual(spawn: PickupSpawn): THREE.Group {
  let group = pickupViews.get(spawn.id);
  if (!group) {
    group = createWeaponPickupModel(spawn.weaponId);
    group.position.set(spawn.x, world.groundAt(spawn.x, spawn.z) + spawn.floor * FLOOR_M, spawn.z);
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

function pickupNear(): PickupSpawn | null {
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

function takePickup(spawn: PickupSpawn): void {
  const weapon = weaponById(spawn.weaponId);
  if (!weapon) return;
  if (!addIllegalWeapon(inventory, weapon)) {
    notify('Ya tienes esa arma.');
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

/** ¿Hay línea limpia hasta un punto? El coche aparcado también tapa. */
function clearView(from: NpcAgent, x: number, z: number): boolean {
  const dx = x - from.x;
  const dz = z - from.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.4) return true;
  return firstWallDistance(footWorld, from.x, from.z, dx / dist, dz / dist, dist, from.floor) >= dist - 0.35;
}

const crowd = new Crowd(npcs, paths, {
  sees: clearView,
  punch(from) {
    const dx = player.position.x - from.x;
    const dz = player.position.z - from.z;
    const len = Math.hypot(dx, dz) || 1;
    sound.play('punch', from, { gain: 0.7 });
    hurtPlayer(6, dx / len, dz / len);
  },
  calling() {
    notify('Un testigo está llamando a la policía. Si te acercas, colgará.', 3600);
  },
  reported(incidents) {
    // Una llamada cuenta lo peor que ha pasado, no la suma de todo.
    const worst = [...incidents].sort((a, b) => gravity(b.kind) - gravity(a.kind))[0]!;
    for (let n = 0; n < Math.min(2, worst.times); n += 1) crime.report(worst.kind, 1, worst.x, worst.z, performance.now() / 1000);
    const last = incidents[incidents.length - 1]!;
    force.tip(last.x, last.z);
    notify('Han avisado a la policía.', 2600);
  },
});
/** Estudio del barrio en el que está el jugador; se repite al cambiar de barrio. */
const surveyed = { ...world.zone.spawn };
crowd.setPlaces(findPlaces(world.zone, world, paths, surveyed));
let survey: Generator<void, Places, void> | null = null;

function updatePlaces(px: number, pz: number): void {
  if (!survey && Math.hypot(px - surveyed.x, pz - surveyed.z) > 26) {
    surveyed.x = px;
    surveyed.z = pz;
    survey = surveyPlaces(world.zone, world, paths, surveyed);
  }
  // Como mucho un milisegundo por fotograma.
  const until = performance.now() + 1;
  while (survey && performance.now() < until) {
    const step = survey.next();
    if (!step.done) continue;
    crowd.setPlaces(step.value);
    survey = null;
  }
}

const bubbles = new Bubbles(element('bubbles'));
const headAt = new THREE.Vector3();

const presence: Presence = {
  x: 0, z: 0, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12,
};

/**
 * Un delito a la vista de un agente se sabe al momento; si solo lo han visto
 * vecinos, la policía no se entera hasta que alguno llama.
 */
function commit(kind: CrimeKind, x: number, z: number, radius: number, heard = false): void {
  const officers = npcs.agents.filter((a) => a.active && a.alive && a.role === 'police'
    && Math.hypot(a.x - x, a.z - z) <= Math.max(16, radius) && (heard || clearView(a, x, z)));
  if (officers.length > 0) {
    crime.report(kind, officers.length, x, z, performance.now() / 1000);
    force.tip(player.position.x, player.position.z);
  } else crowd.witness(kind, x, z, radius, heard);
}

function reportAssault(victim: NpcAgent | null, px: number, pz: number): void {
  commit(victim?.role === 'police' ? 'police_assault' : 'assault', px, pz, 14);
  crowd.violence(px, pz, 13, victim);
}

// ------------------------------------------------------------------- policía

const wound = element('wound');
const blackout = element('blackout');

const suspect: Suspect = { x: 0, z: 0, floor: 0, speed: 0, armed: false, inCar: false, alive: true };

const force = new PoliceForce(npcs, paths, world.zone.policeEntries, {
  sees: (from, to) => clearView(from, to.x, to.z),
  shoot: policeShot,
  warn(officer) {
    sound.play('whistle', officer, { gain: 0.5, reach: 18 });
    notify(vehicle.occupied ? '¡Alto, policía! Detén el coche.' : '¡Alto, policía! Guarda el arma (0) o dispararán.', 3600);
  },
});

const POLICE_DAMAGE = 12;

/** Bala de un agente contra el jugador; no dispara si hay alguien en medio. */
function policeShot(officer: NpcAgent): void {
  const dx = player.position.x - officer.x;
  const dz = player.position.z - officer.z;
  const dist = Math.hypot(dx, dz) || 1;
  const inWay = npcs.agents.some((a) => {
    if (a === officer || !a.active || !a.alive || a.down > 0 || a.floor !== officer.floor) return false;
    const t = rayCircleT(officer.x, officer.z, dx / dist, dz / dist, a.x, a.z, 0.4);
    return t !== null && t < dist;
  });
  if (inWay) return;
  // Falla más de lejos, contra alguien que corre y contra el coche en marcha.
  const spread = 0.035 + suspect.speed * 0.014;
  const angle = Math.atan2(dx, dz) + (Math.random() + Math.random() - 1) * spread * 1.6;
  const rx = Math.sin(angle);
  const rz = Math.cos(angle);
  const range = 20;
  const wall = firstWallDistance(footWorld, officer.x, officer.z, rx, rz, range, officer.floor);
  const body = rayCircleT(officer.x, officer.z, rx, rz, player.position.x, player.position.z, vehicle.occupied ? 1 : 0.27);
  const hit = body !== null && body < wall;
  const reach = hit ? body : wall;

  if (!npcView.gunPoint(officer.id, 'muzzle', muzzleAt)) muzzleAt.set(officer.x, officer.y + 1.35, officer.z);
  fx.shot(muzzleAt, rx, rz, 1);
  sound.play('pistol', officer, { gain: 0.8, reach: 24, rate: 0.94 });
  if (npcView.gunPoint(officer.id, 'eject', shotEnd)) fx.casing(shotEnd, rx, rz, false);
  if (!hit) {
    showShot({
      pellets: [{ angle: 0, dx: rx, dz: rz, endX: officer.x + rx * reach, endZ: officer.z + rz * reach, hitAgent: null, hitWall: wall < range, distance: reach }],
      damageByAgent: new Map(), hitCount: 0,
    });
    return;
  }
  shotEnd.set(officer.x + rx * reach, player.position.y + (vehicle.occupied ? 0.85 : 1.15), officer.z + rz * reach);
  if (vehicle.occupied) {
    // La chapa para dos de cada tres balas.
    shotDir.set(rx * reach, vehicle.y + 0.35 + Math.random() * 0.85 - muzzleAt.y, rz * reach).normalize();
    if (!shootCar(vehicle, POLICE_DAMAGE * 1.6)) fx.impact(shotEnd, hitNormal.set(-rx, 0, -rz), 'metal', PLAIN, null);
    fx.tracer(muzzleAt, shotEnd);
    sound.play('hitMetal', shotEnd, { gain: 0.7 });
    if (Math.random() < 0.34) hurtPlayer(POLICE_DAMAGE, rx, rz);
    return;
  }
  fx.tracer(muzzleAt, shotEnd);
  fx.blood(shotEnd, rx, rz, 0.4);
  sound.play('hitBody', null, { gain: 0.8 });
  hurtPlayer(POLICE_DAMAGE, rx, rz);
}

// ---------------------------------------------------------- vida del jugador

const MAX_HEALTH = 100;
const REGEN_AFTER_S = 7;
const REGEN_PER_S = 5;
const HOSPITAL_FEE = 60;
let health = MAX_HEALTH;
let sinceHurt = Infinity;
/** Segundos desde que cayó, o −1 si sigue en pie. */
let downFor = -1;
let beat = 0;

function hurtPlayer(damage: number, dx: number, dz: number): void {
  if (downFor >= 0) return;
  health = Math.max(0, health - damage);
  sinceHurt = 0;
  player.hurt(dx, dz);
  kickCamera(0.07, -dx, -dz);
  if (health > 0) return;
  downFor = 0;
  reload = null;
  swing = null;
  closeDialog();
  if (vehicle.occupied) vehicle.speed *= 0.4;
  else {
    player.die(dx, dz);
    sound.play('fall', null, { gain: 0.7, delay: 0.42 });
    fx.pool(player.position.x + dx * 0.7, player.position.z + dz * 0.7, player.position.y + 0.5, 0.95);
  }
  notify('Estás malherido…', 3000);
}

/** Recupera vida al rato sin recibir daño y, si cayó, lo lleva al hospital. */
function updateHealth(dt: number): void {
  sinceHurt += dt;
  // Con poca vida se oye el corazón, más deprisa cuanto peor está.
  beat -= dt;
  if (downFor < 0 && health < 40 && beat <= 0) {
    beat = 0.6 + health / 90;
    sound.play('heart', null, { gain: 0.75 - health / 80 });
  }
  if (downFor < 0) {
    if (sinceHurt > REGEN_AFTER_S) health = Math.min(MAX_HEALTH, health + REGEN_PER_S * dt);
  } else {
    downFor += dt;
    if (downFor > 3.4) {
      const fee = Math.min(wallet.balance, HOSPITAL_FEE);
      wallet.spend(fee);
      freshStart();
      notify(`Te han atendido en el hospital: ${fee} €.`, 4500);
    }
  }
  const fade = downFor < 0 ? 0 : Math.min(1, Math.max(0, (downFor - 1.8) / 1.2));
  const sting = Math.max(0, 1 - sinceHurt / 0.7) * 0.5 + Math.max(0, 0.5 - health / MAX_HEALTH) * 0.9;
  wound.style.opacity = Math.min(1, sting).toFixed(2);
  blackout.style.opacity = fade.toFixed(2);
}

/** Tras una detención o el hospital: sin búsqueda y la calle como estaba. */
function freshStart(): void {
  crime.heat = 0;
  illegalSeenTimer = 0;
  health = MAX_HEALTH;
  sinceHurt = Infinity;
  downFor = -1;
  if (vehicle.occupied) {
    vehicle.occupied = false;
    vehicle.speed = 0;
  }
  if (homeCar.wrecked || homeCar.fuse >= 0) newCar();
  force.standDown();
  npcs.replaceFallen();
  crowd.settle();
  resetPlayer();
}

function arrestPlayer(): void {
  const confiscated = confiscateIllegalWeapons(inventory, registry);
  arsenal.prune(inventory);
  syncEquippedWeapon();
  const fine = Math.min(wallet.balance, 25);
  wallet.spend(fine);
  freshStart();
  sound.play('cuffs', null, { gain: 0.6 });
  notify(
    confiscated.length > 0
      ? `Detenido: ${confiscated.map((w) => w.name).join(', ')} confiscada(s) y multa de ${fine} €.`
      : `Detenido: multa de ${fine} €.`,
    4500,
  );
}

// ----------------------------------------------------------------- atropellos

function runOver(hits: readonly Struck<NpcAgent>[]): void {
  for (const { who, impact, vx, vz } of hits) {
    if (impact <= NUDGE) {
      // A paso de persona solo lo aparta.
      const len = Math.hypot(vx, vz) || 1;
      npcs.shove(who, (vx / len) * 0.06, (vz / len) * 0.06, world);
      continue;
    }
    const len = Math.hypot(vx, vz) || 1;
    npcs.runOver(who, (impact - 1) * 14, vx, vz);
    sound.play('carHit', who, { gain: Math.min(1, 0.3 + impact * 0.08) });
    if (who.alive) sound.play('fall', who, { gain: 0.5, delay: 0.5 });
    shotEnd.set(who.x, who.y + 0.9, who.z);
    fx.blood(shotEnd, vx / len, vz / len, Math.min(1, impact / 9));
    kickCamera(Math.min(0.3, impact * 0.03), vx / len, vz / len);
    commit(who.role === 'police' ? 'police_assault' : 'run_over', who.x, who.z, 14);
    crowd.violence(who.x, who.z, 14, who);
  }
}

/** Atropellos de los coches que van por su cuenta: no son culpa del jugador. */
function struckByTraffic(hits: readonly Struck<NpcAgent | PlayerBody>[], car: Vehicle): void {
  for (const { who, impact, vx, vz } of hits) {
    const len = Math.hypot(vx, vz) || 1;
    const dx = vx / len;
    const dz = vz / len;
    if (who.id === -1) {
      if (impact > NUDGE) {
        sound.play('carHit', null, { gain: Math.min(1, 0.3 + impact * 0.08) });
        // Un golpe por atropello, no uno por fotograma.
        if (sinceHurt > 0.8) hurtPlayer((impact - 1) * 11, dx, dz);
      }
      const x = player.position.x + dx * 0.09;
      const z = player.position.z + dz * 0.09;
      if (!world.collide(x, z, 0.3, 0) && Math.abs(world.groundAt(x, z) - player.position.y) < 0.4) {
        player.position.x = x;
        player.position.z = z;
      }
      continue;
    }
    const a = who as NpcAgent;
    if (impact <= NUDGE) {
      npcs.shove(a, dx * 0.06, dz * 0.06, world);
      continue;
    }
    a.accident = true;
    npcs.runOver(a, (impact - 1) * 11, vx, vz);
    sound.play('carHit', a, { gain: Math.min(1, 0.3 + impact * 0.08) });
    traffic.alarm(car.x, car.z, 1);
  }
}

/** Charco de quien muere atropellado, cuando deja de rodar. */
const pooled = new Set<NpcAgent>();
function settleFallen(): void {
  for (const a of npcs.agents) {
    if (a.alive) pooled.delete(a);
    else if (!a.fling && a.dead > 0.4 && !pooled.has(a)) {
      pooled.add(a);
      sound.play('fall', a, { gain: 0.6 });
      if (a.hit) fx.pool(a.x + a.hit.dx * 0.7, a.z + a.hit.dz * 0.7, a.y + 0.5, 0.95);
    }
  }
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

type DialogMode = 'closed' | 'gunshop';
let dialogMode: DialogMode = 'closed';
let attackDelay = 0;
let illegalSeenTimer = 0;

function dialogOpen(): boolean {
  return dialogMode !== 'closed';
}

function shopRow(
  label: string,
  detail: string,
  buttonText: string,
  disabled: boolean,
  onClick: () => void,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'shop-row';
  const info = document.createElement('span');
  info.className = 'shop-item';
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

function renderGunShop(): void {
  shopTitle.textContent = 'Armería';
  shopBuyTitle.textContent = 'Comprar';
  shopSellTitle.textContent = 'Vender (solo con licencia)';
  shopBuy.replaceChildren();
  shopSell.replaceChildren();

  const note = document.createElement('p');
  note.className = 'shop-note';
  note.textContent = 'Cada arma comprada aquí se registra con su licencia. Las armas sin registrar no se compran ni se venden.';
  shopBuy.append(note);

  for (const weapon of SHOP_WEAPONS) {
    const price = market.buyPrice(weapon);
    const owned = Boolean(inventory.slot(weapon.id));
    const detail = weapon.weaponType === 'firearm'
      ? `${weapon.damage} dmg${weapon.pellets > 1 ? ` ×${weapon.pellets} perdigones` : ''} · ${ammoById(weapon.ammoId)?.name ?? 'munición'}`
      : `${weapon.damage} dmg · cuerpo a cuerpo · alcance ${weapon.range} m`;
    const row = shopRow(
      `${weapon.name} · ${price} €`,
      owned ? `${detail} · ya la tienes` : detail,
      owned ? 'En tu inventario' : 'Comprar',
      owned || !wallet.canAfford(price) || !inventory.canAdd(weapon, 1),
      () => {
        const result = buyShopWeapon(wallet, inventory, market, registry, weapon, performance.now() / 1000);
        if (result.ok) {
          arsenal.equip(inventory, weapon.id);
          syncEquippedWeapon();
          shopMessage.textContent = `Compraste ${weapon.name} · licencia ${result.serial}.`;
        } else {
          shopMessage.textContent = result.reason === 'money'
            ? 'No tienes dinero suficiente.'
            : result.reason === 'owned'
              ? 'Ya tienes esa arma.'
              : 'Esa arma no está a la venta.';
        }
        renderGunShop();
        refreshHudNow();
      },
    );
    row.dataset.weapon = weapon.id;
    shopBuy.append(row);
  }

  for (const ammo of AMMO_CATALOG) {
    const price = ammoPackPrice(ammo, market);
    const row = shopRow(
      `${ammo.name} ×${ammo.packSize} · ${price} €`,
      `Tienes ${inventory.count(ammo.id)}`,
      'Comprar',
      !wallet.canAfford(price) || !inventory.canAdd(ammo, ammo.packSize),
      () => {
        shopMessage.textContent = buyAmmoPack(wallet, inventory, market, ammo)
          ? `Compraste ${ammo.name} ×${ammo.packSize}.`
          : 'No tienes dinero suficiente.';
        renderGunShop();
        refreshHudNow();
      },
    );
    row.dataset.ammo = ammo.id;
    shopBuy.append(row);
  }

  const weapons = inventory.items().filter((slot) => slot.item.category === 'weapon');
  if (weapons.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'shop-empty';
    empty.textContent = 'No llevas armas.';
    shopSell.append(empty);
  }
  for (const slot of weapons) {
    const weapon = weaponById(slot.item.id) ?? (slot.item as WeaponDef);
    const serial = typeof slot.meta?.serial === 'string' ? slot.meta.serial : '';
    const legal = slot.meta?.legal === true && registry.isLegal(serial);
    const row = shopRow(
      `${weapon.name} · ${legal ? serial : 'sin licencia'}`,
      legal ? `Recompra ${market.sellPrice(weapon)} €` : 'La armería no acepta armas sin licencia',
      legal ? 'Vender' : 'No admitida',
      !legal,
      () => {
        arsenal.unload(inventory, weapon);
        const result = sellRegisteredWeapon(wallet, inventory, market, registry, weapon.id);
        if (result.ok) {
          arsenal.prune(inventory);
          syncEquippedWeapon();
          shopMessage.textContent = `Vendiste ${weapon.name} (${result.serial}) por ${result.price} €.`;
        } else {
          shopMessage.textContent = 'La armería solo recompra armas con licencia activa.';
        }
        renderGunShop();
        refreshHudNow();
      },
    );
    row.dataset.sellWeapon = weapon.id;
    shopSell.append(row);
  }
}

function openGunShop(): void {
  dialogMode = 'gunshop';
  keys.clear();
  mouse.left = false;
  mouse.right = false;
  shopMessage.textContent = 'Bienvenido a la armería. Las armas legales se registran a tu nombre.';
  renderGunShop();
  shopDialog.hidden = false;
}

function closeDialog(): void {
  if (!dialogOpen()) return;
  dialogMode = 'closed';
  shopDialog.hidden = true;
  keys.clear();
}

element('shop-close').addEventListener('click', closeDialog);
shopDialog.addEventListener('click', (event) => { if (event.target === shopDialog) closeDialog(); });

function rob(): void {
  const { x, z } = player.position;
  const victim = crowd.mark(presence);
  const cash = crowd.robbed(presence);
  commit('theft', x, z, 14);
  crowd.violence(x, z, 12, victim);
  if (cash > 0) {
    wallet.earn(cash);
    notify(`Le has quitado ${cash} €.`, 2600);
  }
  refreshHudNow();
}

function interact(): void {
  if (dialogOpen() || downFor >= 0) return;
  if (vehicle.occupied) {
    toggleVehicle();
    return;
  }
  const px = player.position.x;
  const pz = player.position.z;
  // Quien ya tiene las manos en alto va antes que el coche o el mostrador.
  if (crowd.mark(presence, true)) {
    rob();
    return;
  }
  if (carAtHand(px, pz)) {
    toggleVehicle();
    return;
  }
  if (world.isAtGunShopCounter(px, pz, player.floor)) {
    openGunShop();
    return;
  }
  const pickup = pickupNear();
  if (pickup) takePickup(pickup);
  else if (crowd.mark(presence)) rob();
}

function tryAttack(held = false): void {
  if (vehicle.occupied || dialogOpen() || attackDelay > 0 || downFor >= 0) return;
  const aim = aimDirection();
  player.setAim(aim.dx, aim.dz, mouse.right);
  const px = player.position.x;
  const pz = player.position.z;
  const floor = player.floor;
  const owned = arsenal.equipped(inventory);

  const length = Math.hypot(aim.dx, aim.dz) || 1;
  const strike = (seconds: number, damage: number, range: number, blade: boolean): void => {
    player.attack(seconds);
    sound.play('whoosh', null, { gain: 0.4, delay: seconds * 0.2, rate: damage > 30 ? 0.8 : 1.1 });
    swing = { left: seconds * HIT_AT, damage, range, dx: aim.dx, dz: aim.dz, blade };
  };

  if (!owned) {
    // Puñetazo sin arma: cono cuerpo a cuerpo corto.
    attackDelay = FREE_PUNCH.cooldownMs / 1000;
    strike(0.42, FREE_PUNCH.damage, FREE_PUNCH.range, false);
    return;
  }

  const weapon = owned.weapon;
  if (weapon.weaponType === 'melee') {
    attackDelay = weapon.cooldownMs / 1000;
    strike((weapon.cooldownMs / 1000) * 0.94, weapon.damage, weapon.range, weapon.id === 'knife');
    return;
  }

  // Las armas que no son automáticas piden un clic por disparo.
  if (held && !weapon.auto) return;
  if (arsenal.loaded(weapon.id) <= 0) {
    if (reload) return;
    attackDelay = 0.35;
    sound.play('empty', null, { gain: 0.5 });
    if (arsenal.missing(inventory, weapon) > 0) startReload();
    else notify(`Sin munición (${ammoById(weapon.ammoId)?.name ?? 'balas'}). La armería vende cajas.`, 2200);
    return;
  }
  // Un cambio de cargador no se interrumpe; los cartuchos sueltos, sí.
  if (reload && weapon.reloadMs) return;
  reload = null;
  arsenal.spend(weapon.id);
  attackDelay = weapon.cooldownMs / 1000;
  player.fire();
  sound.play(GUN_SOUND[weapon.id] ?? 'pistol', null, { gain: weapon.auto ? 0.7 : 0.9 });
  if (weapon.ammoId === 'ammo_shells') {
    sound.play('pump', null, { gain: 0.5, delay: 0.19 });
    sound.play('hull', null, { gain: 0.3, delay: 0.85 });
  } else sound.play('casing', null, { gain: 0.22, delay: 0.42 });
  // El brazo sube ya: la bala sale de donde se ve la boca del cañón.
  player.update(0, { x: 0, z: 0, run: false }, is3d() ? view : iso.basis, footWorld);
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
  const dirX = aim.dx / length;
  const dirZ = aim.dz / length;
  const power = weaponHold(weapon.id).kick;
  player.muzzleWorld(muzzleAt);
  fx.shot(muzzleAt, dirX, dirZ, power);
  fx.casing(player.ejectWorld(shotEnd), dirX, dirZ, weapon.ammoId === 'ammo_shells');
  showShot(outcome, weapon.damage, aimedCar);
  kickCamera(0.03 + power * 0.035, dirX, dirZ);
  let hits = 0;
  let victim: NpcAgent | null = null;
  for (const [agent, damage] of outcome.damageByAgent) {
    if (!npcs.damageAgent(agent, damage, dirX, dirZ)) continue;
    hits += 1;
    if (!victim || agent.role === 'police') victim = agent;
  }
  // Un disparo en público siempre alerta; acertar a alguien es además agresión.
  commit('gunfire', px, pz, 22, true);
  if (hits > 0) reportAssault(victim, px, pz);
  crowd.gunshot(px, pz);
  traffic.alarm(px, pz);
  refreshHudNow();
}

/** Coche al que se puede subir: el más cercano, vacío o con alguien a quien sacar. */
function carAtHand(px: number, pz: number): Vehicle | null {
  let best: Vehicle | null = null;
  let closest = 3.4;
  for (const car of fleet) {
    const dist = Math.hypot(car.x - px, car.z - pz);
    const driven = traffic.driverOf(car) !== null;
    if (dist >= closest || !car.canEnter(px, pz) || player.floor !== 0 || (driven && Math.abs(car.speed) > 2.5)) continue;
    best = car;
    closest = dist;
  }
  return best;
}

function toggleVehicle(): void {
  if (vehicle.occupied) {
    const exit = vehicle.exit(world);
    if (!exit) return;
    player.reset(exit.x, exit.z, world.groundAt(exit.x, exit.z));
    player.root.visible = true;
    sound.play('doorOpen', vehicle, { gain: 0.5 });
    sound.play('doorShut', vehicle, { gain: 0.6, delay: 0.45 });
    return;
  }
  const car = carAtHand(player.position.x, player.position.z);
  if (!car) return;
  const before = vehicle;
  vehicle = car;
  const stolen = traffic.driverOf(car) !== null;
  if (stolen && !traffic.evict(car)) {
    vehicle = before;
    return;
  }
  car.speed = 0;
  car.enter(player.position.x, player.position.z);
  // Ya ocupado: así el propio coche no tapa la vista a los testigos.
  if (stolen) commit('theft', car.x, car.z, 16);
  sound.play('doorOpen', vehicle, { gain: 0.5 });
  sound.play('doorShut', vehicle, { gain: 0.6, delay: 0.3 });
}

// ------------------------------------------------------------------- input

const keys = new Set<string>();
window.addEventListener('keydown', (event) => {
  keys.add(event.code);
  if (event.code === 'KeyM' && !event.repeat) notify(sound.toggle() ? 'Sonido apagado.' : 'Sonido encendido.', 1400);
  if (event.code === 'Escape' && dialogOpen()) {
    closeDialog();
    return;
  }
  if (dialogOpen()) return;
  if (event.code === 'KeyR' && !event.repeat) startReload();
  if (!event.repeat && downFor < 0) {
    if (vehicle.occupied) {
      if (event.code === 'KeyG') {
        sound.play('horn', vehicle, { gain: 0.8, reach: 40 });
        crowd.honked(vehicle.x, vehicle.z, vehicle.heading);
      }
    } else if (event.code === 'KeyG') crowd.greeted(presence);
    else if (event.code === 'KeyH') crowd.questioned(presence);
    else if (event.code === 'KeyB') crowd.provoked(presence);
  }
  if (event.code === 'KeyP' && !event.repeat) resetPlayer();
  if (GROUND_VIEWS && event.code === 'KeyO' && !event.repeat) cycleView();
  if (event.code === 'KeyT' && !event.repeat) {
    cycle.hour = (cycle.hour + 3) % 24;
    cycle.update(0);
    renderer.shadowMap.needsUpdate = true;
    notify(`Hora: ${cycle.label}`);
  }
  // F: interacción contextual única (coche, armería, armas del suelo).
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
    if (!vehicle.occupied && !event.repeat && downFor < 0) player.jump();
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
  } else if (event.button === 1) {
    // Botón central: girar la cámara. Se anula el autodesplazamiento del navegador.
    event.preventDefault();
    mouse.middle = true;
  } else if (event.button === 2) {
    mouse.right = true;
  }
});
window.addEventListener('mouseup', (event) => {
  if (event.button === 0) mouse.left = false;
  if (event.button === 1) mouse.middle = false;
  if (event.button === 2) mouse.right = false;
});
window.addEventListener('mousemove', (event) => {
  if (mouse.middle && !is3d()) iso.rotateBy(event.movementX, event.movementY);
  mouse.x = event.clientX;
  mouse.y = event.clientY;
  if (is3d() && document.pointerLockElement) view.look(event.movementX, event.movementY);
});
renderer.domElement.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('blur', () => {
  keys.clear();
  mouse.left = false;
  mouse.right = false;
  mouse.middle = false;
});
window.addEventListener('wheel', (event) => {
  if (is3d()) view.zoomBy(event.deltaY);
  else iso.zoomBy(event.deltaY);
}, { passive: true });

function resetPlayer(): void {
  const y = world.groundAt(SPAWN.x, SPAWN.z);
  player.reset(SPAWN.x, SPAWN.z, y);
  iso.snapTo(new THREE.Vector3(SPAWN.x, y + 1, SPAWN.z));
  attackDelay = 0;
}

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
const UP = new THREE.Vector3(0, 1, 0);
const sunDir = new THREE.Vector3();
const sunRight = new THREE.Vector3();
const sunUp = new THREE.Vector3();
const shadowAt = new THREE.Vector3();
let lastShadowX = Number.NaN;
let lastShadowY = Number.NaN;
let lastShadowZ = Number.NaN;
let lastCuts = -1;
let lastGhosts = -1;

iso.snapTo(new THREE.Vector3(player.position.x, player.position.y + 1, player.position.z));

function frame(): void {
  const now = performance.now();
  const dt = Math.min((now - clock.last) / 1000, 0.05);
  clock.last = now;
  step(dt, now);
  draw();
  requestAnimationFrame(frame);
}

function draw(): void {
  renderer.info.reset();
  renderer.render(scene, activeCamera());
}

function step(dt: number, now: number): void {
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
  updateReload(dt);
  updateSwing(dt);
  syncEquippedWeapon();
  if (toastUntil > 0 && performance.now() >= toastUntil) {
    hud.toast.hidden = true;
    toastUntil = 0;
  }

  countFleet();
  const onFoot = !vehicle.occupied;
  const able = downFor < 0;
  const aiming = onFoot && able && mouse.right && !dialogOpen();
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
    const hits = vehicle.update(dt, !able ? { throttle: 0, steer: 0, boost: false, brake: true } : {
      throttle: (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
      steer: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
      boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      brake: keys.has('Space'),
    }, traffic.around(vehicle), npcs.agents);
    runOver(hits);
    if (vehicle.crash > 1.5) crashCar(vehicle, true);
    player.position.set(vehicle.x, vehicle.y, vehicle.z);
    player.sit(vehicle.root, DRIVER_SEAT, vehicle.steerAngle);
  } else {
    player.update(dt, input, is3d() ? view : iso.basis, strollWorld);
    // Mantener pulsado el click izquierdo repite el ataque/disparo según la cadencia.
    if (mouse.left && !dialogOpen()) tryAttack(true);
  }

  // Mira de apuntado bajo el cursor mientras se mantiene el click derecho.
  if (reticle.hidden === aiming) reticle.hidden = !aiming;
  if (aiming) {
    reticle.style.left = `${is3d() ? window.innerWidth / 2 : mouse.x}px`;
    reticle.style.top = `${is3d() ? window.innerHeight / 2 : mouse.y}px`;
  }

  if (!homeCar.occupied) homeCar.rest(dt);
  const armed = onFoot && able && arsenal.equipped(inventory)?.weapon.ammoId ? aimDirection() : null;
  if (trafficOn) traffic.update(dt, cycle.hour, npcs.agents, {
    x: player.position.x, z: player.position.z, onFoot: onFoot && able && player.floor === 0 && !world.contains(player.position.x, player.position.z),
    aiming: armed !== null && player.isAiming, dirX: armed?.dx ?? 0, dirZ: armed?.dz ?? 1,
  });
  countFleet();
  for (const car of fleet) updateCarState(car, dt);

  const px = player.position.x;
  const pz = player.position.z;
  if (world.updateChunks(px, pz)) paths.clear();
  paths.obstacles = fleet.filter(carStopped);
  const moving = fleet.filter((car) => !carStopped(car));
  npcs.syncPopulation(world.npcSpawns);
  syncPickups();
  suspect.x = px;
  suspect.z = pz;
  suspect.floor = player.floor;
  suspect.inCar = vehicle.occupied;
  suspect.speed = vehicle.occupied ? Math.abs(vehicle.speed) : player.pace;
  suspect.armed = onFoot && arsenal.equippedId !== null;
  suspect.alive = able;
  const watch = force.update(dt, crime.wantedLevel, suspect);
  const held = onFoot ? arsenal.equipped(inventory)?.weapon : undefined;
  presence.x = px;
  presence.z = pz;
  presence.floor = player.floor;
  presence.speed = suspect.speed;
  presence.weapon = !held ? 'none' : held.ammoId ? 'gun' : 'melee';
  presence.aiming = player.isAiming;
  const facing = aimDirection();
  presence.dirX = facing.dx;
  presence.dirZ = facing.dz;
  presence.inCar = vehicle.occupied;
  presence.alive = able;
  presence.hour = cycle.hour;
  presence.wanted = crime.wantedLevel;
  presence.cars = moving;
  updatePlaces(px, pz);
  crowd.populate(world.zone.population, presence, dt);
  crowd.update(dt, presence);
  npcs.update(dt, crowdWorld, px, pz, moving);
  settleFallen();
  if (watch.arrest) arrestPlayer();
  updateHealth(dt);

  // Llevar a la vista un arma sin licencia delante de la policía es delito.
  if (onFoot && !dialogOpen()) {
    const equipped = arsenal.equipped(inventory);
    illegalSeenTimer = Math.max(0, illegalSeenTimer - dt);
    if (equipped && !equipped.legal && illegalSeenTimer <= 0) {
      const seen = policeWatching(px, pz, player.floor);
      if (seen > 0) {
        crime.report('illegal_weapon', seen, px, pz, now / 1000);
        force.tip(px, pz);
        illegalSeenTimer = 10;
        notify('Un agente te ha visto con un arma sin registrar.', 3600);
      }
    }
  } else {
    illegalSeenTimer = 0;
  }

  const everyone = [...npcs.agents, ...traffic.drivers];
  npcView.sync(everyone, dt, activeCamera().quaternion);
  const me: Speaker = { id: -1, active: onFoot, x: px, z: pz, floor: player.floor, say: crowd.playerSay };
  bubbles.sync([...everyone, me], px, pz, player.floor, (id) => {
    if (id < 0) headAt.copy(player.position).setY(player.position.y + 2);
    else if (!npcView.headPoint(id, headAt)) return null;
    headAt.project(activeCamera());
    if (Math.abs(headAt.x) > 1 || Math.abs(headAt.y) > 1 || headAt.z > 1) return null;
    return [(headAt.x * 0.5 + 0.5) * window.innerWidth, (0.5 - headAt.y * 0.5) * window.innerHeight];
  });
  // Mientras te ven no se olvidan de ti.
  if (!watch.seen) crime.decay(dt, 1.4);

  const inside = !vehicle.occupied && world.contains(px, pz);
  sound.listen(px, pz, is3d() ? view.right : iso.basis.right, inside);
  sound.drive({
    running: vehicle.occupied,
    x: vehicle.x,
    z: vehicle.z,
    speed: vehicle.speed,
    throttle: vehicle.occupied ? vehicle.throttle : 0,
    slip: vehicle.occupied ? vehicle.slip : 0,
    cobbles: world.surfaceAt(vehicle.x, vehicle.z) === 'setts' || world.stepsAt(vehicle.x, vehicle.z),
  }, dt);
  updateDayNight(dt, inside, player.position);
  wind.value += dt;
  if (is3d()) {
    world.showSolid();
    cuts = 0;
  } else {
    cuts = world.updateCutaway(px, pz, player.floor, iso.camera.position);
  }
  if (dialogOpen() && document.pointerLockElement) document.exitPointerLock();
  player.root.visible = view.mode !== 'first';
  viewmodel.root.visible = view.mode === 'first' && !vehicle.occupied;
  viewmodel.update(player.attackProgress, mouse.right, player.stepPhase);
  player.setSilhouette(false);

  shake.multiplyScalar(Math.exp(-14 * dt));
  cameraTarget.set(px, player.position.y + 1.0, pz).add(shake);
  // Dentro de un edificio ya se abren los muros; fuera, la cámara se asoma si
  // un talud o un muro de contención tapa al jugador.
  iso.follow(cameraTarget, dt, inside ? undefined : (from) => world.terrainHides(cameraTarget, from));
  const lens = activeCamera() as THREE.PerspectiveCamera;
  fx.update(dt, (renderer.domElement.height / 2) * lens.projectionMatrix.elements[5]!, 1 - cycle.night);
  const eye = is3d() ? 6 : iso.camera.position.distanceTo(cameraTarget);
  mistUniforms.uMistFocus.value.set(px, player.position.y, pz, eye);
  mistUniforms.uMistAir.value.z = wind.value;
  if (is3d()) {
    view.update(dt, {
      position: player.position,
      floor: player.floor,
      indoors: inside,
      aiming,
      heading: vehicle.occupied ? vehicle.heading : null,
    }, world);
  }

  // Sombras estables: el centro se ajusta al texel en los ejes de la propia luz.
  sunDir.copy(cycle.sunOffset).normalize();
  sunRight.crossVectors(UP, sunDir).normalize();
  sunUp.crossVectors(sunDir, sunRight);
  shadowAt.set(px, player.position.y, pz);
  const across = shadowAt.dot(sunRight);
  const along = shadowAt.dot(sunUp);
  shadowAt
    .addScaledVector(sunRight, Math.round(across / shadowTexel) * shadowTexel - across)
    .addScaledVector(sunUp, Math.round(along / shadowTexel) * shadowTexel - along);
  sun.target.position.copy(shadowAt);
  sun.position.copy(shadowAt).add(cycle.sunOffset);
  const sx = shadowAt.x;
  const sz = shadowAt.z;

  const npcInShadow = npcs.agents.some(
    (a) => a.active && Math.abs(a.x - sx) <= shadowSpan + 2 && Math.abs(a.z - sz) <= shadowSpan + 2,
  );

  if (
    npcInShadow ||
    moving.length > 0 ||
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
  if (vehicle.occupied && vehicle.fuse >= 0) return '¡Arde! F salir';
  if (vehicle.occupied) return Math.abs(vehicle.speed) > 0.35 ? 'Espacio frenar · F salir · G bocina' : 'F salir · G bocina';
  if (dialogOpen()) return '—';
  if (crowd.mark(presence, true)) return 'F atracar';
  const car = carAtHand(px, pz);
  if (car) return traffic.driverOf(car) ? 'F robar el coche' : 'F entrar al coche';
  if (world.isAtGunShopCounter(px, pz, player.floor)) return 'F armería';
  if (pickupNear()) return 'F recoger arma';
  if (crowd.mark(presence)) return 'F atracar';
  const near = crowd.approach(presence);
  if (near) return `G ${crowd.nameOf(near) ? `hablar con ${crowd.nameOf(near)}` : 'saludar'} · H preguntar · B provocar`;
  return '—';
}

function updateHud(inside: boolean): void {
  const px = player.position.x;
  const pz = player.position.z;
  const maxFloor = world.maxFloorAt(px, pz);
  hud.fps.textContent = fps.toFixed(1);
  hud.draws.textContent = `${renderer.info.render.calls}`;
  hud.tris.textContent = `${Math.round(renderer.info.render.triangles / 1000)} k`;
  hud.cell.textContent = `${px.toFixed(1)}, ${pz.toFixed(1)}`;
  hud.building.textContent = inside
    ? (world.buildingAt(px, pz)?.def.id ?? '—').toString()
    : 'calle';
  hud.floor.textContent = `${Math.min(player.floor + 1, maxFloor)} / ${maxFloor}`;
  hud.cut.textContent = inside ? (cuts > 0 ? `sí (${cuts})` : 'no') : 'fuera';
  hud.height.textContent = `${player.position.y.toFixed(2)} m`;
  hud.money.textContent = `${wallet.balance} €`;
  hud.wanted.textContent = crime.wantedLevel > 0 ? '★'.repeat(crime.wantedLevel) : '—';
  hud.health.textContent = `${Math.ceil(health)}`;
  const owned = arsenal.equipped(inventory);
  hud.weapon.textContent = weaponLabel(owned);
  if (!owned) {
    hud.ammo.textContent = '—';
  } else if (owned.weapon.weaponType === 'melee') {
    hud.ammo.textContent = 'cuerpo a cuerpo';
  } else {
    const ammo = ammoById(owned.weapon.ammoId);
    hud.ammo.textContent = ammo
      ? `${arsenal.loaded(owned.weapon.id)} / ${inventory.count(ammo.id)} · ${reload ? 'recargando' : ammo.name}`
      : '—';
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
  /** Coloca a un vecino con un gesto y un carácter; `faceDeg` 0 mira a +Z. */
  stage(id: number, x: number, z: number, faceDeg: number, gesture?: NpcAgent['gesture'], traits?: Partial<Traits>, seconds?: number): void;
  bench(frames?: number): number;
  advance(steps?: number, dtMs?: number): void;
  drive(x: number, z: number, steps?: number): void;
  /** Giro e inclinación en grados y distancia en metros. */
  look(yawDeg: number, pitchDeg: number, distance: number): void;
  /** Vistas a ras de suelo, aún sin tecla: solo para comprobar el cielo. */
  cycleView(): void;
  setHour(hour: number): void;
  /** Quita o devuelve el tráfico, para comparar el rendimiento. */
  traffic(on: boolean): void;
  /** Coloca el coche parado; rumbo en grados. */
  park(x: number, z: number, headingDeg: number): void;
  /** Da un arma registrada con munición y la empuña. */
  /** Volumen de salida y cuántas veces ha sonado cada cosa. */
  sound(): { state: string; peak: number; rms: number; played: Record<string, number> };
  /** Fija el nivel de alerta (0–100). */
  heat(value: number): void;
  arm(weaponId: string): void;
  pick(sx: number, sy: number): Array<Record<string, unknown>>;
  state(): {
    x: number;
    z: number;
    y: number;
    floor: number;
    cuts: number;
    fps: number;
    camera: { yaw: number; pitch: number; distance: number };
    draws: number;
    triangles: number;
    building: number | null;
    ghosts: number[];
    cam: [number, number, number];
    vehicle: { x: number; y: number; z: number; pitch: number; heading: number; speed: number; occupied: boolean; health: number; flat: boolean[]; fuse: number; wrecked: boolean };
    traffic: { out: boolean; driver: number | null; x: number; z: number; speed: number; wait: number; panic: number; health: number; wrecked: boolean; occupied: boolean }[];
    health: number;
    police: { id: number; x: number; z: number; aiming: boolean; shots: number }[];
    money: number;
    heat: number;
    wanted: number;
    dialog: DialogMode;
    pickups: string[];
    licenses: string[];
    aiming: boolean;
    loaded: number;
    reloading: boolean;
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
      act: string | null;
      gesture: string | null;
      say: string | null;
    }>;
  };
}

const api: CtaApi = {
  ready: true,
  teleport(x: number, z: number, floor = 0): void {
    const y = world.groundAt(x, z);
    player.reset(x, z, y);
    if (floor > 0) {
      player.position.y = y + floor * FLOOR_M + 0.04;
      player.floor = floor;
    }
    iso.snapTo(new THREE.Vector3(x, y + 1 + floor * FLOOR_M, z));
  },
  stage(id, x, z, faceDeg, gesture, traits, seconds) {
    const agent = npcs.agents.find((a) => a.id === id);
    if (agent) crowd.stage(agent, x, z, THREE.MathUtils.degToRad(faceDeg), gesture, traits, seconds);
  },
  project(x: number, y: number, z: number): [number, number] {
    const v = new THREE.Vector3(x, y, z).project(iso.camera);
    return [(v.x * 0.5 + 0.5) * window.innerWidth, (-v.y * 0.5 + 0.5) * window.innerHeight];
  },
  bench(count = 8): number {
    const start = performance.now();
    for (let i = 0; i < count; i += 1) draw();
    return (performance.now() - start) / count;
  },
  advance(steps = 30, dtMs = 16.7): void {
    let t = performance.now();
    for (let i = 0; i < steps; i += 1) {
      t += dtMs;
      step(dtMs / 1000, t);
    }
    draw();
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
  look(yawDeg: number, pitchDeg: number, distance: number): void {
    iso.look(yawDeg, pitchDeg, distance);
  },
  cycleView,
  traffic(on: boolean): void {
    trafficOn = on;
    for (const t of traffic.cars) t.car.root.visible = on && t.out;
  },
  park(x: number, z: number, headingDeg: number): void {
    newCar();
    if (vehicle.occupied) vehicle.occupied = false;
    vehicle = homeCar;
    vehicle.x = x;
    vehicle.z = z;
    vehicle.heading = THREE.MathUtils.degToRad(headingDeg);
    vehicle.settle(world);
  },
  sound() {
    return { ...sound.level(), played: Object.fromEntries(sound.played) };
  },
  heat(value: number): void {
    crime.heat = value;
  },
  arm(weaponId: string): void {
    const weapon = weaponById(weaponId);
    if (!weapon) return;
    inventory.add(weapon, 1, { serial: registry.register(weapon).serial, legal: true });
    const ammo = ammoById(weapon.ammoId);
    if (ammo) inventory.add(ammo, 60);
    arsenal.load(inventory, weapon);
    arsenal.equip(inventory, weaponId);
    syncEquippedWeapon();
  },
  setHour(hour: number): void {
    cycle.hour = hour;
    cycle.update(0);
    renderer.shadowMap.needsUpdate = true;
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
      camera: { yaw: iso.yaw, pitch: iso.pitch, distance: iso.distance },
      draws: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      building: world.buildingAt(player.position.x, player.position.z)?.def.id ?? null,
      ghosts: world.ghostIds,
      cam: [iso.camera.position.x, iso.camera.position.y, iso.camera.position.z],
      vehicle: {
        x: vehicle.x,
        y: vehicle.y,
        z: vehicle.z,
        pitch: vehicle.pitch,
        heading: vehicle.heading,
        speed: vehicle.speed,
        occupied: vehicle.occupied,
        health: vehicle.health,
        flat: [...vehicle.flat],
        fuse: vehicle.fuse,
        wrecked: vehicle.wrecked,
      },
      traffic: traffic.cars.map((t) => ({
        out: t.out, driver: t.driver?.id ?? null, x: +t.car.x.toFixed(2), z: +t.car.z.toFixed(2), speed: +t.car.speed.toFixed(2), wait: +t.wait.toFixed(1), panic: +t.panic.toFixed(1),
        health: Math.round(t.car.health), wrecked: t.car.wrecked, occupied: t.car.occupied,
      })),
      health,
      police: force.officers.map((a) => ({ id: a.id, x: a.x, z: a.z, aiming: a.gun?.aiming ?? false, shots: a.gun?.shots ?? 0 })),
      money: wallet.balance,
      heat: crime.heat,
      wanted: crime.wantedLevel,
      dialog: dialogMode,
      pickups: world.weaponPickups.filter((p) => !pickedPickups.has(p.id)).map((p) => p.id),
      licenses: registry.list().map((record) => `${record.serial}:${record.weaponId}`),
      aiming: player.isAiming,
      loaded: arsenal.equippedId ? arsenal.loaded(arsenal.equippedId) : 0,
      reloading: reload !== null,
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
          act: crowd.minds.get(agent)?.act ?? null,
          gesture: agent.gesture ?? agent.base ?? null,
          say: agent.say?.text ?? null,
        })),
    };
  },
};
(window as unknown as { __cta: CtaApi }).__cta = api;

requestAnimationFrame(frame);
