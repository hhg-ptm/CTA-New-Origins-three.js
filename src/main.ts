import type { BodyPart } from './core/ragdoll';
import type { SceneKind } from './game/scenes';
import * as THREE from 'three';
import { loadModel } from './render/model';
import './style.css';
import './ui/phone.css';
import './ui/phoneWeb.css';
import { Phone } from './ui/phone';
import { PhoneApps, type Friend, type MyCar } from './ui/phoneApps';
import type { Trip } from './game/web';
import { DOCTOR_FEE, Errands, FIX_FEE, GARAGE_MAX, Inbox, lawyerFee, Ledger, newsOf, taxiFare, TOW_FEE } from './game/phone';
import { loading } from './ui/loading';
import { closeTo, nearby } from './core/around';
import { store } from './core/storage';
import { SteadyLoop } from './core/steadyLoop';
import { FIRST_MONEY, FLOOR_M, PLAYER, START_MONEY } from './config';
import { comeBack, entered, likelySpot } from './save/entry';
import { Armoury } from './game/armoury';
import { GunRack } from './street/gunRack';
import { HomeLife } from './street/homeLife';
import { Lifts } from './street/lifts';
import type { SavedCar, SaveGame } from './save/format';
import type { Marks } from './save/moments';
import { resume } from './save/resume';
import { Saving } from './save/saving';
import { capture, kindOf, tuningOf, type Now, type Parts } from './save/snapshot';
import { CreativeNote } from './ui/creativeNote';
import { SavedNote } from './ui/savedNote';
import { IsoCamera } from './render/camera';
import { drawOrder } from './render/drawOrder';
import { DayNight } from './render/daynight';
import { lampGlow, lampHead } from './world/lamps';
import { inReach } from './world/reach';
import { trackBed } from './world/decks';
import { Flats } from './flats/flats';
import { listingOf, LISTINGS } from './flats/listings';
import { Domicile } from './estate/domicile';
import { Decorating } from './street/decorating';
import { ALOFT, HomeDesk, wakingIn } from './street/flat';
import { DecorateUi } from './ui/decorate';
import { icon } from './ui/icons';
import { PieceShots } from './ui/pieceShots';
import { wardrobeTabs } from './ui/wardrobe';
import { CACERES } from './world/zones/caceres';
import { nearestStation, type Station } from './world/zones/caceres-policia';
import { nearestWard } from './world/zones/caceres-hospitales';
import { HIGH_M, LOW_M, Stretcher } from './render/stretcher';
import { PROTOTIPO } from './world/zones/prototipo';
import { installGrade } from './render/grade';
import { CloudMap, createSky } from './render/sky';
import { lightSigns } from './render/signs';
import { ClubShow, onDanceFloor } from './render/clubShow';
import { compileShadow, shadowDoubles, shadowStandIns, standIn } from './render/rehearsal';
import { shineIndoors } from './render/windows';
import { FallenParts } from './render/fallenParts';
import { CarWear } from './render/carWear';
import { GunFx, type Surface } from './render/gunfx';
import { HIT_AT, SHELL_S } from './game/hold';
import { VIEW_MODES, Viewpoint, type ViewMode } from './render/viewpoint';
import { Materials, wind } from './render/materials';
import { REFILL_S, rummage, Rummaged, SEARCH_S, someoneHome, STASHES, Swag, STASH_REACH, type Stash } from './game/loot';
import { wetness } from './render/wetness';
import { Soaked } from './render/soaked';
import { undressing, type Step } from './render/undress';
import type { CarDoors } from './render/carDoor';
import { BROOK, POND, POOL_BLUE, POOL_CLEAR, SPRAY, ripple } from './render/water';
import { crossingFace } from './world/fixtures';
import { DriftingLeaves, Rain } from './render/rain';
import { BeamStops, Headlights, riseAhead, shineOn } from './render/headlights';
import { Weather, type Sky } from './game/weather';
import { installMist, mistUniforms } from './render/mist';
import { drawScale, Finish } from './render/finish';
import { restful, settled } from './render/idle';
import { Pace } from './render/pace';
import { countLamps, installSunShade, SPAN, SunShade } from './render/sunShade';
import { buildHorizon } from './world/horizon';
import { Distance } from './world/distance';
import { FarTraffic } from './game/farCars';
import { MIDDLE_RADIUS, World } from './world/world';
import { NEAR_M, ParkedCars, type ParkedCar } from './game/parkedCars';
import { Player, type CollisionWorld } from './player/player';
import { Inventory } from './game/inventory';
import { Market, Wallet } from './game/economy';
import { Doorman } from './game/doorman';
import { OVER_M, roundBody, StepOver, touches } from './game/fallen';
import { Accidents, bikeHarm, carHarm, closing, headlong, RECEIVED, RECEIVED_BIKE, THROWN_MS } from './game/impact';
import { Rummage } from './player/rummage';
import { lidMove, TRUNK_OPEN_S, TRUNK_SHUT_S, trunkOpen, trunkShut, type TrunkWork, UNLATCH_S } from './core/trunkWork';
import { parcel } from './render/trunkLid';
import { BOARD_S, CAP_S, DON_S, LIFT_S, liftWork, HAUL_S, PUSH, BLOWS, BREAK_S, breakWork, type DoorWork, GATE_PUSH_S, GATE_S, GATE_SHUT_S, gateShutWork, gateWork, LATCH_S, OPEN_S, openWork, REACH_IN_S, SHUT_S, shutWork, UNLOCK_S } from './core/ride';
import { houseLock, LockPick } from './game/lock';
import type { Vec2 } from './core/geom';
import { nearestOnRoad } from './core/roads';
import { from, STOREY_M } from './core/level';
import { strike } from './core/raycast';
import { CrimeTracker, finesOf, gravity, type CrimeKind } from './game/crime';
import { Manhunt, type Guise } from './game/manhunt';
import { NpcManager, type NpcAgent } from './game/npc';
import { Upstairs, type Storeys } from './game/upstairs';
import { PoliceForce, type Suspect } from './game/police';
import { Bubbles, type Speaker } from './game/bubbles';
import { Crowd, type Presence } from './game/mind';
import { personOf, type Traits } from './game/persona';
import { findPlaces, SURVEY_M, surveyPlaces, type Places } from './game/places';
import { PathGrid, Walker } from './core/path';
import { Sound } from './audio/sound';
import type { SoundName } from './audio/synth';
import { corners as hiddenCorners, kerbs, Landing } from './game/landing';
import { Medics } from './game/medics';
import { Patrols, UNITS_BY_LEVEL } from './game/patrol';
import { SpikeStrips } from './render/spikes';
import { ambulanceLivery, NATIONAL_BLUE, nationalLivery, policeLivery } from './render/livery';
import { NpcView } from './game/npcView';
import { Traffic, trafficAt, type PlayerBody } from './game/traffic';
import { Bus, Buses } from './game/buses';
import { berthAt, Cargo, CLIMB_S, seatsOf } from './game/cargo';
import { Train } from './game/train';
import { FARE, inService } from './game/timetable';
import { minutesTo } from './game/stopTalk';
import { StopScreen } from './render/stopScreen';
import { Bather } from './render/swimwear';
import { Tipsy } from './core/tipsy';
import { Glass } from './street/glass';
import { DRINKS, type Drink } from './game/drinks';
import { GLASSWARE } from './game/props';
import { DAY_MINUTES } from './render/daynight';
import { basinOf, toWater, type Basin } from './world/estates/basin';
import { Telly } from './render/telly';
import { Soaking } from './render/soaking';
import { Washing } from './render/washing';
import { SCREEN, SHOWER } from './world/estates/decor';
import { Visits } from './street/visits';
import { studyScreen, type Wealth } from './ui/studyScreen';
import { placeName } from './empire/catalog';
import { CAR_BAYS, CAR_PAINT, Story, WORKSHOP } from './game/story';
import { Signals } from './core/signals';
import { isRoad } from './world/zone';
import { SignalLamps, signalsOf } from './world/signalPosts';
import type { Aboard } from './game/buses';
import { learnShape } from './game/carShape';
import { BLAST_M, blastHarm, footCollisionWorld, road, Vehicle, NUDGE, type Struck } from './game/vehicle';
import {
  AMMO_CATALOG,
  Arsenal,
  SHOP_WEAPONS,
  WEAPON_CATALOG,
  WeaponRegistry,
  addIllegalWeapon,
  ammoById,
  ammoPackPrice,
  buyAmmoPack,
  buyShopWeapon,
  confiscateIllegalWeapons,
  licensed,
  findMeleeTarget,
  CHEST_M,
  HEAD_R, PART_HARM,
  PART_Y,
  partAt,
  firstWallDistance,
  GUN_M,
  shotLine,
  rayCircleT,
  pierces,
  PLATE_LEAST,
  PLATE_LEFT,
  resolveShot,
  sellRegisteredWeapon,
  weaponById,
  type ShotOutcome,
  type WeaponDef,
  hitChance,
  jolt,
  spreadNow,
  steadied,
} from './game/weapons';
import { Reticle } from './ui/reticle';
import { createDroppedModel, createWeaponModel, createWeaponPickupModel, weaponHold } from './game/weaponView';
import { GroundWeapons, type Dropped } from './game/groundWeapons';
import { CARRY, POCKETS, reachOf, regain, release, rivals, roomFor, Slots } from './game/loadout';
import { illegalShown, OpenCarry } from './game/openCarry';
import { SeatGuns } from './game/seatGuns';
import { swapScreen } from './ui/swap';
import { gripHand } from './game/gripHands';
import { localToWorld, type Building } from './world/building';
import { isShop, PICKUP_RADIUS, type ShopKind } from './world/shops';
import { Bike, createVehicle, SPILL_MS } from './game/bike';
import { helmetFor } from './render/physique';
import { CAR_KINDS, CAR_MODELS, CIVIL_KINDS, STREET_KINDS, type CarKind, isNational, isPolice } from './game/carModels';
import { lifeOf, portrait } from './game/life';
import { Dogs } from './game/dogs';
import { CornerView } from './game/cornerView';
import { TalkCard } from './ui/talkCard';
import { BREEDS, breedOf, DogFigure } from './render/dogFigure';
import { GatherView } from './game/gatherView';
import { GOODS_ON_SALE, type Good } from './game/goods';
import { clockText, clubOpen } from './game/hours';
import { Bindings, type Action } from './ui/bindings';
import { FullScreen, guardKeys, isShortcut } from './ui/keyGuard';
import { h, keycap } from './ui/dom';
import { Hud, type Prompt } from './ui/hud';
import { CityMap } from './ui/cityMap';
import { zoneInks } from './ui/zoneMap';
import { MapScreen } from './ui/mapScreen';
import { Minimap, type MapNow } from './ui/minimap';
import { Creative, FLY, freeSpot } from './game/creative';
import { footGraph, Guide, roadGraph, Wayfinder } from './core/navigate';
import { PauseMenu } from './ui/menu';
import { CarOrders, depositOf, Trial, TRIAL_S } from './game/carOrders';
import { gauge, gunGauge, Impound, inventoryText, TOW_S } from './game/trunk';
import { storeOffers, takeOffers, trunkScreen, type TrunkDesk } from './ui/trunkScreen';
import { claimFee, plateOf, refusal, registrable } from './game/papers';
import { SirenWatch } from './game/sirenWatch';
import { aislesOf, barberTabs, carOffers, claimTab, clothesTabs, bathTab, dealerTabs, garageTabs, type CarAngle, type Closet, type OwnCar } from './ui/counters';
import type { Mood } from './core/expression';
import { moodOfLine } from './game/moods';
import { PLAYER_FACE, STARTING_GARMENTS, describeOutfit, outfitKey } from './game/style';
import { rideClassOf, styleOf, type PlayerLook } from './game/npc-mind/social';
import { dayOf } from './game/npc-mind/schedule';
import { CARS_ON_SALE, FINISHES, repairPrice, stock, type CarOnSale, type Tuning } from './game/tuning';
import { pointInPolygon, rotate } from './core/geom';
import { inHall, toHall } from './world/halls';
import { barrioAt } from './empire/barrios';
import { Crews } from './street/crews';
import { Keys } from './street/keys';
import { Haulage } from './street/haulage';
import { PremisesMarks } from './street/premisesMarks';
import { SaleMarks } from './street/saleMarks';
import { PremisesDesk } from './street/desk';
import { SITES } from './world/zones/caceres-locales';
import { LUXURY_LIFTS, LUXURY_UPSTAIRS } from './world/zones/caceres-lujo';
import { ADDRESSES, PROPERTIES } from './world/zones/caceres-propiedades';
import { goodPicture } from './ui/premisesScreen';
import { Meetings } from './street/meetings';
import { Raids } from './street/raid';
import { crewShot, type ShotGame } from './street/shots';
import { Tasks } from './street/tasks';
import { inMall } from './world/mall';
import { mallBays, mallPoint } from './world/mallPlan';
import { BAY_REACH } from './world/premises';
import { Profiler, type Profile } from './render/profiler';
import { ShopLife } from './game/shopLife';
import { PLAYER_OUTFIT, type Outfit } from './render/outfit';
import { ShopUi, type Offer, type ShopSign, type ShopTab, type Stat } from './ui/shop';
import { painted } from './render/paintAhead';
import { Thumbs } from './ui/thumbs';
import { LockUi } from './ui/lockpick';
import { WeaponWheel, type WheelItem } from './ui/wheel';
import type { Bay, DealerDef, GarageDef, PickupSpawn } from './world/zone';

const mount = document.getElementById('viewport');
if (!mount) throw new Error('Falta #viewport en index.html');
const viewport: HTMLElement = mount;

function element(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Falta #${id} en index.html`);
  return node;
}

const ui = element('ui');
/** Medidas de rendimiento, con su propia tecla. */
const debugPanel = h('div.debug', { hidden: true });
const reticle = new Reticle(element('reticle'));

// ------------------------------------------------------------------ renderer

/** Se cumple cuando han llegado los modelos; también si alguno falla, para no esperar para siempre. */
const modelsReady = new Promise<void>((resolve) => { THREE.DefaultLoadingManager.onLoad = resolve; });
THREE.DefaultLoadingManager.onProgress = (_url, done, total) => loading.show('Llegan los vecinos y los coches…', 0.4 + 0.3 * (done / total));

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
installGrade(renderer);
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
// Se reinicia a mano en cada fotograma para contar también el pase de sombras.
renderer.info.autoReset = false;
// Preguntar si cada sombreador compiló obliga a esperarlo: solo interesa mientras se programa.
renderer.debug.checkShaderErrors = import.meta.env.DEV;
renderer.setOpaqueSort(drawOrder);
viewport.appendChild(renderer.domElement);
/** La escena se dibuja aparte, con más píxeles, y aquí se reduce y se remata. */
const finish = new Finish(renderer);

// Antes de compilar ningún material.
installMist();
installSunShade();
const scene = new THREE.Scene();

const iso = new IsoCamera();
iso.resize(window.innerWidth, window.innerHeight);

const view = new Viewpoint();
view.resize(window.innerWidth, window.innerHeight);
scene.add(view.camera);
/** Probándose ropa se mira desde fuera, sea cual sea la cámara. */
const is3d = (): boolean => view.mode !== 'iso' && stageAt === null;
/** La cámara de dentro del ascensor, mientras se viaja. */
let cabinLens: THREE.PerspectiveCamera | null = null;
const activeCamera = (): THREE.PerspectiveCamera => cabinLens ?? (is3d() ? view.camera : iso.camera);
const SKY = new THREE.Color(0xd8c6dc);
const haze = new THREE.Fog(SKY, 25, 75);
// Fog copia el color: se comparte el objeto para que siga a la hora del día.
haze.color = SKY;
scene.background = SKY;
scene.fog = haze;

const VIEW_NAMES: Record<ViewMode, string> = { iso: 'Cámara desde arriba', third: 'Cámara en tercera persona', first: 'Cámara en primera persona' };
const VIEW_KEY = 'cta-camara';

function setView(mode: ViewMode): void {
  if (view.mode === 'iso' && mode !== 'iso') {
    // Se sigue mirando hacia donde se miraba desde arriba; en coche, al frente.
    const ridden = vehicle.occupied ? vehicle : carrier();
    view.face(ridden ? ridden.heading : Math.atan2(iso.basis.forward.x, iso.basis.forward.z));
  }
  view.mode = mode;
  view.pinned = null;
  if (mode === 'iso') freeMouse();
  else holdMouse();
  applyDaylight();
  shade.refresh();
}

function cycleView(): void {
  setView(view.next);
}

/** La tecla: cambia, avisa y se queda para la próxima partida. */
function switchView(): void {
  cycleView();
  store.setItem(VIEW_KEY, view.mode);
  notify(VIEW_NAMES[view.mode], 1800);
}

/** Lo que se maneja con el cursor: con eso delante no se le quita. */
const cursorNeeded = (): boolean => !is3d() || dialogOpen() || phone.open;
/** Lo hemos soltado nosotros, y no la tecla Escape del navegador. */
let mouseFreed = true;
function holdMouse(): void {
  if (cursorNeeded() || document.pointerLockElement) return;
  // Tras pulsar Escape, el navegador no lo devuelve hasta pasado un segundo: se le pide otra vez, y si no, con un clic.
  void Promise.resolve(renderer.domElement.requestPointerLock()).catch(() => {
    window.clearTimeout(askAgain);
    askAgain = window.setTimeout(() => {
      if (cursorNeeded() || document.pointerLockElement || !document.hasFocus()) return;
      void Promise.resolve(renderer.domElement.requestPointerLock()).catch(() => notify('Haz clic en el juego para volver a mirar con el ratón.', 4000));
    }, 1400);
  });
}
let askAgain = 0;
/** `Escape` sigue pulsada tras cerrar algo con ella: capturar ahora el ratón haría que el navegador lo soltara y abriera la pausa. */
let escapeHeld = false;
/** Cuándo ha abierto la pausa el propio navegador al soltar el ratón. */
let pausedAt = -Infinity;
function freeMouse(): void {
  mouseFreed = true;
  if (document.pointerLockElement) document.exitPointerLock();
}
let cursorWas = true;
/** Al abrir un menú o el móvil se suelta el ratón, y al cerrarlo se recupera. */
function tendMouse(): void {
  const needed = cursorNeeded() || escapeHeld;
  // Con el juego parado nadie quita la mira, y con ella puesta no se ve el cursor.
  if (dialogOpen()) reticle.show(null);
  if (needed && document.pointerLockElement) freeMouse();
  else if (!needed && cursorWas) holdMouse();
  cursorWas = needed;
}
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) {
    mouseFreed = false;
    return;
  }
  // Escape con el ratón capturado no llega al juego: se abre la pausa, como sin capturar.
  if (!mouseFreed && !cursorNeeded()) {
    releaseInput();
    pausedAt = performance.now();
    menu.show();
  }
  mouseFreed = true;
});

// -------------------------------------------------------------------- luces

const hemi = new THREE.HemisphereLight(0x9fb6cc, 0x2a2622, 1.15);
scene.add(hemi);

const shade = new SunShade(renderer, scene);
const { sun } = shade;
sun.position.set(-20, 14, 16);

const ambient = new THREE.AmbientLight(0x8899aa, 0.25);
scene.add(ambient);

const pixels = await painted;
const clouds = new CloudMap(pixels?.puffs);
const sky = createSky(SKY, sun.position, clouds);
sky.visible = false;
scene.add(sky);
// Reflejos suaves del cielo en metal y cristal.
const skyOnly = new THREE.Scene();
skyOnly.add(createSky(SKY, sun.position));
/** Lo que reflejan los materiales. */
const mirrorSky = (): THREE.Texture => new THREE.PMREMGenerator(renderer).fromScene(skyOnly).texture;
let skyReflection = mirrorSky();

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
/** `?zona=pruebas` abre la zona inventada, con taller y concesionario. */
const inTestZone = new URLSearchParams(location.search).get('zona') === 'pruebas';
const world = new World(new Materials(pixels), inTestZone ? PROTOTIPO : CACERES);
const SPAWN = world.zone.spawn;
/** Barrio que se monta mientras se elige partida: el de la última, que es la que casi siempre se sigue. */
const FIRST = (inTestZone ? null : likelySpot()) ?? SPAWN;
const cityMap = new CityMap(world.zone);
const minimap = new Minimap(cityMap);
const hud = new Hud(minimap.root);
ui.append(hud.root, debugPanel);
const wayfinder = new Wayfinder(roadGraph(world.zone.roads), world.zone.chart ? footGraph(world.zone.chart.foot.nodes, world.zone.chart.foot.links) : null);
/** Ruta marcada en el mapa. */
const guide = new Guide(wayfinder);
/** Resplandor de las farolas en el aire húmedo. Sin revelado: su tono de sombra pintaba de azul todo el cuadrado. */
const haloMaterial = new THREE.SpriteMaterial({ color: 0xffb765, map: haloTexture(), blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false, fog: false });
const haloRoot = new THREE.Group();
scene.add(haloRoot);
/** Foco que alumbra: el de una farola, uno de techo de las naves o uno del centro comercial. */
interface Bulb {
  x: number;
  y: number;
  z: number;
  /** Altura del resplandor, si es de farola. En ellas `y` es `NaN` hasta que se pasa cerca. */
  halo?: number;
}
const lampBulbs: Bulb[] = world.zone.lamps.map((at) => {
  const head = lampHead(at);
  return { x: at.x + head.x, y: NaN, z: at.z + head.z };
});
const bulbs: Bulb[] = [...lampBulbs, ...(world.zone.halls ?? []).flatMap((hall) => (hall.w > 14 ? [-hall.w / 4, hall.w / 4] : [0]).map((u) => {
  const p = rotate(u, -hall.d / 2, hall.angle);
  return { x: hall.x + p.x, y: hall.y + 3.4, z: hall.z + p.z };
})), ...mallBulbs()];
/** Mide la altura de una farola la primera vez que hace falta. */
function hang(bulb: Bulb, i: number): void {
  if (!Number.isNaN(bulb.y)) return;
  const at = world.zone.lamps[i]!;
  const head = lampHead(at);
  bulb.halo = world.terrain.heightAt(at.x, at.z) + head.y - 0.1;
  // El foco de un báculo queda tan alto que apenas llegaría al suelo: su luz sale de más abajo.
  bulb.y = bulb.halo - Math.max(0, head.y - 4.2);
}
/** Luces de techo de las galerías del centro comercial. */
function mallBulbs(): Bulb[] {
  const { mall } = world.zone;
  if (!mall) return [];
  const spots = [27, 56].flatMap((v) => Array.from({ length: 11 }, (_, i) => [52 + i * 13, v] as const)).concat([[52, 41], [109, 41], [193, 3], [204, 3], [202, 20], [202, 34], [202, 48], [202, 62]]);
  return spots.map(([u, v]) => {
    const p = mallPoint(mall, u, v);
    return { x: p.x, y: mall.floor + 4, z: p.z };
  });
}
/** Solo alumbran las farolas más cercanas: cada luz cuesta en todos los píxeles, y en un barrio hay cientos. */
const LIT_LAMPS = 19;
const lampLights = lampBulbs.slice(0, LIT_LAMPS).map((bulb, i) => {
  hang(bulb, i);
  const light = new THREE.PointLight(0xffb45a, 0, world.zone.urban ? 23 : 14, 1.3);
  light.position.copy(bulb);
  scene.add(light);
  return light;
});
/** Árboles y farolas de las calles que solo se ven al fondo. */
const distance = new Distance(world.zone.urban ? world.zone.trees : [], world.zone.urban ? world.zone.lamps.map((at) => { const head = lampHead(at); return { x: at.x + head.x, y: world.terrain.baseHeightAt(at.x, at.z) + head.y - 0.1, z: at.z + head.z }; }) : [], (x, z) => world.terrain.baseHeightAt(x, z), haloMaterial.map!);
scene.add(distance.root);
const litAt = new THREE.Vector2(Infinity, 0);
const [lampsNear, bulbsNear] = [closeTo(lampBulbs), closeTo(bulbs)];
function moveLamps(x: number, z: number): void {
  if (Math.hypot(litAt.x - x, litAt.y - z) < 3) return;
  litAt.set(x, z);
  // Hay miles de farolas y se ven unas decenas: los resplandores pasan de unas a otras.
  let shown = 0;
  for (const i of lampsNear(x, z, 90)) {
    const bulb = lampBulbs[i]!;
    if (Math.hypot(bulb.x - x, bulb.z - z) >= 90) continue;
    hang(bulb, i);
    let halo = haloRoot.children[shown];
    if (!halo) {
      halo = new THREE.Sprite(haloMaterial);
      halo.scale.setScalar(4.2);
      haloRoot.add(halo);
    }
    halo.visible = true;
    halo.position.set(bulb.x, bulb.halo!, bulb.z);
    shown += 1;
  }
  for (const halo of haloRoot.children.slice(shown)) halo.visible = false;
  const far = (o: Bulb): number => Math.hypot(o.x - x, o.z - z);
  const near = bulbsNear(x, z, 60).map((i) => bulbs[i]!).filter((o) => far(o) < 60).sort((p, q) => far(p) - far(q)).slice(0, LIT_LAMPS);
  // Las que siguen encendidas no cambian de luz.
  const spare = lampLights.filter((light) => !near.some((o) => light.position.equals(o)));
  for (const o of near) if (!lampLights.some((light) => light.position.equals(o))) spare.pop()?.position.copy(o);
}
/** Luz de interior: sigue al jugador dentro de un edificio. */
const ROOM_TONE = new THREE.Color(0xffe3bd);
const roomLight = new THREE.PointLight(ROOM_TONE, 0, 11, 1);
scene.add(roomLight);
const clubShow = new ClubShow(world.zone.buildings, (x, z) => world.groundAt(x, z));
scene.add(clubShow.root);
let indoorBlend = 0;

const AIR = new THREE.Color(0xc8d2ec);
/** Cielo cubierto: gris de día, y de noche algo más claro que el raso por la luz de la ciudad. */
const OVERCAST = new THREE.Color();
const weather = new Weather();
const rain = new Rain();
scene.add(rain.root);
const beams = new Headlights();
const stops = new BeamStops<Vehicle>();
/** Lo que corta la luz de unos faros a esa altura: otro coche o una pared. */
function lightStop(car: Vehicle, x: number, z: number, y: number): 'car' | 'wall' | null {
  if (fleet.some((o) => o !== car && Math.abs(o.x - x) + Math.abs(o.z - z) < 9 && o.collides(x, z, 0.05))) return 'car';
  if (world.parked?.(x, z, 0.05)) return 'car';
  return world.touches(x, z, 0.05, 0, y) ? 'wall' : null;
}
scene.add(beams.mesh);
const GLOW = new THREE.Color();
const GLOW_OUT = { r: 0, g: 0, b: 0 };
const WARM_SUN = new THREE.Color(0xffe0b8);
function applyDaylight(): void {
  sky.visible = is3d();
  sun.color.copy(cycle.sunColor).lerp(WARM_SUN, 0.5 * (1 - cycle.night));
  const { cloud } = weather;
  sun.intensity = cycle.sunPower * (1 - cloud * 0.86);
  hemi.color.copy(cycle.hemiColor);
  hemi.groundColor.set(0x4a3b42);
  // Cubierto no hay casi sombras: lo que quita el sol lo reparte el cielo.
  hemi.intensity = cycle.hemiPower * (1.3 + cloud * 0.75 * (1 - cycle.night));
  hemi.color.lerp(OVERCAST.setRGB(0.72, 0.76, 0.84), cloud * 0.7 * (1 - cycle.night));
  // De día el aire tira a azul pálido; al amanecer y al atardecer conserva el tono del cielo.
  const noon = Math.max(0, 1 - Math.abs(cycle.hour - 13) / 6.5);
  SKY.copy(cycle.sky).lerp(AIR, 0.75 * noon);
  const pale = 0.42 * (1 - cycle.night) + 0.03;
  SKY.lerp(OVERCAST.setRGB(pale * 0.95, pale, pale * 1.08), cloud * 0.85);
  const dawn = Math.max(0, 1 - Math.abs(cycle.hour - 7.5) / 3.5);
  mistUniforms.uMistAir.value.x = 0.0008 + dawn * 0.0024 + cycle.night * 0.0004 + weather.rain * 0.0032;
  mistUniforms.uMistAir.value.y = 0.08 + dawn * 0.2 + cycle.night * 0.06 + weather.wet * 0.05;
  mistUniforms.uMistSunDir.value.copy(cycle.sunOffset).normalize();
  GLOW.copy(cycle.sunColor).lerp(SKY, Math.min(1, 0.35 + cycle.night * 0.6 + cloud * 0.65)).getRGB(GLOW_OUT, THREE.SRGBColorSpace);
  mistUniforms.uMistSunColor.value.set(GLOW_OUT.r, GLOW_OUT.g, GLOW_OUT.b);
  // Las nubes pasan de verdad: se ve su sombra cruzar la calle.
  mistUniforms.uClouds.value.set(wind.value * 0.012, wind.value * 0.007, (0.42 + cloud * 0.2) * (1 - cycle.night) * (1 - cloud * 0.8));
  Object.assign(finish.mood, { glow: 0.16 + cycle.night * 0.62 + dawn * 0.1, threshold: 0.9 - cycle.night * 0.28, shade: 1 - cycle.night * 0.25 });
  haloMaterial.opacity = cycle.night * 0.5;
  haloRoot.visible = haloMaterial.opacity > 0.02;
  const uniforms = (sky.material as THREE.ShaderMaterial).uniforms;
  uniforms.cover!.value = cloud;
  uniforms.night!.value = cycle.night;
  uniforms.moon!.value = cycle.moon ? 1 : 0;
  (uniforms.sunColor!.value as THREE.Color).copy(cycle.sunColor);
  wetness.uWet.value = weather.wet;
  wetness.uRain.value = weather.rain;
  road.wet = weather.wet;
  wetness.uPondSky.value.copy(SKY).lerp(cycle.zenith, 0.3 * (1 - cloud));
  (uniforms.zenith!.value as THREE.Color).copy(cycle.zenith).lerp(SKY, cloud * 0.8);
  (uniforms.sunDir!.value as THREE.Vector3).copy(cycle.orb);
  renderer.toneMappingExposure = 1.2;
  scene.environment = skyReflection;
  scene.environmentIntensity = 0.42 * (1 - cycle.night * 0.8);
  lampGlow.emissiveIntensity = 0.15 + cycle.night * 2.6;
  for (const light of lampLights) light.intensity = cycle.night * 17;
  world.mats.curtain.emissiveIntensity = cycle.night * 1.1;
  lightSigns(cycle.night);
  shineIndoors(cycle.hour, cycle.night, wind.value, cycle.hemiColor, 0.95 - cycle.night * 0.9);
}
applyDaylight();

let shadowClock = 0;
/** Avanza la hora e ilumina los interiores, que si no quedan a oscuras. */
function updateDayNight(dt: number, indoors: boolean, at: THREE.Vector3): void {
  cycle.update(dt);
  weather.update(dt);
  wetness.uRainClock.value = (wetness.uRainClock.value + dt) % 600;
  crowd.raining = weather.pouring;
  applyDaylight();
  indoorBlend += ((indoors ? 1 : 0) - indoorBlend) * (1 - Math.exp(-6 * dt));
  ambient.intensity = 0.25 + cycle.night * 0.15 + indoorBlend * 0.75;
  roomLight.position.set(at.x, at.y + 2.15, at.z);
  const glow = homes.glow;
  roomLight.distance = glow?.reach ?? 11;
  roomLight.intensity = indoorBlend * (5 + cycle.night * 4) * (glow?.power ?? 1);
  // En una discoteca abierta mandan sus focos.
  const here = indoors ? world.buildingAt(at.x, at.z)?.def ?? null : null;
  clubShow.update(dt, at, here, (def) => clubOpen(def.fit?.club, cycle.hour), (def) => world.buildings.some((b) => b.def === def && !b.ghosted));
  if (glow) roomLight.color.set(glow.color);
  else roomLight.color.lerp(clubShow.mood ?? ROOM_TONE, 1 - Math.exp(-5 * dt));
  if (clubShow.mood) ambient.intensity = 0.4 + indoorBlend * 0.25;
  shadowClock += dt;
  if (shadowClock > 0.5) {
    shadowClock = 0;
    shade.refresh();
  }
}

// ------------------------------------------------------------------ escena

const mats = world.mats;
const horizon = buildHorizon(mats, world.terrain, world.zone.bounds, world.zone.urban);
scene.add(world.root, horizon);
settled(world.root);
shade.fixed.push(world.root, horizon);

/** Cuadros de 8 m con algún árbol: de ahí salen las hojas sueltas. */
const cellOf = (x: number, z: number): string => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
const leafy = new Set(world.zone.trees.map((t) => cellOf(t.x, t.z)));
const leaves = new DriftingLeaves((x, z) => world.groundAt(x, z), (x, z) => leafy.has(cellOf(x, z)));
scene.add(leaves.mesh);
const player = new Player();
player.reset(FIRST.x, FIRST.z, world.groundAt(FIRST.x, FIRST.z));
scene.add(player.root);
loadModel('person').then((figure) => {
  npcView.attachModel(figure);
  player.attachModel(figure, mats);
}).catch((error: unknown) => console.error('No se pudo cargar el personaje:', error));
/** Coche propio, aparcado en su plaza al empezar. */
/** Lo que se adelanta el juego al jugador que va deprisa, y de dónde viene. */
const onward = { x: 0, z: 0 };
const passed = { x: 0, z: 0, vx: 0, vz: 0 };
const homeCar = new Vehicle(world.zone.car);
homeCar.tuning = stock(0x2f5668);
/** Coches del jugador: el primero y los que compre. */
let ownCars: readonly OwnCar[] = [{ car: homeCar, name: 'Tu utilitario', price: 0, home: world.zone.car }];
/** El que lleva el jugador, o el último que llevó. */
let vehicle = homeCar;

/** Estado de cada coche que no hace falta para moverlo: chapa, humo y restos. */
interface Care {
  wear: CarWear | null;
  smoke: number;
  wreck: number;
  /** Lo ha tiroteado el jugador. */
  shot: boolean;
  /** Ya lo ha robado: volver a subirse no es otro delito. */
  stolen: boolean;
  /** Tiene el pestillo quitado, aunque no haya llegado a llevárselo. */
  forced?: boolean;
  /** Ya se ha avisado al que conduce de que arde. */
  warned?: boolean;
}
const cares = new Map<Vehicle, Care>();
function careOf(car: Vehicle): Care {
  let care = cares.get(car);
  if (!care) {
    care = { wear: null, smoke: 0, wreck: 0, shot: false, stolen: false };
    cares.set(car, care);
  }
  return care;
}
/** Los daños visibles se preparan con el primer golpe: la mayoría nunca los usa. */
function wearOf(car: Vehicle): CarWear | null {
  if (car.kind === 'bus') return null;
  const care = careOf(car);
  if (!care.wear && car.body.children.length > 0) care.wear = new CarWear(car.body, car.root);
  if (care.wear) car.detail(true);
  return care.wear;
}

const PAINTS = [0x8c2f2a, 0xc9c4b6, 0x3d5a3f, 0xb98a2e, 0x4a4f58, 0x7a8fa3, 0x5a2f45, 0xe4e2dc, 0x2b3f66, 0x26282b] as const;
/** Para el tráfico el mapa no se acaba: solo topa con lo que hay. */
const roadWorld: CollisionWorld = {
  collide: (x, z, r, floor) => world.touches(x, z, r, floor),
  groundAt: (x, z) => world.groundAt(x, z),
  contains: (x, z) => world.contains(x, z),
  stairHeightAt: (x, z, y) => world.stairHeightAt(x, z, y),
  maxFloorAt: (x, z) => world.maxFloorAt(x, z),
  stepsAt: (x, z) => world.stepsAt(x, z),
  bridged: (x, z) => world.bridged(x, z),
};
/** Vehículos de servicio, con luces y sirena. */
const official = (kind: CarKind): boolean => isPolice(kind) || kind === 'ambulancia';
const traffic = new Traffic(world.zone.traffic, world.zone.roads, roadWorld, () => fleet, {
  honk(car) {
    sound.play('horn', car, { gain: 0.45, reach: 26 });
    crowd.honked(car.x, car.z, car.heading, false);
  },
  bail(driver, car) {
    if (driver.role === 'police') {
      // A un agente se le saca con su compañero, y los dos lo han visto.
      npcs.adopt(driver);
      patrols.deploy(car);
      sound.play('doorOpen', car, { gain: 0.5 });
      return;
    }
    if (driver.role === 'medic') {
      npcs.adopt(driver);
      medics.ousted();
      sound.play('doorOpen', car, { gain: 0.5 });
      return;
    }
    npcs.adopt(driver);
    if (!driver.alive) return;
    crowd.ousted(driver, player.position.x, player.position.z, car === vehicle || car === ride?.car, car);
    sound.play('doorOpen', car, { gain: 0.5 });
  },
  stayed: (who) => npcs.remove(who),
  struck: (hits, car) => struckByTraffic(hits, car),
  crashed: (car) => crashCar(car, false),
  hidden: (x, z) => unseen(x, z),
  ...(world.zone.urban ? { inRange: (x: number, z: number, slack: boolean) => Math.hypot(x - player.position.x - onward.x * 1.6, z - player.position.z - onward.z * 1.6) < (slack ? 172 : 140) } : {}),
  renew(car, at) {
    // Si era el último del jugador, vuelve a contar el suyo.
    if (car === vehicle) vehicle = homeCar;
    car.renew(at);
    car.settle(world);
    careOf(car).wear?.repair();
    car.detail(false);
    Object.assign(careOf(car), { smoke: 0, wreck: 0, shot: false, stolen: false, forced: false });
  },
  alight(driver, car, upset) {
    npcs.adopt(driver);
    crowd.arrived(driver, car, upset);
    sound.play('doorOpen', car, { gain: 0.35, reach: 14 });
  },
  claim: () => crowd.claimCar(),
  taken: (at) => parked.holds(at),
  kept: (car) => cargo.of(car) !== null || nook?.car === car,
  ready: (car) => car.dressed || car.kind === 'bus',
  // Las plazas donde los concesionarios entregan lo vendido quedan libres.
}, 9, { bays: world.zone.parking.filter((b) => !world.zone.dealers?.some((d) => d.deliveries.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < 0.5))), owned: world.zone.owners }, Math.max(...UNITS_BY_LEVEL), Math.floor(Math.random() * STREET_KINDS.length), true);
let landing: Landing | null = null;
const patrols = new Patrols(traffic, world.zone.roads, {
  landed(officer, car) {
    npcs.adopt(officer);
    sound.play('doorOpen', car, { gain: 0.5, reach: 18 });
  },
  gone(officer) {
    npcs.remove(officer);
  },
  hidden: (x, z) => unseen(x, z),
  open: roomToDrive,
  landing: (goal) => (landing ??= new Landing(paths, kerbs(world.zone.roads))).to(force.besieging(suspect)?.door?.out ?? goal),
  roads: carsReach,
  blocked: () => notify('Han cortado la calle más adelante.', 3000),
  away: (x, z) => world.zone.urban === true && Math.hypot(x - player.position.x, z - player.position.z) > 130,
});
/** ¿Hay calzada a menos de esos metros? */
function roadWithin(at: Vec2, reach: number): boolean {
  return nearestOnRoad(world.zone.roads, at, false).off < reach;
}
/** Los coches acuden también a la Plaza Mayor y a la ciudad vieja: paran en la calle más cercana y siguen a pie. */
function carsReach(at: Vec2): boolean {
  return roadWithin(at, 240);
}
let footEntry: Landing | null = null;
/** Lado por el que llega el siguiente, y los que se han probado sin suerte. */
let footSide = Math.random() * Math.PI * 2;
let footTries = 0;
/** Por dónde llegan los agentes a pie: un sitio cercano que no se vea y con camino, cada vez por un lado. */
function footWay(at: Vec2): Vec2 | null {
  footEntry ??= new Landing(paths, hiddenCorners((x, z) => unseen(x, z) && !world.contains(x, z) && !paths.blocked({ x, z }), () => (footTries < 5 ? footSide : null)));
  const spot = footEntry.to(at);
  if (!spot && !footEntry.settled) return null;
  footEntry.forget();
  // Ángulo áureo: por muchos que lleguen, los lados se reparten.
  footSide += 2.4 + (Math.random() - 0.5) * 0.8;
  const good = spot !== null && unseen(spot.x, spot.z);
  footTries = good || footTries >= 5 ? 0 : footTries + 1;
  return good ? spot : null;
}
/** ¿Pasa un coche en línea recta de un punto a otro? Solo cuentan los muros. */
function roomToDrive(a: Vec2, b: Vec2): boolean {
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  for (let s = 1.5; s < far; s += 1.2) if (world.collide(a.x + ((b.x - a.x) * s) / far, a.z + ((b.z - a.z) * s) / far, 0.9, 0)) return false;
  return true;
}
const spikes = new SpikeStrips(scene, (x, z) => world.groundAt(x, z));
/** Semáforos de la zona: un solo reloj para luces, coches y peatones. */
const { plan: signalPlan, posts: signalPosts } = signalsOf(world.zone);
const signals = new Signals(signalPlan);
if (signalPlan.stops.length > 0) traffic.signals = signals;
const signalLamps = new SignalLamps(signals, signalPosts, (x, z) => world.groundAt(x, z), haloMaterial.map!);
scene.add(signalLamps.root);

const buses = new Buses(4, world.zone.roads, world.zone.buses ?? { stops: [], lines: [] }, traffic, world, world.mats, {
  hidden: (x, z) => unseen(x, z),
  outside: (x, z) => !inReach(world.zone, x, z, 6),
  kerb(x, z, way) {
    for (let d = 1; d < 9; d += 0.2) if (!isRoad(world.surfaceAt(x + Math.sin(way) * d, z + Math.cos(way) * d))) return d;
    return null;
  },
  honk: (bus) => sound.play('horn', bus, { gain: 0.6, rate: 0.75, reach: 34 }),
  struck: (hits, bus) => struckByTraffic(hits, bus),
  opened(stop, coach) {
    const { name } = buses.stopOf(stop);
    if (myBus && !alighting && myBus.stage === 'dwell' && myBus.halts[myBus.next]?.stop === stop) notify(`Parada: ${name}.`, 2600);
    return crowd.hail(stop, coach);
  },
  alight: (a, _at, face) => crowd.dropped(a, face),
  stranger: () => crowd.stranger(),
  gone: () => {},
  fled: (a, face) => crowd.escaped(a, face, player.position.x, player.position.z),
  called(bus) {
    if (crime.wantedLevel > 0) force.tip(bus.x, bus.z);
    else commit('theft', bus.x, bus.z, 20);
  },
  retired(bus) {
    if (vehicle === bus) vehicle = homeCar;
    Object.assign(careOf(bus), { smoke: 0, stolen: false, shot: false });
  },
  doors: (bus, open) => sound.play(open ? 'doorOpen' : 'doorShut', bus, { gain: 0.5, rate: 0.8, reach: 18 }),
  dropped(at) {
    myBus = null;
    seatIn = null;
    alighting = false;
    player.reset(at.x, at.z, world.groundAt(at.x, at.z));
  },
});
const stopScreen = new StopScreen();
scene.add(stopScreen.root);
/** Metros a los que se enciende el panel de una marquesina, y lo que falta para volver a escribirlo. */
const SCREEN_M = 45;
let screenIn = 0;

/** El panel de la parada más cercana dice qué viene y en cuánto. */
function updateStopScreen(dt: number, px: number, pz: number): void {
  screenIn -= dt;
  if (screenIn > 0) return;
  screenIn = 1;
  const stops = world.zone.buses?.stops ?? [];
  let best = -1;
  let near = SCREEN_M;
  stops.forEach((stop, i) => {
    const far = stop.shelter ? Math.hypot(stop.x - px, stop.z - pz) : Infinity;
    if (far < near) [best, near] = [i, far];
  });
  if (best < 0) {
    stopScreen.hide();
    return;
  }
  const { coming } = buses.news(best);
  const on = inService(cycle.hour);
  stopScreen.hang(stops[best]!, world.groundAt(stops[best]!.x, stops[best]!.z));
  stopScreen.write(!on ? [['Servicio', ''], ['terminado', '']] : (coming ?? []).map(({ ref, seconds }) => [ref, minutesTo(seconds)] as const));
}
/** Autobús en el que viaja el jugador, su sitio y si ha pedido bajar. */
let myBus: Bus | null = null;
let seatIn: Aboard | null = null;
let alighting = false;

/** Lo que hay en la caja de cada furgoneta. */
const cargo = new Cargo();
/** Furgoneta en la que el jugador va detrás: por dónde va subiendo o bajando, y si algún agente lo vio meterse. */
let nook: { car: Vehicle; p: number; way: 1 | -1; from: { x: number; z: number }; seen: boolean; wait: number } | null = null;
/** Lo que lleva al jugador sin que él conduzca. */
const carrier = (): Vehicle | null => myBus ?? nook?.car ?? null;

/** Sube pagando el billete. */
function takeBus(bus: Bus): void {
  if (!wallet.canAfford(FARE)) {
    notify(`El billete cuesta ${FARE} €.`, 2200);
    return;
  }
  const at = buses.board(bus, null);
  if (!at) {
    notify('Va lleno.', 1800);
    return;
  }
  pay(FARE, `Autobús ${bus.line.ref}`);
  reload = null;
  player.hold.cancelReload();
  myBus = bus;
  seatIn = at;
  alighting = false;
  bus.parts.roof.visible = false;
  notify(`Línea ${bus.line.ref} · ${bus.line.name}. Billete: ${FARE} €.`, 3600);
}

/** Pide parada, o baja si ya está en una. */
function leaveBus(): void {
  if (!myBus) return;
  if (buses.leave(myBus)) {
    alighting = true;
    return;
  }
  alighting = !alighting;
  if (alighting) sound.play('empty', null, { gain: 0.5, rate: 1.8 });
}

function updateBusRide(dt: number): void {
  if (!myBus || !seatIn) return;
  if (alighting && seatIn.sit) buses.leave(myBus);
  if (myBus) player.travel(myBus.root, seatIn, myBus.y, dt);
}

/** Se apaga solo para medir lo que cuesta. */
let trafficOn = true;
/** Más allá no se ve ni volando alto. */
const OWN_CAR_M = 135;
/** El coche del encargo; con `done`, cerrado y a la espera de que nadie lo vea para quitarlo. */
const farTraffic = world.zone.urban ? new FarTraffic(world.zone.roads, (x, z) => world.groundAt(x, z)) : null;
if (farTraffic) scene.add(farTraffic.root);
let job: { car: Vehicle; bay: number | null; done: boolean } | null = null;
/** Todos los coches que hay en la calle. */
let fleet: readonly Vehicle[] = [homeCar];
/** Cota de una plaza: las del centro comercial están en su sótano. */
const bayGround = (x: number, z: number): number => (world.zone.mall && inMall(world.zone.mall, x, z) ? world.terrain.heightAt(x, z) : world.groundAt(x, z));
/** Las plazas del jugador y las de los concesionarios se quedan libres. */
const parked = new ParkedCars([...world.zone.parking, ...(world.zone.mall ? mallBays(world.zone.mall) : [])].filter((b) => ![world.zone.car, ...world.zone.dealers.flatMap((d) => d.deliveries)].some((o) => Math.hypot(o.x - b.x, o.z - b.z) < 4)), bayGround);
world.parked = (x, z, radius, y) => parked.touches(x, z, radius, y);
scene.add(parked.root);
function countFleet(): void {
  fleet = [...ownCars.map((o) => o.car), ...traffic.cars.filter((t) => t.out).map((t) => t.car), ...strangers.map((s) => s.car), ...(job ? [job.car] : [])];
}

/** Coches aparcados que se tienen al lado: han dejado de ser de adorno. */
interface Stranger { car: Vehicle; at: ParkedCar; /** Ambulancia de un hospital: se ve de lejos. */ ward?: true }
let strangers: readonly Stranger[] = [];
let garageShut = false;
const isStranger = (car: Vehicle): boolean => job?.car === car || strangers.some((s) => s.car === car);

/** Cambia por uno de verdad el aparcado que queda a mano, y al revés cuando se deja atrás intacto. */
function updateParked(px: number, pz: number): void {
  for (const s of strangers) {
    const { car, at, ward } = s;
    if (car.occupied || car.boarding || car === vehicle || car === nook?.car || cargo.of(car)) continue;
    const kept = Math.hypot(car.x - at.x, car.z - at.z) < 0.4 && car.health > 99 && !car.wrecked && !careOf(car).stolen && !careOf(car).shot;
    if (Math.hypot(car.x - px, car.z - pz) < (ward ? WARD_FAR_M : kept ? NEAR_M + 7 : 115)) continue;
    strangers = strangers.filter((o) => o !== s);
    parked.yield(at.index, false);
    cares.delete(car);
    car.dispose();
    countFleet();
    break;
  }
  const next = creative.flying ? null : parked.wanted(px, pz);
  const model = next && carModels.get(next.kind);
  if (next && model && Math.abs(bayGround(next.x, next.z) - (vehicle.occupied ? vehicle.y : player.position.y)) < STOREY_M && !fleet.some((c) => Math.hypot(c.x - next.x, c.z - next.z) < 3)) {
    const car = createVehicle(next, next.kind);
    car.attachModel(model, next.paint);
    car.y = bayGround(next.x, next.z);
    car.settle(world);
    scene.add(car.root);
    strangers = [...strangers, { car, at: next }];
    parked.yield(next.index, true);
    countFleet();
  }
  // Los del aparcamiento del centro comercial, solo cuando se ve.
  const shut = world.mall !== null && !world.mall.cellarShown ? world.mall.def : null;
  if ((shut !== null) !== garageShut) {
    garageShut = shut !== null;
    parked.redo();
  }
  if (parked.update(px, pz, (c) => (shut !== null && inMall(shut, c.x, c.z)) || fleet.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 3))) shade.refresh();
}

let wardAt: { x: number; z: number } | null = null;
const WARD_NEAR_M = 125;
const WARD_FAR_M = 150;
/** Las ambulancias que esperan a la puerta de cada hospital. */
function updateWards(px: number, pz: number): void {
  const model = carModels.get('ambulancia');
  if (!model) return;
  // Recién llegado de golpe ya están; si no, solo aparecen donde no se ve.
  const jumped = !wardAt || Math.hypot(wardAt.x - px, wardAt.z - pz) > 60;
  wardAt = { x: px, z: pz };
  (world.zone.wards ?? []).forEach((ward, w) => ward.bays.forEach((bay, i) => {
    const far = Math.hypot(bay.x - px, bay.z - pz);
    const index = -1 - w * 8 - i;
    // Mientras la que está de servicio anda por ahí, falta la primera.
    if (far > WARD_NEAR_M || (i === 0 && medics.unit?.out) || strangers.some((s) => s.at.index === index)) return;
    if (far < 90 && !jumped && !unseen(bay.x, bay.z)) return;
    if (fleet.some((c) => Math.hypot(c.x - bay.x, c.z - bay.z) < 5)) return;
    const car = createVehicle(bay, 'ambulancia');
    car.attachModel(model, 0xf0f1ef, ambulanceLivery());
    car.settle(world);
    scene.add(car.root);
    strangers = [...strangers, { car, at: { ...bay, index, kind: 'ambulancia', paint: 0xf0f1ef }, ward: true }];
    countFleet();
    shade.refresh();
  }));
}
/** Se la lleva la dotación: la aparcada deja paso a la que circula. */
function vacateWard(bay: { x: number; z: number }): boolean {
  const there = strangers.find((s) => s.ward && s.at.x === bay.x && s.at.z === bay.z);
  if (!there) return Math.hypot(bay.x - player.position.x, bay.z - player.position.z) > WARD_NEAR_M;
  const { car, at } = there;
  if (car.occupied || car.boarding || car.wrecked || car === nook?.car || Math.hypot(car.x - at.x, car.z - at.z) > 0.6 || careOf(car).stolen) return false;
  strangers = strangers.filter((s) => s !== there);
  cares.delete(car);
  car.dispose();
  countFleet();
  return true;
}
/** Sitio libre alrededor de la camilla. */
const SCENE_ROOM_M = 2;
const stretcher = new Stretcher();
scene.add(stretcher.root);
/** La camilla y quien va en ella. */
function updateStretcher(dt: number): void {
  const { bed } = medics;
  if (!bed) stretcher.hide();
  const car = medics.unit!.car;
  let top = 0;
  let pitch = 0;
  if (bed) {
    const [sin, cos] = [Math.sin(bed.yaw) * 0.72, Math.cos(bed.yaw) * 0.72];
    // Las cuatro ruedas en el suelo, también en cuesta.
    const slope = Math.atan2(world.groundAt(bed.x + sin, bed.z + cos) - world.groundAt(bed.x - sin, bed.z - cos), 1.44);
    pitch = -Math.max(-0.3, Math.min(0.3, slope)) * (1 - bed.inside);
    const y = world.groundAt(bed.x, bed.z);
    const at = y + ((car.y + (car.model.hold?.floor ?? 0)) - y) * bed.inside;
    stretcher.place(bed.x, at, bed.z, bed.yaw, bed.high, bed.patient !== null, pitch);
    top = at + LOW_M + (HIGH_M - LOW_M) * bed.high;
  }
  // Los curiosos dejan sitio a los sanitarios, también alrededor de quien está en el suelo.
  const scene0 = medics.scene;
  if (scene0) for (const a of npcs.agents) {
    if (!a.active || !a.alive || a.role === 'medic' || a.seat || a.litter || a.down > 0 || a.floor > 0 || a.pin) continue;
    const [dx, dz] = [a.x - scene0.x, a.z - scene0.z];
    const far = Math.hypot(dx, dz) || 0.01;
    if (far > SCENE_ROOM_M) continue;
    const by = Math.min(SCENE_ROOM_M - far, 1.5 * dt);
    const [x, z] = [a.x + (dx / far) * by, a.z + (dz / far) * by];
    if (!strollWorld.collide(x, z, 0.27, 0)) Object.assign(a, { x, z });
  }
  for (const a of npcs.agents) if (a.litter) {
    if (a.litter.bed) a.litter.pitch = pitch;
    a.y = (a.litter.bed ? top : world.groundAt(a.x, a.z) + (bed ? (top - world.groundAt(a.x, a.z)) * a.litter.rest : 0)) + a.litter.lift;
  }
}

/** Coches en exposición: uno de cada modelo, con la pinta del que se esté mirando. */
const showrooms = world.zone.dealers.map((dealer) => dealer.spots.map((spot, i) => {
  const sale = CARS_ON_SALE.find((s) => (dealer.stock ? s.id === dealer.stock[i] : s.kind === CIVIL_KINDS[i % CIVIL_KINDS.length]))!;
  const car = createVehicle(spot, sale.kind);
  car.tuning = { ...sale.tuning };
  car.settle(world);
  return { car, sale };
}));
const displays = showrooms.flat().map((d) => d.car);
/** Modelos ya cargados, para montar los coches que se compren. */
const carModels = new Map<CarKind, THREE.Object3D>();

/** Un taxi es una berlina: el mismo archivo sirve para los dos. */
const fileOf = (kind: CarKind): string => CAR_MODELS[kind].file ?? kind;
function loadCar(file: string): Promise<void> {
  return loadModel(file).then((model) => {
    for (const kind of CAR_KINDS) if (fileOf(kind) === file) {
      carModels.set(kind, model);
      learnShape(kind, model);
      parked.model(kind, model).catch((error: unknown) => console.error(`No se pudo aligerar el coche ${file}:`, error));
    }
    // También los comprados y el del encargo, si se entregaron antes de llegar su modelo.
    for (const car of new Set([homeCar, ...displays, ...ownCars.map((o) => o.car), ...(job ? [job.car] : [])])) if (!car.dressed && fileOf(car.kind) === file) car.attachModel(model, car.tuning?.paint ?? CAR_PAINT);
    for (const { car, at } of strangers) if (!car.dressed && fileOf(car.kind) === file) dressAbroad(car, at.paint);
    traffic.cars.forEach(({ car, unit, medic }, i) => {
      if (car.kind === 'bus' || fileOf(car.kind) !== file) return;
      if (medic) car.attachModel(model, 0xf0f1ef, ambulanceLivery());
      else if (unit) car.attachModel(model, isNational(car.kind) ? NATIONAL_BLUE : 0xe9e9e4, isNational(car.kind) ? nationalLivery(unit, car.kind) : policeLivery(unit));
      else car.attachModel(model, car.model.paint ?? PAINTS[(i * 3) % PAINTS.length]!);
    });
    shade.refresh();
  }).catch((error: unknown) => console.error(`No se pudo cargar el coche ${file}:`, error));
}
/** Uno ajeno de una partida guardada: los de servicio, con su librea. */
function dressAbroad(car: Vehicle, paint: number): void {
  const model = carModels.get(car.kind);
  if (!model) return;
  if (car.kind === 'ambulancia') car.attachModel(model, 0xf0f1ef, ambulanceLivery());
  else if (isPolice(car.kind)) car.attachModel(model, isNational(car.kind) ? NATIONAL_BLUE : 0xe9e9e4, isNational(car.kind) ? nationalLivery(1, car.kind) : policeLivery(1));
  else car.attachModel(model, paint);
}
/** Los coches que se ven nada más empezar se esperan; los demás llegan con el juego ya en marcha. */
const firstCars = new Set([
  ...[homeCar, ...displays, ...traffic.cars.map((t) => t.car)].filter((car) => Math.hypot(car.x - FIRST.x, car.z - FIRST.z) < 130 && car.kind !== 'bus').map((car) => fileOf(car.kind)),
  ...[...parked.kinds(FIRST.x, FIRST.z)].map(fileOf), fileOf(homeCar.kind),
]);
for (const file of firstCars) void loadCar(file);
homeCar.settle(world);
scene.add(homeCar.root, ...displays.map((car) => car.root), ...traffic.cars.map((t) => restful(t.car.root)));

/** El mismo mundo, con las puertas de calle que diga `shut` como obstáculo. */
function behindDoors(base: CollisionWorld, shut: CollisionWorld['collide']): CollisionWorld {
  return {
    ...base,
    collide: (x, z, r, floor, y) => base.collide(x, z, r, floor, y) || shut(x, z, r, floor, y),
    ...(base.along ? { along: (ox, oz, dx, dz, range, margin) => {
      const line = base.along!(ox, oz, dx, dz, range, margin);
      return { ...line, collide: (x, z, r, floor, y) => line.collide(x, z, r, floor, y) || shut(x, z, r, floor, y) };
    } } : {}),
  };
}

/** Parado estorba a la gente aunque lleve conductor; en marcha, se apartan. */
const carStopped = (car: Vehicle): boolean => Math.abs(car.speed) < 0.5;
/** Para balas y miradas cuenta cualquier coche menos el del jugador. */
const footWorld = behindDoors(footCollisionWorld(world, () => fleet), (x, z, r, floor) => world.doorBlocks(x, z, r, floor));
const doorman = new Doorman(world);
/** A pie no se choca con uno en marcha: atropella. */
const strollWorld = behindDoors(footCollisionWorld(world, () => fleet, (car) => !car.occupied && carStopped(car)), (x, z, r, floor) => world.lockBlocks(x, z, r, floor) || doorman.blocks(x, z, floor));
const crowdWorld = footCollisionWorld(world, () => fleet, carStopped);

/** A ras de suelo se ve la calle hasta el fondo: solo tapan las casas, o la distancia. */
function behindWalls(x: number, y: number, z: number): boolean {
  const { x: ex, y: ey, z: ez } = view.camera.position;
  const far = Math.hypot(x - ex, z - ez);
  if (far > 95) return true;
  for (let d = 1.5; d < far - 1.5; d += 1.2) {
    const t = d / far;
    if (world.touches(ex + (x - ex) * t, ez + (z - ez) * t, 0.05, 0, ey + (y + 1.6 - ey) * t)) return true;
  }
  return false;
}

const seenAt = new THREE.Vector3();
/** Fuera del encuadre y no pegado al jugador. */
function unseen(x: number, z: number): boolean {
  if (Math.hypot(x - player.position.x, z - player.position.z) < 12) return false;
  const y = world.groundAt(x, z);
  if (is3d() && behindWalls(x, y, z)) return true;
  for (const [ox, oy, oz] of [[0, 0.7, 0], [2.4, 0.7, 0], [-2.4, 0.7, 0], [0, 0.7, 2.4], [0, 0.7, -2.4]] as const) {
    seenAt.set(x + ox, y + oy, z + oz).project(activeCamera());
    if (Math.abs(seenAt.x) < 1.05 && Math.abs(seenAt.y) < 1.05 && seenAt.z < 1) return false;
  }
  return true;
}

/** Dentro del encuadre, con margen para la sombra. */
function inShot({ x, y, z }: { x: number; y: number; z: number }): boolean {
  shotAt.set(x, y + 0.9, z).project(activeCamera());
  return shotAt.z < 1.02 && Math.abs(shotAt.x) < 1.35 && Math.abs(shotAt.y) < 1.45;
}
const shotAt = new THREE.Vector3();
/** Desde dentro no se dibujan las plantas de arriba: quien anda por ellas parecería flotar. */
function upAbove({ x, y, z, floor }: { x: number; y: number; z: number; floor: number }): boolean {
  if (world.overhead(x, y, z)) return true;
  const house = floor > player.floor ? world.buildingAt(player.position.x, player.position.z) : null;
  return house !== null && house === world.buildingAt(x, z);
}

// ------------------------------------------------------------ sistemas juego

const FREE_PUNCH = { damage: 18, range: 1.8, cooldownMs: 520 } as const;

const inventory = new Inventory(roomFor);
/** En qué hueco va cada arma. */
const slots = new Slots();
const wallet = new Wallet(inTestZone ? START_MONEY : FIRST_MONEY);
const market = new Market();
const crime = new CrimeTracker();
const hunt = new Manhunt();
const registry = new WeaponRegistry();
const arsenal = new Arsenal(registry);
const npcs = new NpcManager();
npcs.syncPopulation(world.npcSpawns);
const paths = new PathGrid(world, world.zone.bounds);
const { zebras } = world.zone;
if (zebras?.length) {
  // Se cruza por los pasos: el resto de la calzada se evita si el rodeo no es muy grande.
  const crossings = nearby(zebras, (q) => Math.hypot(2, Math.max(Math.abs(q.left), Math.abs(q.right)) + 0.8));
  paths.toll = (x, z) => isRoad(world.surfaceAt(x, z)) && !crossings(x, z).some((q) => {
    const [dx, dz, sin, cos] = [x - q.x, z - q.z, Math.sin(q.angle), Math.cos(q.angle)];
    const right = dz * sin - dx * cos;
    return Math.abs(dx * sin + dz * cos) < 2 && right > -q.left - 0.8 && right < q.right + 0.8;
  });
}
const npcView = new NpcView(mats, world);
npcView.cars = () => fleet;
const shopLife = new ShopLife(mats);
scene.add(npcView.root);
/** Alijos ya cogidos, con el arma que tenían. */
const pickedPickups = new Map<string, string>();
const pickupViews = new Map<string, THREE.Group>();
const pickupRoot = new THREE.Group();
pickupRoot.name = 'weapon-pickups';
scene.add(pickupRoot);
/** Las que ha soltado el jugador. */
const ground = new GroundWeapons();
scene.add(ground.root);

// ------------------------------------------------------------------- sonido

const sound = new Sound();

/** Hondura desde la que se nota el agua. */
const WET_M = 0.04;
const splashAt = new THREE.Vector3();
/** Algo entra o pisa en el agua: anillo y gotas. Dice si la había. */
function splash(x: number, z: number, y: number, power: number, dx = 0, dz = 0): boolean {
  const depth = world.waterAt(x, z, y);
  if (depth < WET_M) return false;
  ripple(x, z, power * 0.8);
  fx.splash(splashAt.set(x, world.terrain.heightAt(x, z) + depth, z), power, dx, dz);
  return true;
}
let wake = 0;
/** El coche en el agua: se frena, abre anillos y levanta cortinas con las ruedas. */
function wadeCar(car: Vehicle, dt: number): void {
  const before = car.wading;
  car.wading = car.aloft > 0.1 ? 0 : world.waterAt(car.x, car.z, car.y);
  const speed = Math.abs(car.speed);
  if (car.wading < WET_M) return;
  const [sx, sz] = [Math.sin(car.heading) * Math.sign(car.speed), Math.cos(car.heading) * Math.sign(car.speed)];
  if (before < WET_M && speed > 2.5) {
    sound.play('splash', car, { gain: Math.min(0.9, 0.25 + speed / 22) });
    if (speed > 9) kickCamera(Math.min(0.09, speed * 0.004), sx, sz);
  }
  wake -= dt;
  if (speed < 0.6 || wake > 0) return;
  wake = 0.07;
  const power = Math.min(3, 0.4 + speed * 0.13);
  const reach = car.bulk.nose * 0.62;
  for (const side of car.model.bike ? [0] : [-1, 1]) {
    const [ox, oz] = [sz * side, -sx * side];
    splash(car.x + sx * reach + ox * car.bulk.half * 0.9, car.z + sz * reach + oz * car.bulk.half * 0.9, car.y, power, ox * speed * 0.2 + sx * speed * 0.6, oz * speed * 0.2 + sz * speed * 0.6);
  }
}

/** Pisada según el suelo: tierra, madera de las plantas altas o piedra. */
function stepSound(x: number, z: number, floor: number, y: number): SoundName {
  if (floor === 0 && world.waterAt(x, z, y) > WET_M) return 'stepWater';
  if (world.contains(x, z)) return floor > 0 ? 'stepWood' : 'stepStone';
  return /^(soil|field|sand)$/.test(world.surfaceAt(x, z)) ? 'stepEarth' : 'stepStone';
}
player.onStep = (force) => {
  const { x, y, z } = player.position;
  sound.play(stepSound(x, z, player.floor, y), null, { gain: force * 0.5 });
  if (player.floor === 0) splash(x, z, y, 0.35 + force * 0.6);
};
npcView.onStep = (agent, force) => {
  sound.play(stepSound(agent.x, agent.z, agent.floor, agent.y), agent, { gain: force * 0.4, reach: 4 });
  if (agent.floor === 0) splash(agent.x, agent.z, agent.y, 0.35 + force * 0.5);
};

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
  if (!owned || reload || player.handling || vehicle.occupied || dialogOpen()) return;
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
  updateSlings();
  const id = arsenal.equipped(inventory)?.weapon.id ?? null;
  if (id === shownWeaponId) return;
  shownWeaponId = id;
  reload = null;
  player.setWeapon(id);
}

const seatGuns = new SeatGuns();
let slungAt = -1;
/** Lo que se lleva encima, a la vista: se rehace solo al cambiar. Conduciendo, las largas van al asiento de al lado. */
function updateSlings(): void {
  if (slungAt !== inventory.revision) {
    slungAt = inventory.revision;
    // Al cargar una partida los huecos ya vienen puestos: no basta con mirar si cambian.
    slots.sync(inventory);
    player.wear(slots.at);
  }
  const car = vehicle.occupied && vehicle.model.bike === undefined && !buses.running.some((b) => b === vehicle) ? vehicle : null;
  seatGuns.show(car, slots.at.long);
}

/** Recién cogida o comprada: una larga, con las manos libres, se cuelga; lo demás se empuña. */
function keepNew(weapon: WeaponDef): void {
  if (weapon.twoHanded && arsenal.equippedId === null) {
    updateSlings();
    player.sling(weapon.id);
    return;
  }
  arsenal.equip(inventory, weapon.id);
  syncEquippedWeapon();
}

// ------------------------------------------------------------ mensajes HUD

function notify(text: string, holdMs = 3200): void {
  hud.note(text, holdMs);
}

// ------------------------------------------------------------------ puntería

const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const aimPoint = new THREE.Vector3();
let aimedCar: THREE.Vector3 | null = null;
/** Persona bajo el cursor y la parte del cuerpo señalada. */
let aimedBody: { agent: NpcAgent; part: BodyPart; x: number; y: number; z: number } | null = null;
const bodyFoot = new THREE.Vector3();
const bodyTop = new THREE.Vector3();
const onRay = new THREE.Vector3();
const onBody = new THREE.Vector3();
const bodyHead = new THREE.Vector3();
/** Del centro de la cabeza a la coronilla. */
const CROWN_M = 0.16;
/** Lo alto que está alguien en la postura en la que se le ve. */
const tallOf = (a: NpcAgent): number => (npcView.headOf(a.id, bodyHead) ? Math.max(0.3, bodyHead.y + CROWN_M - a.y) : 1.78);

/** A quién señala el cursor, y en qué parte: el más cercano a la cámara. */
function bodyUnder(ray: THREE.Ray): typeof aimedBody {
  let best: typeof aimedBody = null;
  let near = Infinity;
  for (const a of npcs.agents) {
    if (!a.active || !a.alive || a.seat || a.floor !== player.floor || Math.hypot(a.x - player.position.x, a.z - player.position.z) > SIGHT_M) continue;
    const low = a.down > 0 || a.fling !== undefined;
    bodyFoot.set(a.x, a.y, a.z);
    // De lejos basta con una criba: la postura exacta se mira solo de quien está cerca de la mira.
    if (ray.distanceSqToSegment(bodyFoot, bodyTop.set(a.x, a.y + 1.8, a.z), onRay, onBody) > 0.8) continue;
    // Agachado, de rodillas o inclinado, la cabeza está donde se ve, no donde estaría de pie.
    const tall = low ? 0.4 : tallOf(a);
    const seen = !low && npcView.headOf(a.id, bodyHead);
    if (seen) bodyTop.copy(bodyHead);
    else bodyTop.set(a.x, a.y + tall, a.z);
    const head = seen && ray.distanceSqToPoint(bodyHead) < HEAD_R ** 2;
    if (!head && ray.distanceSqToSegment(bodyFoot, bodyTop, onRay, onBody) > (low ? 0.35 : 0.07)) continue;
    // Por encima de la cabeza no hay nada a lo que dar.
    if (seen && !head && onBody.y > bodyHead.y - 0.02 && onRay.y > bodyHead.y + CROWN_M) continue;
    if (head) ray.closestPointToPoint(bodyHead, onRay);
    const away = onRay.distanceTo(ray.origin);
    if (away >= near) continue;
    near = away;
    const share = head ? 1 : (onBody.y - a.y) / tall;
    const part = low ? 'torso' : head ? 'head' : seen && share > 0.82 ? 'torso' : partAt(share);
    // El cuerpo se inclina de los pies a la cabeza.
    const up = low ? 0 : part === 'head' ? 1 : part === 'legs' ? 0.28 : 0.65;
    best = { agent: a, part, x: a.x + (bodyTop.x - a.x) * up, y: low ? a.y + 0.25 : part === 'head' && seen ? bodyHead.y : a.y + (PART_Y[part] * tall) / 1.78, z: a.z + (bodyTop.z - a.z) * up };
  }
  return best;
}
/** Todos los que van dentro de un vehículo. */
player.taken = (x, z) => npcs.agents.some((a) => a.active && Math.hypot(a.x - x, a.z - z) < 0.55);
const insiders = (car: Vehicle): NpcAgent[] => [...traffic.seated(car), ...traffic.rising(car), ...(car instanceof Bus ? car.riders.flatMap((r) => r.agent ?? []) : [])].filter((a) => a.alive && a.active);
const seatHead = new THREE.Vector3();
const seatChest = new THREE.Vector3();
/** Cabeza y pecho de quien va sentado, donde se le ve. */
function seatedAt(a: NpcAgent): boolean {
  if (!npcView.headOf(a.id, seatHead)) return false;
  seatChest.copy(seatHead).setY(seatHead.y - 0.6);
  return true;
}

/** A quién de los de dentro toca un rayo, y a qué distancia. */
function insiderOn(car: Vehicle, ray: THREE.Ray, slack = 1): { agent: NpcAgent; part: BodyPart; away: number } | null {
  let best: { agent: NpcAgent; part: BodyPart; away: number } | null = null;
  for (const agent of insiders(car)) {
    if (!seatedAt(agent)) continue;
    const head = ray.distanceSqToPoint(seatHead) < (0.17 * slack) ** 2;
    if (!head && ray.distanceSqToSegment(seatChest, seatHead, onRay, onBody) > (0.24 * slack) ** 2) continue;
    const away = seatHead.distanceTo(ray.origin);
    if (!best || away < best.away) best = { agent, part: head ? 'head' : 'torso', away };
  }
  return best;
}

/** Quien va en ese coche bajo el cursor, si se le ve por un cristal. */
let aimedSeat: ReturnType<typeof insiderOn> = null;
function seatUnder(car: Vehicle): typeof aimedSeat {
  const seen = insiderOn(car, raycaster.ray, 1.15);
  if (!seen) return null;
  const hidden = strike(raycaster, bulletTargets(car.root, [])).some((h) => h.distance < seen.away - 0.2 && !isGlass(h.object as THREE.Mesh));
  return hidden ? null : seen;
}

const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, left: false, right: false, middle: false };

const onCar = (at: THREE.Vector3): number => at.distanceTo(raycaster.ray.origin);

/** Lo que señala la mira a ras de suelo, sea pared, suelo o el aire del fondo. */
let aimSpot: THREE.Vector3 | null = null;
const aimFrom = new THREE.Vector3();
const SIGHT_M = 120;
function lookedAt({ origin, direction }: THREE.Ray): THREE.Vector3 {
  const at = (t: number): THREE.Vector3 => aimPoint.copy(origin).addScaledVector(direction, t);
  const blocked = (p: THREE.Vector3): boolean => (player.floor === 0 && p.y < world.groundAt(p.x, p.z)) || world.touches(p.x, p.z, 0.05, player.floor, p.y);
  return from(player.position.y, () => {
    // A zancadas hasta topar, y luego se afina.
    let t = 0.4;
    while (t < SIGHT_M && !blocked(at(t))) t += 0.45;
    if (t < SIGHT_M) for (let step = 0.225; step > 0.02; step /= 2) t += blocked(at(t)) ? -step : step;
    return at(t);
  });
}

/** Dirección (XZ) desde el jugador hasta el punto del plano de puntería bajo el cursor. */
function aimDirection(): { dx: number; dz: number } {
  aimedBody = null;
  aimedSeat = null;
  const ground3d = is3d();
  if (ground3d) {
    aimedCar = null;
    aimFrom.copy(player.position).setY(player.position.y + GUN_M - player.low);
    view.ray(raycaster.ray, aimFrom);
    // Sin arma, y conduciendo, basta con el rumbo de la mirada.
    if (arsenal.equippedId === null || vehicle.occupied) {
      aimSpot = null;
      return { dx: view.forward.x, dz: view.forward.z };
    }
  } else {
    pointerNdc.set((mouse.x / window.innerWidth) * 2 - 1, -(mouse.y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointerNdc, iso.camera);
    aimPlane.constant = -(player.position.y + 0.95);
  }
  // Sobre el coche se apunta a la chapa, la luna o la rueda que hay bajo el cursor.
  aimedCar = null;
  if (arsenal.equippedId !== null && !vehicle.occupied) {
    let over: Vehicle | null = null;
    for (const car of fleet) {
      const at = car.pick(raycaster.ray);
      if (!at || (aimedCar && at.distanceTo(raycaster.ray.origin) >= aimedCar.distanceTo(raycaster.ray.origin))) continue;
      aimedCar = at;
      over = car;
    }
    // A quien se ve por un cristal se le apunta a él, no a la luna.
    aimedSeat = over && seatUnder(over);
    if (aimedSeat && seatedAt(aimedSeat.agent)) aimedCar!.copy(seatHead).setY(seatHead.y - (aimedSeat.part === 'head' ? 0 : 0.2));
  }
  aimedBody = arsenal.equippedId !== null && !vehicle.occupied ? bodyUnder(raycaster.ray) : null;
  if (aimedBody && aimedCar && onCar(aimedCar) < onCar(aimPoint.copy(aimedBody))) aimedBody = null;
  if (aimedBody) aimedCar = aimedSeat = null;
  if (ground3d) {
    aimSpot = aimedBody ? aimPoint.copy(aimedBody) : aimedCar ? aimPoint.copy(aimedCar) : lookedAt(raycaster.ray);
    const dx = aimSpot.x - player.position.x;
    const dz = aimSpot.z - player.position.z;
    // Mirándose a los pies, el rumbo lo da la cámara.
    return dx * view.forward.x + dz * view.forward.z > 0.6 ? { dx, dz } : { dx: view.forward.x, dz: view.forward.z };
  }
  const hit = aimedBody ? aimPoint.copy(aimedBody) : aimedCar ? aimPoint.copy(aimedCar) : raycaster.ray.intersectPlane(aimPlane, aimPoint);
  if (hit) {
    const dx = hit.x - player.position.x;
    const dz = hit.z - player.position.z;
    if (Math.hypot(dx, dz) > 0.35) return { dx, dz };
  }
  return { dx: player.facingX, dz: player.facingZ };
}

/** Cota del pecho de quien estuviera en ese punto, visto desde alguien a la cota `y`. */
const chestAt = (x: number, z: number, floor: number, y: number): number => (floor > 0 ? y : from(y, () => world.groundAt(x, z))) + CHEST_M;

/** Por dónde va la bala: de la boca del arma al pecho de quien esté bajo la mira, o a la chapa señalada. */
function bulletLine(aim: { dx: number; dz: number }, range: number): (distance: number) => number {
  const { position: at, floor } = player;
  const cursor = Math.hypot(aim.dx, aim.dz) || 1;
  const gun = at.y + GUN_M - player.low;
  if (aimSpot && is3d()) return shotLine(gun, aimSpot.y, cursor);
  const reach = Math.min(cursor, range);
  const to = aimedBody ? aimedBody.y : aimedCar ? aimedCar.y : chestAt(at.x + (aim.dx / cursor) * reach, at.z + (aim.dz / cursor) * reach, floor, at.y);
  return shotLine(gun, to, reach);
}

/** Pulso del jugador: la dispersión de la mira es la misma que la del disparo. */
let steady = 0;
const sightAt = new THREE.Vector3();
const sightEdge = new THREE.Vector3();

/** Pone la mira bajo el cursor (o en el centro, a ras de suelo) con lo que de verdad pasaría al disparar. */
function updateReticle(aiming: boolean, aim: { dx: number; dz: number } | null): void {
  const weapon = aim ? arsenal.equipped(inventory)?.weapon ?? null : null;
  const gun = weapon?.weaponType === 'firearm' ? weapon : null;
  // A ras de suelo, con el arma en la mano, un punto dice por dónde irá la bala aunque no se apunte.
  if (!aim || (!aiming && !(gun && is3d() && !dialogOpen() && !ride && !player.fallen && downFor < 0))) {
    reticle.show(null);
    return;
  }
  const reach = weapon?.range ?? FREE_PUNCH.range;
  const cursor = Math.hypot(aim.dx, aim.dz);
  const { position: at, floor } = player;
  // El primero de la línea, sin dispersión: quien recibiría un disparo perfecto.
  const line = resolveShot({ ox: at.x, oz: at.z, dirX: aim.dx, dirZ: aim.dz, spreadRad: 0, pellets: 1, range: Math.min(reach, cursor + 1.5), damage: 0, exact: is3d(), floor, world: footWorld, height: gun ? bulletLine(aim, reach) : undefined, agents: npcs.agents, tall: tallOf, aimed: aimedBody ?? undefined }).pellets[0]!;
  const spread = gun ? spreadNow(gun, steady) : 0;
  const distance = Math.min(cursor, reach * 1.6);
  // Radio en pantalla de la dispersión a esa distancia.
  sightAt.set(at.x + (aim.dx / cursor) * distance, at.y + 0.95, at.z + (aim.dz / cursor) * distance);
  sightEdge.setFromMatrixColumn(activeCamera().matrixWorld, 0).multiplyScalar(Math.tan(spread) * distance).add(sightAt);
  const radius = Math.abs(sightEdge.project(activeCamera()).x - sightAt.project(activeCamera()).x) * window.innerWidth * 0.5;
  const reloading = reload && gun?.reloadMs ? 1 - reload.left / (gun.reloadMs / 1000) : null;
  reticle.show({
    x: is3d() ? window.innerWidth / 2 : mouse.x,
    y: is3d() ? window.innerHeight / 2 : mouse.y,
    centred: is3d(),
    radius,
    chance: aimedSeat && gun && cursor <= reach ? hitChance(spread, cursor, aimedSeat.part === 'head' ? HEAD_R : undefined) : line.hitAgent ? hitChance(spread, line.distance, line.part === 'head' ? HEAD_R : undefined) : null,
    part: gun && aimedSeat?.part === 'head' ? 'Cabeza' : gun && line.hitAgent && line.part !== 'torso' ? (line.part === 'head' ? 'Cabeza' : 'Piernas') : undefined,
    blocked: gun !== null && line.hitWall && !aimedCar && !is3d() && line.distance < cursor - 0.4,
    far: cursor > reach + 0.4,
    reload: reloading,
    empty: gun !== null && arsenal.loaded(gun.id) <= 0,
    kind: !aiming ? 'hip' : !gun ? 'melee' : view.close && !reload ? 'irons' : gun.id === 'smg' ? 'smg' : gun.id === 'shotgun' ? 'shotgun' : 'pistol',
  });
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
const fallenParts = new FallenParts(scene);
scene.add(fx.root);
const muzzleAt = new THREE.Vector3();
const shotEnd = new THREE.Vector3();
const shotDir = new THREE.Vector3();
const hitNormal = new THREE.Vector3();
const bulletRay = new THREE.Raycaster();
const PLAIN = new THREE.Color(0xb8ab94);

/** Luna de un vehículo: en los coches lo dice la pieza y en los autobuses, el material. */
const isGlass = (mesh: THREE.Mesh): boolean => mesh.name.startsWith('Glass') || (mesh.material as THREE.Material).name === 'Glass';

/** Mallas a la vista que pueden recibir una bala; las hojas no la paran. */
function bulletTargets(node: THREE.Object3D, out: THREE.Mesh[]): THREE.Mesh[] {
  if (!node.visible) return out;
  if (node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh) && !(node.material as THREE.Material).alphaTest) out.push(node);
  for (const child of node.children) bulletTargets(child, out);
  return out;
}

function surfaceOf(mesh: THREE.Mesh, vertex: number): Surface {
  const material = mesh.material as THREE.MeshStandardMaterial;
  if (material === world.mats.glass || material.name === 'Glass') return 'glass';
  const spot = world.mats.paintwork.spot(mesh, vertex);
  const kind = spot ? (spot.metal ? 'metal' : spot.kind) : String(material.userData.surface ?? '');
  if (kind === 'metal' || material.name) return 'metal';
  if (kind === 'timber' || kind === 'leaf') return 'wood';
  return kind === 'soil' || kind === 'field' || kind === 'grass' ? 'earth' : 'stone';
}

/** Bala contra un coche desde `muzzleAt` hacia `shotDir`: atraviesa las lunas y, si va hacia alguien de dentro, también la chapa. */
/** Alcanzados dentro de un coche por el último disparo. */
const struckInside = new Map<NpcAgent, Vehicle>();
function shootCar(car: Vehicle, damage: number, mine = false): boolean {
  const wear = wearOf(car);
  bulletRay.set(muzzleAt, shotDir);
  bulletRay.near = 0;
  bulletRay.far = SIGHT_M;
  let touched = false;
  let stopped = false;
  /** Parte del daño con la que sigue la bala. */
  let left = 1;
  const inside = mine ? insiderOn(car, bulletRay.ray) : null;
  for (const hit of strike(bulletRay, bulletTargets(car.root, []))) {
    if (!hit.face) continue;
    if (inside && hit.distance > inside.away) break;
    const mesh = hit.object as THREE.Mesh;
    hitNormal.copy(hit.face.normal).transformDirection(mesh.matrixWorld);
    if (hitNormal.dot(shotDir) > 0) hitNormal.negate();
    if (!touched) shotEnd.copy(hit.point);
    touched = true;
    const glass = isGlass(mesh);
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
    // La chapa y el respaldo no paran una bala: la gastan. El motor y las ruedas, sí.
    if (!inside || !pierces(tyre, local)) {
      stopped = true;
      break;
    }
    left *= PLATE_LEFT;
  }
  if (inside && !stopped && npcs.damageAgent(inside.agent, damage * PART_HARM[inside.part] * Math.max(PLATE_LEAST, left), shotDir.x, shotDir.z, inside.part)) {
    shotEnd.copy(shotDir).multiplyScalar(inside.away).add(muzzleAt);
    fx.blood(shotEnd, shotDir.x, shotDir.z, 0.5);
    sound.play('hitBody', shotEnd, { gain: 0.5, reach: 7 });
    struckInside.set(inside.agent, car);
    touched = true;
  }
  return touched;
}

/** Humo, fuego y explosión del coche, lo conduzca alguien o no. */
const carSpot = new THREE.Vector3();
/** Lo que suena la alarma de un coche y cada cuánto se repite el aullido. */
const ALARM_S = 60;
const ALARM_EVERY_S = 1.05;
/** Los viejos y los más sencillos no la llevan; los caros, siempre; del resto, algo más de la mitad. */
const NO_ALARM: ReadonlySet<CarKind> = new Set<CarKind>(['classic', 'sixties', 'hurdes', 'encina', 'romera', 'bubble', 'offroad']);
const SURE_ALARM: ReadonlySet<CarKind> = new Set<CarKind>(['limousine', 'hypercar', 'grandtour', 'turbo', 'british', 'coupe', 'nacional', 'zeta', 'patrol', 'furgon', 'umbra', 'albor-gran', 'albor-cabrio', 'albor-coupe', 'pimienta', 'novanta', 'vendaval', 'bastion', 'halcon']);
const alarmed = (kind: CarKind): boolean => !NO_ALARM.has(kind) && (SURE_ALARM.has(kind) || Math.random() < 0.55);

function updateCarState(car: Vehicle, dt: number): void {
  const care = careOf(car);
  const slam = car.slam();
  if (slam) sound.play('doorShut', car, { gain: 0.6, reach: 18, ...(slam === 'back' ? { rate: 0.85 } : {}) });
  if (car.alarm > 0) {
    const before = Math.ceil(car.alarm / ALARM_EVERY_S);
    car.alarm = car.wrecked ? 0 : Math.max(0, car.alarm - dt);
    if (car.alarm > 0 && Math.ceil(car.alarm / ALARM_EVERY_S) !== before) sound.play('alarm', car, { gain: 0.55, reach: 55 });
  }
  const onEngine = (): THREE.Vector3 => car.root.localToWorld(carSpot.set((Math.random() - 0.5) * 0.7, 0.92, (car.kind === 'bus' ? -5.9 : car.model.bike ? -0.2 : 1.1) + Math.random() * 0.5));
  care.smoke -= dt;
  if (car.wrecked) {
    care.wreck += dt;
    if (care.wreck < 25 && care.smoke <= 0) {
      care.smoke = 0.045 + care.wreck * 0.012;
      if (Math.random() < 0.6) fx.smoke(onEngine().setY(carSpot.y + 0.5), 0.95, 1.6);
      if (care.wreck < 14) fx.flame(car.root.localToWorld(carSpot.set((Math.random() - 0.5) * 1.1, 1, (Math.random() - 0.5) * 2.8)), 1.35 * Math.max(0.4, 1 - care.wreck / 16));
    }
    // El siniestro se retira cuando nadie lo mira.
    const own = ownCars.find((o) => o.car === car);
    if (own && care.wreck > 40 && Math.hypot(player.position.x - car.x, player.position.z - car.z) > 26) newCar(own);
    return;
  }
  if (car.fuse < 0) care.warned = false;
  else if (!care.warned && car === vehicle && car.occupied) {
    care.warned = true;
    notify('¡El coche arde! Sal antes de que explote.', 3500);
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
  const inside = car.occupied || nook?.car === car;
  if (nook?.car === car) {
    nook = null;
    car.showHold(false);
  }
  // Quien iba dentro sale despedido: no hay forma de librarse de esto.
  const crew = [traffic.driverOf(car), traffic.of(car)?.mate].filter((a): a is NpcAgent => a != null);
  if (crew.length > 0) traffic.evict(car);
  const hull = traffic.of(car);
  const mate = hull?.mate ? traffic.mateOut(hull) : null;
  if (mate) npcs.adopt(mate);
  for (const a of crew) if (!a.seat) npcs.runOver(a, 200, Math.sin(car.heading + 1.2) * 5, Math.cos(car.heading + 1.2) * 5);
  const lost = loadText(cargo.of(car));
  if (lost) notify(`Ha ardido ${ownCars.some((o) => o.car === car) ? 'tu' : 'el'} ${carName(car)} con lo que guardabas: ${lost}.`, 6000);
  for (const a of cargo.wreck(car)) npcs.adopt(a);
  for (const a of npcs.agents) {
    const far = Math.hypot(a.x - car.x, a.z - car.z);
    if (!a.active || !a.alive || a.floor !== 0 || far > BLAST_M) continue;
    const push = 9 * (1 - far / BLAST_M) + 2;
    npcs.runOver(a, blastHarm(far), ((a.x - car.x) / (far || 1)) * push, ((a.z - car.z) / (far || 1)) * push);
  }
  const dx = player.position.x - car.x;
  const dz = player.position.z - car.z;
  const far = Math.hypot(dx, dz);
  if (inside) {
    // Sale despedido por la puerta aunque sea invencible: en los restos no se queda nadie.
    car.occupied = false;
    const at = car.doorway(footWorld) ?? car;
    const [ox, oz] = [at.x - car.x, at.z - car.z];
    const away = Math.hypot(ox, oz) || 1;
    player.reset(at.x, at.z, world.groundAt(at.x, at.z));
    hurtPlayer(MAX_HEALTH, ox / away, oz / away);
    player.knock(ox / away, oz / away, 8);
    sound.play('fall', null, { gain: 0.7, delay: 0.42 });
  } else if (far < BLAST_M && player.floor === 0 && !carrier() && !creative.flying) {
    cancelRide();
    hurtPlayer(blastHarm(far), dx / (far || 1), dz / (far || 1));
    if (!vehicle.occupied) player.knock(dx / (far || 1), dz / (far || 1), 3 + 6 * (1 - far / BLAST_M));
  } else if (carrier() && far < BLAST_M) hurtPlayer(blastHarm(far), 0, 1);
  crowd.sense({ kind: 'blast', x: car.x, z: car.z });
  crowd.carHarmed(car, 'burnt', presence);
  traffic.alarm(car.x, car.z);
  for (const other of fleet) {
    const gap = Math.hypot(other.x - car.x, other.z - car.z);
    if (other !== car && gap < BLAST_M) other.hurt(130 * (1 - gap / BLAST_M) + 15);
  }
  if (care.shot) commit(crew.length === 0 ? 'vandalism' : isPolice(car.kind) ? 'police_assault' : 'assault', car.x, car.z, 26, true);
  care.shot = false;
}

/** Coche del jugador como nuevo y en su plaza, con todo lo que se le haya puesto. */
function newCar({ car, home }: OwnCar = ownCars[0]!): void {
  // Si alguien ha dejado otro coche en su plaza, en la libre más próxima.
  const free = (at: { x: number; z: number }): boolean => !fleet.some((c) => c !== car && Math.hypot(c.x - at.x, c.z - at.z) < 4.6);
  const spare = [world.zone.car, ...world.zone.dealers.flatMap((d) => d.deliveries), ...world.zone.parking]
    .filter((b) => free(b) && !parked.holds(b)).sort((a, b) => Math.hypot(a.x - home.x, a.z - home.z) - Math.hypot(b.x - home.x, b.z - home.z));
  car.renew(free(home) ? home : spare[0] ?? home);
  car.settle(world);
  const care = careOf(car);
  care.wear?.repair();
  car.detail(false);
  Object.assign(care, { smoke: 0, wreck: 0, shot: false });
}

/** Daño del golpe: crece con el cuadrado de la velocidad. A 30 km/h apenas se nota; a 150 lo deja ardiendo. */
const CRASH_HARM = 0.06;

const accidents = new Accidents<Vehicle>();

/** Lo que le hace el golpe a quien va dentro de un coche. `dx, dz`: hacia dónde lo lanza. De la moto se encarga `spill`. */
function jar(car: Vehicle, lost: number, taken: number, dx: number, dz: number, mine: boolean): void {
  if (car instanceof Bike || car.kind === 'bus') return;
  const { was, now } = accidents.add(car, lost, taken);
  const harm = carHarm(now) - carHarm(was);
  if (harm <= 0) return;
  if (car === vehicle && car.occupied) jarDriver(now, harm, dx, dz);
  else if (nook?.car === car) hurtPlayer(harm, dx, dz);
  for (const who of [...traffic.seated(car), ...cargo.peopleIn(car)]) {
    if (!who.alive) continue;
    if (!mine) who.accident = true;
    npcs.damageAgent(who, harm, dx, dz);
    if (who.alive || !mine) continue;
    commit(who.role === 'police' ? 'police_homicide' : 'run_over', car.x, car.z, 14);
    crowd.violence(car.x, car.z, 14, who);
  }
}

/** Lo que le hace el golpe al jugador dentro de su coche. `dx, dz`: hacia dónde lo lanza. */
function jarDriver(speed: number, harm: number, dx: number, dz: number): void {
  if (speed < THROWN_MS || !headlong(vehicle.heading, dx, dz)) {
    hurtPlayer(harm, dx, dz);
    return;
  }
  // Atraviesa el parabrisas: cae por delante o, si hay pared, a un lado.
  const car = vehicle;
  const ahead = [car.bulk.nose + 1.2, car.bulk.nose + 0.5].map((far) => ({ x: car.x + dx * far, z: car.z + dz * far }));
  const free = ahead.find((p) => from(car.y, () => !footWorld.collide(p.x, p.z, 0.26, 0) && Math.abs(world.groundAt(p.x, p.z) - car.y) < 1.2));
  const at = free ?? car.doorway(footWorld);
  if (at) {
    car.occupied = false;
    player.reset(at.x, at.z, from(car.y, () => world.groundAt(at.x, at.z)));
    wearOf(car)?.shed(dx * Math.sin(car.heading) + dz * Math.cos(car.heading) > 0);
    fx.shatter(shotEnd.set(at.x, car.y + 1, at.z), hitNormal.set(dx, 0.3, dz).normalize(), 40);
    sound.play('hitGlass', null, { gain: 0.9 });
    sound.play('fall', null, { gain: 0.7, delay: 0.3 });
  }
  hurtPlayer(harm, dx, dz);
  if (at) player.knock(dx, dz, Math.min(9, speed * 0.3));
}

/** Cae al suelo tras un salto: los bajos y quien va dentro lo notan. */
function landCar(car: Vehicle): void {
  const fell = car.landed;
  if (fell < 2.5) return;
  sound.play('crash', car, { gain: Math.min(0.7, fell / 14), rate: 0.7 });
  if (car === vehicle) kickCamera(Math.min(0.2, fell * 0.018), 0, 1);
  if (fell < 7) return;
  car.hurt((fell - 6) * 5);
  const [dx, dz] = [Math.sin(car.heading), Math.cos(car.heading)];
  if (car instanceof Bike) spill(car, dx, dz, fell);
  else if (car === vehicle && fell > 10) hurtPlayer((fell - 10) * 7, dx, dz);
}

/** Choque de un coche contra algo: chapa, faros y, si era otro coche, también el otro. */
function crashCar(car: Vehicle, mine: boolean): void {
  sound.play('crash', car, { gain: Math.min(1, car.crash / 8) });
  if (car.crash > 4) crowd.sense({ kind: 'crash', x: car.x, z: car.z, mine });
  const way = Math.sign(car.crashZ) || 1;
  const crumple = (one: Vehicle, x: number, z: number, to: number): void => {
    one.hurt(CRASH_HARM * blow ** 2);
    // De costado se hunde hacia dentro, no hacia delante.
    const flank = Math.abs(z) < one.bulk.nose - 0.45 && Math.abs(x) > one.bulk.half * 0.6;
    const wear = wearOf(one);
    const broken = wear?.dent(x, 0.58, z, flank ? -Math.sign(x) : to, force, flank) ?? [];
    const bumper = wear?.shedBumper();
    if (wear && bumper) {
      wear.recall = (piece) => fallenParts.recall(piece);
      const pace = one === car ? blow * 0.35 : -blow * 0.1;
      fallenParts.toss(bumper, dx * pace, dz * pace);
    }
    if (broken.length > 0) fx.shatter(one.root.localToWorld(shotEnd.set(x, 0.62, -to * 2)), hitNormal.set(0, 0.2, 0), 14);
  };
  car.root.updateWorldMatrix(true, false);
  const at = car.root.localToWorld(new THREE.Vector3(car.crashX, 0.6, way * (car.bulk.nose + 0.3)));
  const other = fleet.find((c) => c !== car && c.collides(at.x, at.z, 0.35));
  // Contra otro coche cuenta la velocidad a la que se juntan; contra lo demás, lo que ha frenado.
  // De la moto se cae con toda la velocidad que llevara, aunque el primer roce solo frene una parte.
  const lost = car instanceof Bike && car.crash > SPILL_MS ? car.jolt + Math.abs(car.speed) : car.jolt;
  const blow = other ? closing(lost, way, car, other) : lost;
  const force = THREE.MathUtils.clamp((blow - 1.5) / 14, 0.05, 1);
  const [dx, dz] = [Math.sin(car.heading) * way, Math.cos(car.heading) * way];
  crumple(car, car.crashX, car.crashZ, -way);
  if (mine) kickCamera(Math.min(0.25, car.crash * 0.03), Math.sin(car.heading), Math.cos(car.heading));
  jar(car, Math.min(car.jolt, blow), other ? blow * (other instanceof Bike ? RECEIVED_BIKE : RECEIVED) : 0, dx, dz, mine);
  // Al que le dan también lo nota quien va dentro: el coche se va y el cuerpo se queda.
  if (other) jar(other, 0, blow * (car instanceof Bike ? RECEIVED_BIKE : RECEIVED), -dx, -dz, mine);
  if (car instanceof Bike && car.crash > SPILL_MS) spill(car, dx, dz, blow);
  if (!other) return;
  other.root.updateWorldMatrix(true, false);
  const spot = other.root.worldToLocal(at);
  crumple(other, THREE.MathUtils.clamp(spot.x, -other.bulk.half, other.bulk.half), THREE.MathUtils.clamp(spot.z, -other.bulk.nose, other.bulk.nose), spot.z > 0 ? -1 : 1);
  if (other instanceof Bike && (other.fallen || car.crash > 2.6)) spill(other, dx, dz, blow);
  // La patrulla que lo embiste por detrás le descoloca el coche.
  if (!mine && other === vehicle && vehicle.occupied && patrols.manned(car) && Math.abs(vehicle.speed) > 3) {
    vehicle.speed *= 0.82;
    vehicle.heading += (spot.x > 0 ? 1 : -1) * Math.min(0.3, car.crash * 0.05);
    kickCamera(0.12, Math.sin(car.heading), Math.cos(car.heading));
  }
  if (!mine) return;
  if (patrols.manned(other) && force > 0.1) commit('police_assault', other.x, other.z, 16);
  traffic.bumped(other, force);
  crowd.carHarmed(other, 'bump', presence);
}

/** Segundos hasta la próxima raya del costado que va rozando. */
let rubIn = 0;
/** Mi coche se raspa contra lo que va rozando. */
function rubSide(dt: number): void {
  rubIn -= dt;
  if (vehicle.rub === 0 || rubIn > 0 || Math.abs(vehicle.speed) < 2 || vehicle instanceof Bike) return;
  rubIn = 0.12;
  wearOf(vehicle)?.scrape(vehicle.rub, -vehicle.bulk.nose, vehicle.bulk.nose, Math.min(0.12, Math.abs(vehicle.speed) * 0.008));
}

/** La moto cae y quien iba en ella sale despedido hacia `dx, dz`. */
function spill(bike: Bike, dx: number, dz: number, speed: number): void {
  const slide = Math.min(6, speed * 0.6);
  if (bike.fallen) {
    bike.shove(dx * slide, dz * slide);
    return;
  }
  const mine = bike === vehicle && bike.occupied;
  const harm = bikeHarm(speed, mine && player.helmeted);
  const side = dx * Math.cos(bike.heading) - dz * Math.sin(bike.heading);
  bike.topple(Math.abs(side) > 0.3 ? (side > 0 ? 1 : -1) : Math.random() < 0.5 ? 1 : -1, dx * slide, dz * slide);
  sound.play('fall', bike, { gain: 0.6, delay: 0.3 });
  if (mine) {
    bike.occupied = false;
    const at = bike.doorway(footWorld) ?? bike;
    const helmeted = player.helmeted;
    player.reset(at.x, at.z, from(bike.y, () => world.groundAt(at.x, at.z)));
    if (helmeted) player.helm(true);
    hurtPlayer(harm, dx, dz);
    player.knock(dx, dz, Math.min(7, speed * 0.7));
    return;
  }
  const rider = traffic.driverOf(bike) && traffic.evict(bike);
  if (!rider) return;
  rider.accident = true;
  // Sale despedido: no se baja por su pie.
  rider.leaving = undefined;
  npcs.runOver(rider, harm, dx * speed * 0.7, dz * speed * 0.7);
}

/** Segundos hasta que volver a tirotear un coche patrulla cuenta como otro delito. */
let sinceCopCar = 0;

const UPWARD = new THREE.Vector3(0, 1, 0);

/** Cristales de ventanas y escaparates que atraviesa la bala: saltan esquirlas. */
function crossPanes(pellet: ShotOutcome['pellets'][number] | undefined): void {
  if (!pellet || pellet.endY === undefined) return;
  const [x, z] = [pellet.endX - pellet.dx * pellet.distance, pellet.endZ - pellet.dz * pellet.distance];
  let within = false;
  for (let d = 0.2; d < pellet.distance; d += 0.12) {
    const y = muzzleAt.y + ((pellet.endY - muzzleAt.y) * d) / pellet.distance;
    const now = world.paneAt(x + pellet.dx * d, z + pellet.dz * d, player.floor, y);
    if (now && !within) {
      const at = new THREE.Vector3(x + pellet.dx * d, y, z + pellet.dz * d);
      const back = new THREE.Vector3(-pellet.dx, 0, -pellet.dz);
      fx.impact(at, back, 'glass', PLAIN, null);
      fx.shatter(at, back, 14);
      sound.play('hitGlass', at, { gain: 0.7 });
    }
    within = now;
  }
}

/** Balas, impactos y sangre de un disparo ya resuelto. */
function showShot(outcome: ShotOutcome, damage = 0, carAt: THREE.Vector3 | null = null): void {
  shooting = SHOOTING_S;
  const targets = outcome.pellets.some((p) => p.hitWall) ? bulletTargets(world.root, []) : [];
  // Con ocho perdigones bastan unos pocos golpes.
  let heard = 0;
  const impact = (name: SoundName): void => {
    heard += 1;
    if (heard <= 3) sound.play(name, shotEnd, { gain: 0.5, delay: 0.02 * heard, reach: 7 });
  };
  crossPanes(outcome.pellets[0]);
  for (const pellet of outcome.pellets) {
    const ground = floorUnder(pellet.endX, pellet.endZ, player.position.y + 1);
    shotEnd.set(pellet.endX, pellet.endY === undefined || pellet.hitAgent ? (pellet.endY !== undefined && pellet.part !== 'torso' ? pellet.endY : ground + 1.2) : Math.max(ground + 0.05, pellet.endY), pellet.endZ);
    if (pellet.hitAgent) {
      fx.tracer(muzzleAt, shotEnd);
      fx.blood(shotEnd, pellet.dx, pellet.dz, 0.5);
      impact('hitBody');
      continue;
    }
    const struckCar = pellet.hitWall ? [...fleet, ...displays].find((car) => car.collides(pellet.endX, pellet.endZ, 0.3, pellet.endY === undefined ? undefined : pellet.endY - 0.15)) : undefined;
    if (struckCar) {
      // Hacia la altura a la que se apuntaba, con la dispersión del disparo.
      const reach = carAt ? Math.hypot(carAt.x - muzzleAt.x, carAt.z - muzzleAt.z) : pellet.distance;
      shotDir.set(pellet.dx * reach, (carAt?.y ?? shotEnd.y - 0.35) - muzzleAt.y, pellet.dz * reach).normalize();
      // De la boca del arma, que no está en el centro del cuerpo, al punto señalado.
      if (carAt) shotDir.subVectors(carAt, muzzleAt).normalize().applyAxisAngle(UPWARD, -pellet.angle);
      if (shootCar(struckCar, damage, damage > 0)) {
        // Solo los disparos del jugador hacen daño aquí.
        if (damage > 0) careOf(struckCar).shot = true;
        if (damage > 0 && displays.includes(struckCar)) commit('vandalism', struckCar.x, struckCar.z, 16, true);
        else if (damage > 0) {
          traffic.alarm(struckCar.x, struckCar.z, 2);
          if (patrols.manned(struckCar) && sinceCopCar <= 0) {
            sinceCopCar = 4;
            commit('police_assault', struckCar.x, struckCar.z, 20, true);
          }
          crowd.carHarmed(struckCar, 'shot', presence);
        }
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
      const hit = strike(bulletRay, targets).find((h) => h.face);
      if (hit) {
        const mesh = hit.object as THREE.Mesh;
        const material = mesh.material as THREE.MeshStandardMaterial;
        hitNormal.copy(hit.face!.normal).transformDirection(mesh.matrixWorld);
        if (hitNormal.dot(shotDir) > 0) hitNormal.negate();
        const surface = surfaceOf(mesh, hit.face!.a);
        const color = world.mats.paintwork.spot(mesh, hit.face!.a)?.color ?? material.color ?? PLAIN;
        shotEnd.copy(hit.point);
        impact(IMPACT_SOUND[surface]);
        // En el coche la marca se quedaría flotando al moverse.
        if (surface === 'earth' && splash(hit.point.x, hit.point.z, hit.point.y, 1.1)) sound.play('stepWater', hit.point, { gain: 0.7 });
        else fx.impact(hit.point, hitNormal, surface, color, surface === 'metal' || surface === 'glass' ? null : mesh);
      } else {
        fx.impact(shotEnd, hitNormal.copy(shotDir).negate(), 'stone', PLAIN, null);
        impact('hitStone');
      }
    }
    fx.tracer(muzzleAt, shotEnd);
  }
}

/** Cuándo el jugador pasa por encima de un cuerpo que no puede rodear. */
const stepOver = new StepOver();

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
  // En moto se va al aire: el golpe llega igual que a quien está de pie.
  const riders = new Map<NpcAgent, Bike>();
  for (const bike of fleet) {
    const rider = bike instanceof Bike && !bike.fallen && Math.abs(bike.x - x) + Math.abs(bike.z - z) < 6 ? traffic.driverOf(bike) : null;
    if (rider) riders.set(Object.assign(rider, { x: bike.x, z: bike.z, y: bike.y }), bike as Bike);
  }
  const target = findMeleeTarget([...npcs.agents, ...riders.keys()], x, z, dx, dz, range, player.floor);
  if (!target) return;
  const len = Math.hypot(dx, dz) || 1;
  const bike = riders.get(target);
  if (bike) {
    spill(bike, dx / len, dz / len, Math.max(3, Math.abs(bike.speed)));
    // Se lo ha hecho el jugador: que se lo tenga en cuenta.
    target.accident = false;
  }
  if (!npcs.damageAgent(target, damage, dx / len, dz / len) && !bike) return;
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
  ground.sync(player.position.x, player.position.z);
}

/** ¿Hay un arma en ese punto al otro lado de una pared? Hay que estar en la misma casa, o los dos en la calle. */
const sameHouse = (at: { x: number; z: number }): boolean => world.buildingAt(at.x, at.z) === world.buildingAt(player.position.x, player.position.z);
const droppedNear = (): Dropped | null => (vehicle.occupied ? null : ground.near(player.position.x, player.position.z, player.floor, 1.1, sameHouse));

/** Suelta a los pies un arma de las que lleva. */
function dropWeapon(id: string): void {
  const slot = release(inventory, arsenal, id);
  if (!slot) return;
  const { x, z } = player.position;
  const { floor } = player;
  const home = world.buildingAt(x, z);
  ground.drop(slot, { x, z, floor }, (gx, gz) => world.groundAt(gx, gz) + floor * FLOOR_M, (gx, gz, wide) => world.buildingAt(gx, gz) === home && !footWorld.collide(gx, gz, wide, floor), Math.atan2(player.facingX, player.facingZ));
  syncEquippedWeapon();
}

/** Coge un arma si hay hueco; si no, pregunta por cuál se cambia. `take` la coge de verdad y cuenta cómo ha ido; `back`, a dónde se vuelve. */
function makeRoom(weapon: WeaponDef, take: () => string, back: (said: string) => void, leave?: () => void, at: Vehicle | null = null): void {
  const old = rivals(inventory, arsenal, weapon);
  if (old.length === 0) {
    back(take());
    return;
  }
  releaseInput();
  // Ante un maletero, el hueco que deja la que se saca vale para la otra.
  const boot = at ?? trunkFor(weapon);
  shopUi.show(swapScreen({
    wanted: weapon.name.toLowerCase(), long: weapon.twoHanded, most: CARRY[reachOf(weapon)], money: () => wallet.balance,
    old: old.map(({ weapon: w, legal, serial }) => ({ id: w.id, name: w.name, image: thumbs.get(w.id), note: `${legal ? serial : 'Sin licencia'}${w.magazine ? ` · ${arsenal.loaded(w.id)} dentro` : ''}` })),
    places: [{ id: 'suelo', verb: 'Dejarla en el suelo', text: 'Se queda a tus pies, con sus balas y su licencia. Puedes volver a por ella.' }, ...(boot ? [{ id: 'maletero', verb: boot.model.hold ? 'A la furgoneta' : 'Al maletero', text: `Se queda en el ${carName(boot)}, con su licencia.` }] : [])],
    swap(id, place) {
      const name = weaponById(id)!.name.toLowerCase();
      if (place === 'maletero' && boot) {
        const slot = release(inventory, arsenal, id);
        const said = take();
        if (slot && !cargo.stow(boot, slot)) ground.drop(slot, { ...player.position, floor: player.floor }, (gx, gz) => world.groundAt(gx, gz), () => true, 0);
        syncEquippedWeapon();
        dressTrunk(boot);
        const told = `${said} ${name.charAt(0).toUpperCase()}${name.slice(1)}, ${boot.model.hold ? 'a la furgoneta' : 'al maletero'}.`;
        back(told);
        return told;
      }
      dropWeapon(id);
      const said = `${take()} Has dejado ${name} en el suelo.`;
      back(said);
      return said;
    },
    cancel: () => back(''),
    leave,
  }));
}

/** Recoge una de las que había soltado. */
function takeDropped(one: Dropped): void {
  const weapon = weaponById(one.slot.item.id);
  if (!weapon) return;
  if (inventory.count(weapon.id) > 0) {
    notify('Ya llevas una igual.');
    return;
  }
  makeRoom(weapon, () => {
    ground.lift(one);
    regain(inventory, arsenal, one.slot);
    keepNew(weapon);
    return `Coges ${weapon.name.toLowerCase()}.`;
  }, afterSwap);
}

/** De vuelta a la calle tras elegir. */
function afterSwap(said: string): void {
  shopUi.close();
  if (said) notify(said, 3200);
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
  if (inventory.count(weapon.id) > 0) {
    notify('Ya tienes esa arma.');
    return;
  }
  makeRoom(weapon, () => stealPickup(spawn, weapon), (said) => {
    shopUi.close();
    if (said) notify(said, 4800);
  });
}

function stealPickup(spawn: PickupSpawn, weapon: WeaponDef): string {
  addIllegalWeapon(inventory, weapon);
  pickedPickups.set(spawn.id, weapon.id);
  const group = pickupViews.get(spawn.id);
  if (group) group.visible = false;
  keepNew(weapon);
  return `${weapon.name}: sin registrar y sin licencia. Es ilegal llevarla a la vista.`;
}

// ------------------------------------------------------------ testigos y delito

/** ¿Hay línea limpia hasta un punto? El coche aparcado también tapa, salvo con `past`; un murete, solo a quien está agachado (`low`). */
function clearView(viewer: NpcAgent, x: number, z: number, past = false, low = 0, rise = 0): boolean {
  const dx = x - viewer.x;
  const dz = z - viewer.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.4) return true;
  const [ux, uz] = [dx / dist, dz / dist];
  const line = shotLine(viewer.y + GUN_M + rise, chestAt(x, z, viewer.floor, viewer.y) - low + rise, dist);
  return clearLine(viewer.seat || past ? world : footWorld, viewer.x, viewer.z, ux, uz, dist, viewer.floor, line, 0.35);
}

/** De los ojos del agente a la cabeza del otro, por encima de la línea del pecho. */
const HEAD_RISE_M = 0.35;
/** A pie y sin agacharse, la cabeza asoma por encima de un coche o de una tapia baja. */
const headUp = (): boolean => !vehicle.occupied && !player.fallen && player.low < 0.15;

/** Una farola o un tronco no esconden a nadie: basta con que se le vea por uno de los dos lados. */
function clearLine(where: Parameters<typeof firstWallDistance>[0], x: number, z: number, ux: number, uz: number, dist: number, floor: number, line: (d: number) => number, slack: number): boolean {
  return [0, 0.3, -0.3].some((side) => firstWallDistance(where, x + uz * side, z - ux * side, ux, uz, dist, floor, line, true, dist - slack) >= dist - slack);
}

/** Discoteca en la que cae un punto: con la puerta cerrada, lo que se dice dentro se queda dentro. */
function clubAt(x: number, z: number): Building | null {
  const b = world.buildingAt(x, z);
  return b?.def.fit?.club ? b : null;
}

/** Lo que lleva encima el jugador y no es suyo: a quién se le ha quitado. */
let loot: { owner: NpcAgent; who: number | undefined; cash: number } | null = null;
/** Atraco a una caja en curso: céntimos sueltos y total. */
let heist: { clerk: NpcAgent; loose: number; total: number; idle: number } | null = null;

const crowd: Crowd = new Crowd(npcs, paths, {
  sees: clearView,
  doorway: (local) => shopLife.doorway(local),
  indoors: (from, x, z) => world.contains(x, z) && world.buildingAt(from.x, from.z) === world.buildingAt(x, z),
  purse() {
    const cash = Math.min(60, Math.floor(wallet.balance * 0.4));
    wallet.spend(cash);
    return cash;
  },
  snatched(thief, victim, cash) {
    sound.play('whoosh', thief, { gain: 0.5, reach: 14 });
    if (!victim) {
      kickCamera(0.08, player.facingX, player.facingZ);
      notify(`¡Te han quitado ${cash} €! Alcanza al ladrón.`, 4500);
    } else if (Math.hypot(thief.x - player.position.x, thief.z - player.position.z) < 20) notify('Un ladrón acaba de dar un tirón.', 3200);
  },
  recovered(cash, victim, by) {
    if (!victim) {
      wallet.earn(cash);
      notify(by === 'police' ? `La policía ha detenido al ladrón: recuperas ${cash} €.` : `Recuperas tus ${cash} €.`, 3600);
    } else if (by === 'player') {
      wallet.earn(cash);
      loot = { owner: victim, who: victim.who, cash };
      notify(`Has recuperado ${cash} €. Puedes devolvérselos a ${crowd.nameOf(victim) ?? 'su dueño'} o quedártelos.`, 5200);
    }
  },
  till(clerk, cash) {
    heist ??= { clerk, loose: 0, total: 0, idle: 0 };
    heist.loose += cash;
    heist.total += cash;
    heist.idle = 0;
    const whole = Math.floor(heist.loose);
    heist.loose -= whole;
    wallet.earn(whole);
  },
  alarm(clerk) {
    crime.report('robbery', 1, clerk.x, clerk.z, performance.now() / 1000);
    raise(clerk);
    notify('Ha saltado la alarma: la policía viene hacia aquí.', 4200);
  },
  punch(from) {
    const dx = player.position.x - from.x;
    const dz = player.position.z - from.z;
    const len = Math.hypot(dx, dz) || 1;
    sound.play('punch', from, { gain: 0.7 });
    hurtPlayer(6, dx / len, dz / len);
  },
  needsMedic: (body) => trafficOn && !medics.known(body),
  medicCalled(body, from) {
    medics.report(body, from);
  },
  calling() {
    notify('Un testigo está llamando a la policía. Si te acercas, colgará.', 3600);
  },
  reported(incidents) {
    // Una llamada cuenta lo peor que ha pasado, no la suma de todo.
    const worst = [...incidents].sort((a, b) => gravity(b.kind) - gravity(a.kind))[0]!;
    for (let n = 0; n < Math.min(2, worst.times); n += 1) crime.report(worst.kind, 1, worst.x, worst.z, performance.now() / 1000);
    const last = incidents[incidents.length - 1]!;
    raise(last);
    notify(`Han avisado a la policía. Buscan ${hunt.wantedFor}.`, 3600);
  },
});
crowd.town = { bounds: world.zone.bounds, ...(world.zone.settled ? { reach: world.zone.settled } : {}) };

/** Estudio del barrio en el que está el jugador; se repite al cambiar de barrio. */
const surveyed = { x: FIRST.x, z: FIRST.z };
crowd.setPlaces(findPlaces(world.zone, world, paths, surveyed));
crowd.setGatherings(world.zone.gatherings, world.zone.views, world.zone.works);
/** La misión. En la zona inventada no hay. */
const story = new Story({
  text: (from, text) => apps.receive(from, text),
  ring: () => sound.play('ring', null, { gain: 0.45 }),
  guide: (at, name) => mapScreen.aim(at, name),
  unguide() {
    mapScreen.forget();
    guide.clear();
  },
  park: parkJob,
  release() { if (job) job.done = true; },
  alarm() {
    const { x, z } = player.position;
    if (creative.calm && creative.on) return;
    deed = guise();
    crime.report('theft', 2, x, z, performance.now() / 1000);
    raise(player.position);
  },
  pay(cash, concept) {
    wallet.concept = concept;
    wallet.earn(cash);
    wallet.concept = '';
    refreshHudNow();
  },
  heal: () => { health = MAX_HEALTH; },
  banner: (title, text, good) => hud.banner(title, text, good),
  note: (text) => notify(text, 4600),
  cast: (ids) => { crowd.corners.cued = new Set(ids); },
  save() { swag.cut = story.cut; },
});
function parkJob(): void {
  clearJob();
  const bay = CAR_BAYS.find((b) => !fleet.some((c) => Math.hypot(c.x - b.x, c.z - b.z) < 4)) ?? CAR_BAYS[0]!;
  const dummy = parked.wanted(bay.x, bay.z);
  const taken = dummy && Math.hypot(dummy.x - bay.x, dummy.z - bay.z) < 2.5 ? dummy.index : null;
  if (taken !== null) parked.yield(taken, true);
  const car = createVehicle(bay, 'classic');
  const model = carModels.get('classic');
  if (model) car.attachModel(model, CAR_PAINT);
  car.settle(world);
  scene.add(car.root);
  job = { car, bay: taken, done: false };
  countFleet();
  shade.refresh();
}

function clearJob(): void {
  if (!job) return;
  if (vehicle === job.car) vehicle = homeCar;
  if (job.bay !== null) parked.yield(job.bay, false);
  cares.delete(job.car);
  job.car.dispose();
  job = null;
  countFleet();
}

function updateStory(dt: number): void {
  if (inTestZone) return;
  const { x, z } = player.position;
  if (job?.done && !job.car.occupied && !job.car.boarding && ride?.car !== job.car && Math.hypot(job.car.x - x, job.car.z - z) > 70) clearJob();
  const car = job && !job.done ? job.car : null;
  if (job) job.car.root.visible = job.car.occupied || Math.hypot(job.car.x - x, job.car.z - z) < OWN_CAR_M;
  story.update(dt, {
    me: { x, z }, alive: downFor < 0 && !custody, wanted: crime.wantedLevel, driving: car?.occupied === true,
    car: car && { x: car.x, z: car.z, speed: car.speed, health: car.health, wrecked: car.wrecked },
  });
}
crowd.setCorners([...(world.zone.corners ?? []), ...(inTestZone ? [] : story.people)], [], null, Math.floor(Math.random() * 1e9));
const cornerView = new CornerView((id, hand, out) => npcView.palmPoint(id, hand, out), (x, z) => world.groundAt(x, z));
scene.add(cornerView.root);
crowd.garage = traffic;
crowd.timetable = (stop) => buses.news(stop);
if (signalPlan.crossings.length > 0) crowd.signals = signals;
const gatherView = new GatherView((x, z) => world.groundAt(x, z));
scene.add(gatherView.mesh);
const service = world.zone.railway?.service;
const train = service ? new Train(world.mats, Array.from({ length: service.length / 2 }, (_, i) => ({ x: service[i * 2]!, z: service[i * 2 + 1]! })), trackBed(world.zone.decks ?? [], (x, z) => world.terrain.baseHeightAt(x, z))) : null;
if (train) scene.add(train.root);
const dogs = new Dogs((x, z) => world.groundAt(x, z), (x, z) => world.collide(x, z, 0.18, 0), (a, hand, out) => npcView.palmPoint(a.id, hand, out));
scene.add(dogs.root);
let survey: Generator<void, Places, void> | null = null;
let hurry = false;
/** Lo último que se miró fue de pasada. */
let glanced = false;

function updatePlaces(x: number, z: number): void {
  const swift = onward.x !== 0 || onward.z !== 0;
  const [px, pz] = [x + onward.x, z + onward.z];
  const moved = Math.hypot(px - surveyed.x, pz - surveyed.z);
  // Sin los muros puestos, cualquier sitio parece libre.
  if (!swift && !world.settled) {
    if (survey) surveyed.x = Infinity;
    survey = null;
    return;
  }
  // Si se ha ido lejos a media búsqueda, lo que se estaba mirando ya no sirve. De paso, a toda prisa,
  // vale una ojeada; al aflojar se mira el sitio como es debido.
  if (moved > (survey ? 45 : 26) || (glanced && !swift)) {
    if (swift && !world.walled(px, pz, SURVEY_M - 24)) return;
    hurry = moved > 45;
    glanced = swift;
    surveyed.x = px;
    surveyed.z = pz;
    survey = surveyPlaces(world.zone, world, paths, surveyed, swift ? world.zone.roads : undefined);
  }
  // Como mucho un milisegundo por fotograma; recién llegado de lejos, algo más, que la calle está vacía.
  const until = performance.now() + (arrivalFor >= 0 ? 12 : hurry ? 4 : 1);
  while (survey && performance.now() < until) {
    const step = survey.next();
    if (!step.done) continue;
    crowd.setPlaces(step.value);
    survey = null;
    hurry = false;
  }
}

/** Metros que lleva de ventaja lo que se prepara por delante cuando se va deprisa, en coche o en lo que sea. */
function lookOnward(dt: number): void {
  const { x, z } = player.position;
  const [vx, vz] = [(x - passed.x) / dt, (z - passed.z) / dt];
  Object.assign(passed, { x, z });
  const jump = Math.hypot(vx, vz) > 90;
  const k = 1 - Math.exp(-4 * dt);
  passed.vx = jump ? 0 : passed.vx + (vx - passed.vx) * k;
  passed.vz = jump ? 0 : passed.vz + (vz - passed.vz) * k;
  const v = Math.hypot(passed.vx, passed.vz);
  const lead = v < 8 ? 0 : Math.min(44, (v - 8) * 1.8);
  onward.x = lead > 0 ? (passed.vx / v) * lead : 0;
  onward.z = lead > 0 ? (passed.vz / v) * lead : 0;
}

const photo = h('div.photo-flash');
const talkCard = new TalkCard({ answer: answerCard, close: closeCard });
/** Una llamada de la misión va antes que la charla de la calle. */
function answerCard(n: number): void {
  if (story.card) story.answer(n);
  else if (tasks.card) tasks.answer(n);
  else if (visits.card) visits.answer(n);
  else crowd.corners.answer(n);
}
function closeCard(): void {
  if (story.card) story.hangUp();
  else if (tasks.card) tasks.close();
  else if (visits.card) visits.close();
  else crowd.corners.close();
}
ui.append(photo, talkCard.root);
crowd.corners.desk = {
  money: () => wallet.balance,
  spend: (cash) => wallet.spend(cash),
  earn: (cash) => wallet.earn(cash),
  note: (text, ms) => notify(text, ms),
  flash() {
    photo.classList.remove('on');
    void photo.offsetWidth;
    photo.classList.add('on');
  },
  dress(def, on) {
    world.dress(def.id, on);
    shade.refresh();
  },
  parts: (def) => world.partsOf(def.id),
  part(def, part, on) {
    world.dressPart(def.id, part, on);
    shade.refresh();
  },
  save() {},
  found(def, count, total) {
    notify(`${def.name} (${count} de ${total}). ${def.hint}`, 6500);
  },
};

/** Conversación, encargo y decorado vivo de los rincones. */
function updateCorners(dt: number): void {
  const { corners } = crowd;
  updateStory(dt);
  talkCard.update(story.card ?? tasks.card ?? visits.card ?? corners.card);
  const speaker = corners.speaker ?? meetings.facing;
  player.heed = speaker && { dx: speaker.x - player.position.x, dz: speaker.z - player.position.z };
  const { goal, task } = corners;
  hud.task(goal ? `${goal.label} · ${Math.ceil(goal.left)} s` : (story.waiting ? tasks.label : null) ?? story.label ?? crews.label ?? tasks.label, goal && task ? goal.left / task.def.seconds : -1);
  for (const site of corners.sites) cityMap.move(site.def.name, site.def.path ? site.anchor() : null, site.here);
  player.haul = corners.loaded;
  cornerView.update(corners, dt);
  if (petting > 0 && (petting -= dt) <= 0) {
    player.workAt = null;
    player.stooped = false;
  }
}

/** Segundos que le quedan acariciando a un perro. */
let petting = 0;

function petDog(): boolean {
  const owner = player.floor === 0 ? dogs.within(player.position.x, player.position.z, 1.7) : null;
  if (!owner) return false;
  const dog = dogs.pet(owner);
  if (!dog || petting > 0) return true;
  petting = 2.8;
  player.stooped = true;
  player.workAt = { dx: dog.x - player.position.x, dz: dog.z - player.position.z };
  const { name } = breedOf(owner.who ?? owner.id);
  owner.say = { text: [`Es ${name}. Más bueno que el pan.`, `Le has caído bien. Es ${name}, por si pregunta.`, 'Cuidado, que ahora no te suelta.', 'Si te da la pata, ya es tuyo.'][Math.floor(Math.random() * 4)]!, left: 3.4, loud: false };
  return true;
}

const bubbles = new Bubbles(element('bubbles'));
const headAt = new THREE.Vector3();

const presence: Presence = {
  x: 0, z: 0, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour: 12, sees: (at) => inShot({ x: at.x, y: world.groundAt(at.x, at.z), z: at.z }),
};

/**
 * Un delito a la vista de un agente se sabe al momento; si solo lo han visto
 * vecinos, la policía no se entera hasta que alguno llama.
 */
function commit(kind: CrimeKind, x: number, z: number, radius: number, heard = false): void {
  const officers = [...npcs.agents, ...patrols.aboard].filter((a) => a.active && a.alive && a.role === 'police'
    && Math.hypot(a.x - x, a.z - z) <= Math.max(16, radius) && (heard || clearView(a, x, z)));
  if (officers.length > 0) {
    deed = guise();
    crime.report(kind, officers.length, x, z, performance.now() / 1000);
    // La policía ya lo sabe, pero los vecinos que lo han visto tampoco lo olvidan.
    crowd.observe(kind, x, z, radius, heard, true);
    raise(player.position);
  } else if (crowd.witness(kind, x, z, radius, heard) > 0) deed = guise();
  // Un tiro se oye desde las casas aunque la calle esté vacía.
  else if (kind === 'gunfire' && !overheard && crime.wantedLevel === 0 && carsReach({ x, z })) overheard = { x, z, left: 7 };
}

/** Disparos que solo han oído los vecinos desde casa, y lo que tardan en llamar. */
let overheard: { x: number; z: number; left: number } | null = null;
function updateOverheard(dt: number): void {
  if (!overheard || (overheard.left -= dt) > 0) return;
  const { x, z } = overheard;
  overheard = null;
  if (crime.wantedLevel > 0) return;
  crime.report('gunfire', 1, x, z, performance.now() / 1000);
  raise({ x, z });
  notify('Un vecino ha oído los disparos y ha llamado a la policía.', 3600);
}

/** Cómo iba el jugador la última vez que alguien lo vio hacer algo. */
let deed: Guise | null = null;

const tagOf = (car: Vehicle, own = ownCars.find((o) => o.car === car)): string => `${car.root.id}-${car.kind}-${car.tuning?.paint ?? ''}${own?.plate ?? ''}`;
function guise(): Guise {
  const { outfit } = closet;
  const driving = vehicle.occupied ? vehicle : null;
  return {
    clothes: outfitKey(outfit), clothesText: describeOutfit(outfit),
    // Con otra matrícula ya no es el que buscan.
    ride: driving ? tagOf(driving) : null, rideText: driving ? `un vehículo: ${CAR_MODELS[driving.kind].name}` : '',
  };
}

/** Cómo ve la gente al jugador. Solo se rehace si cambia de ropa o de vehículo. */
let looked: { outfit: Outfit; ride: Vehicle | null; battered: boolean; look: PlayerLook } | null = null;
function playerLook(): PlayerLook {
  const { outfit } = closet;
  const ride = vehicle.occupied ? vehicle : null;
  const battered = ride !== null && ride.health < 45;
  if (looked?.outfit !== outfit || looked.ride !== ride || looked.battered !== battered) {
    const { clothes, clothesText, ride: plate } = guise();
    looked = { outfit, ride, battered, look: { clothes, text: clothesText, ride: plate, style: styleOf(outfit), rideClass: ride ? rideClassOf(ride.kind, ride.health) : myBus ? 'autobus' : null } };
  }
  return looked.look;
}

/** La policía sabe que ha pasado algo aquí, y a quién buscar. */
function raise(at: Vec2): void {
  hunt.describe(deed ?? guise());
  force.tip(at.x, at.z);
  hunt.spot(at, Math.max(1, crime.wantedLevel));
}

function reportAssault(victim: NpcAgent | null, px: number, pz: number): void {
  // A los de una banda no los denuncia nadie: los tiros ya se han oído.
  if (victim && crews.struck(victim)) {
    crowd.violence(px, pz, 13, victim);
    return;
  }
  const dead = victim !== null && !victim.alive;
  commit(victim?.role === 'police' ? (dead ? 'police_homicide' : 'police_assault') : dead ? 'homicide' : 'assault', px, pz, 14);
  crowd.violence(px, pz, 13, victim);
}

// ------------------------------------------------------------------- policía

const wound = element('wound');
const blackout = element('blackout');

const suspect: Suspect = { x: 0, z: 0, floor: 0, speed: 0, armed: false, inCar: false, alive: true };

/** Casas y locales por dentro, tal como los ve la policía. */
const storeys = new WeakMap<Building, Storeys>();
function storeysAt({ x, z }: { x: number; z: number }): Storeys | null {
  const house = world.buildingAt(x, z);
  if (!house) return null;
  let known = storeys.get(house);
  if (!known) {
    const { def } = house;
    const corners = [[def.x0, def.z0], [def.x0 + def.w, def.z0], [def.x0, def.z0 + def.d], [def.x0 + def.w, def.z0 + def.d]].map(([u, v]) => localToWorld(def, u!, v!));
    const [xs, zs] = [corners.map((p) => p.x), corners.map((p) => p.z)];
    // A un ático se sube por su portal: la policía lo busca allí.
    const portal = def.host ? [...LUXURY_LIFTS].find(([, up]) => up.loft === def.id)?.[0] : undefined;
    const low = portal === undefined ? undefined : world.house(portal);
    if (def.host && !(low?.lift && house.lift)) return null;
    const below = low && storeysAt(low.lift!.stand);
    storeys.set(house, known = {
      ...(below ? { lobby: below.bounds } : {}),
      id: def.id, flights: low ? [{ foot: { ...low.lift!.stand, y: low.lift!.at.y }, head: { ...house.lift!.stand, y: house.lift!.at.y } }] : house.flights(), door: below?.door ?? { out: house.doorstep(1.2), in: house.doorstep(-0.8) },
      bounds: { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) },
      collide: (px, pz, r, floor) => !house.contains(px, pz) || house.collide(px, pz, r, floor),
    });
  }
  return known;
}

let medicLanding: Landing | null = null;
/** Hasta cuándo dura el peligro del último tiro, para quien trabaja en la calle. */
let gunfire = { x: 0, z: 0, left: 0 };
/** Segundos que se da por abierto el tiroteo tras el último disparo de cualquiera. */
const SHOOTING_S = 3;
let shooting = 0;
const medics: Medics = new Medics(traffic, world.zone.roads, paths, npcs, {
  sees: clearView,
  hidden: (x, z) => unseen(x, z),
  landing: (goal) => (medicLanding ??= new Landing(paths, kerbs(world.zone.roads, true))).to(goal),
  roads: carsReach,
  away: (x, z) => world.zone.urban === true && Math.hypot(x - player.position.x, z - player.position.z) > 170,
  danger: (a) => gunfire.left > 0 && Math.hypot(a.x - gunfire.x, a.z - gunfire.z) < 24,
  lie: (a) => npcView.lie(a.id),
  landed(medic, car) {
    npcs.adopt(medic);
    sound.play('doorOpen', car, { gain: 0.5, reach: 18 });
  },
  gone(medic) {
    npcs.remove(medic);
  },
  called(from) {
    if (from && Math.hypot(from.x - player.position.x, from.z - player.position.z) < 45) notify(from.role === 'police' ? 'Un agente ha pedido una ambulancia.' : 'Han llamado a una ambulancia.', 3200);
  },
  taken(patient, ward) {
    pooled.delete(patient);
    if (ward && Math.hypot(patient.x - player.position.x, patient.z - player.position.z) < 45) notify(`Se lo llevan ${ward.to}.`, 3600);
  },
  admitted(patient) {
    pooled.delete(patient);
    crowd.admitted(patient);
    // Quien tiene un puesto fijo vuelve a él cuando le dan el alta.
    if (!patient.resident && !patient.temporary && patient.waypoints.length > 0 && patient.role !== 'police') discharges.push({ a: patient, left: 300 });
  },
  vacate: vacateWard,
}, world.zone.wards);
const discharges: { a: NpcAgent; left: number }[] = [];
function updateDischarges(dt: number): void {
  for (const d of discharges) d.left -= dt;
  const i = discharges.findIndex(({ a, left }) => left <= 0 && unseen(a.waypoints[0]!.x, a.waypoints[0]!.z));
  if (i >= 0) npcs.discharge(discharges.splice(i, 1)[0]!.a);
}
const upstairs = new Upstairs(paths, storeysAt);
/** ¿Hay tiro limpio de un punto a otro de la calle? `low`, lo que se agacha quien está en el segundo. */
function sightline(a: Vec2, b: Vec2, low = 0): boolean {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const dist = Math.hypot(dx, dz);
  const { y } = player.position;
  return dist < 0.4 || firstWallDistance(footWorld, a.x, a.z, dx / dist, dz / dist, dist, 0, shotLine(chestAt(a.x, a.z, 0, y) + GUN_M - CHEST_M, chestAt(b.x, b.z, 0, y) - low, dist), false, dist - 0.35) >= dist - 0.35;
}
const force = new PoliceForce(npcs, paths, world.zone.policeEntries, {
  upstairs,
  task: (officer) => raids.task(officer),
  // Desde dentro del coche, el propio coche no tapa; y un coche no se esconde detrás de otro.
  // Dentro de la caja de una furgoneta solo cuenta si lo vieron meterse.
  sees: (from, to) => !(nook && !nook.seen && nook.p > 0.9) && !homeLife.sealed && (clearView(from, to.x, to.z, to.inCar, player.low) || (headUp() && clearView(from, to.x, to.z, false, 0, HEAD_RISE_M))),
  open: (a, b) => sightline(a, b, player.low),
  tackle,
  resist(officer) {
    crime.report('resisting', 1, officer.x, officer.z, performance.now() / 1000);
    raise(player.position);
    notify('Te has ido sin parar: ahora vienen a detenerte.', 3600);
  },
  aboard: () => patrols.aboard,
  ride: (officer) => patrols.ride(officer),
  embark: (officer) => patrols.embark(officer),
  // Si vienen coches y paran a la puerta bastan unos pocos a pie; si no hay ninguno en camino o la calle queda lejos, van más.
  motorised: () => trafficOn && patrols.answering && roadWithin(suspect, 60),
  entry: footWay,
  hidden: (x, z) => unseen(x, z),
  shoot: policeShot,
  quarry: () => crowd.fugitive,
  collar(officer) {
    sound.play('cuffs', officer, { gain: 0.5, reach: 14 });
    crowd.collar('police');
  },
  warn(officer) {
    sound.play('whistle', officer, { gain: 0.5, reach: 18 });
    notify(vehicle.occupied ? '¡Alto, policía! Detén el coche.' : `¡Alto, policía! Guarda el arma o levanta las manos (${bindings.name('yield')}).`, 3600);
  },
});

/** Placaje: lo tira al suelo o se lleva el agente la costalada. */
function tackle(officer: NpcAgent): void {
  const [dx, dz] = [player.position.x - officer.x, player.position.z - officer.z];
  const len = Math.hypot(dx, dz) || 1;
  if (Math.random() < 0.4) {
    officer.hit = { dx: dx / len, dz: dz / len, force: 0.3, count: (officer.hit?.count ?? 0) + 1 };
    officer.down = 1.9;
    sound.play('fall', officer, { gain: 0.5 });
    return;
  }
  handsUp = false;
  hurtPlayer(4, dx / len, dz / len);
  if (downFor >= 0) return;
  player.knock(dx / len, dz / len, 3);
  sound.play('fall', null, { gain: 0.6, delay: 0.2 });
}

/** Se entrega con las manos en alto; moverse las baja. */
let handsUp = false;

function toggleHands(): void {
  if (handsUp) {
    handsUp = false;
    return;
  }
  if (crime.wantedLevel < 1 || vehicle.occupied || ride || carrier() || downFor >= 0 || player.fallen || creative.flying) return;
  phone.close();
  player.crouching = false;
  if (arsenal.equippedId !== null) {
    arsenal.holster();
    syncEquippedWeapon();
  }
  handsUp = true;
}

const POLICE_DAMAGE = 9;

/** Bala de un agente contra el jugador; con alguien en medio no dispara y devuelve `false`. */
function policeShot(officer: NpcAgent): boolean {
  const dx = player.position.x - officer.x;
  const dz = player.position.z - officer.z;
  const dist = Math.hypot(dx, dz) || 1;
  const inWay = npcs.agents.some((a) => {
    if (a === officer || !a.active || !a.alive || a.down > 0 || a.floor !== officer.floor) return false;
    const t = rayCircleT(officer.x, officer.z, dx / dist, dz / dist, a.x, a.z, 0.4);
    return t !== null && t < dist;
  });
  if (inWay) return false;
  // Tiran al pecho; alguna bala se va a la pierna y, de cerca, alguna a la cabeza.
  const luck = Math.random();
  let mark: BodyPart = luck < 0.2 ? 'legs' : luck > 0.95 && dist < 9 ? 'head' : 'torso';
  const clear = (to: number): boolean => firstWallDistance(vehicle.occupied ? world : footWorld, officer.x, officer.z, dx / dist, dz / dist, dist, officer.floor, shotLine(officer.y + GUN_M, player.position.y + to, dist), true, dist - 0.35) >= dist - 0.35;
  // Si solo asoma la cabeza, a la cabeza; pero es poco blanco y se falla mucho más.
  const peeking = !clear(vehicle.occupied ? 0.85 : CHEST_M - player.low);
  if (peeking && !(headUp() && clear(PART_Y.head))) return false;
  if (peeking) mark = 'head';
  // Falla más de lejos, contra alguien que corre y contra el coche en marcha.
  const spread = (0.035 + suspect.speed * 0.014) * (peeking ? 2.2 : 1);
  const angle = Math.atan2(dx, dz) + (Math.random() + Math.random() - 1) * spread * 1.6;
  const rx = Math.sin(angle);
  const rz = Math.cos(angle);
  const range = 20;
  const high = vehicle.occupied ? 0.85 : PART_Y[mark] - player.low * (mark === 'legs' ? 0.4 : 1);
  const height = shotLine(officer.y + GUN_M, player.position.y + high, dist);
  const wall = firstWallDistance(footWorld, officer.x, officer.z, rx, rz, range, officer.floor, height, true);
  const body = rayCircleT(officer.x, officer.z, rx, rz, player.position.x, player.position.z, vehicle.occupied ? 1 : 0.27);
  const hit = body !== null && body < wall;
  const reach = hit ? body : wall;

  shooting = SHOOTING_S;
  if (!npcView.gunPoint(officer.id, 'muzzle', muzzleAt)) muzzleAt.set(officer.x, officer.y + 1.35, officer.z);
  fx.shot(muzzleAt, rx, rz, 1);
  sound.play('pistol', officer, { gain: 0.8, reach: 24, rate: 0.94 });
  if (npcView.gunPoint(officer.id, 'eject', shotEnd)) fx.casing(shotEnd, rx, rz, false);
  if (!hit) {
    showShot({
      pellets: [{ angle: 0, dx: rx, dz: rz, endX: officer.x + rx * reach, endZ: officer.z + rz * reach, endY: height(reach), hitAgent: null, part: 'torso', hitWall: wall < range, distance: reach }],
      damageByAgent: new Map(), partByAgent: new Map(), hitCount: 0,
    });
    return true;
  }
  shotEnd.set(officer.x + rx * reach, player.position.y + high, officer.z + rz * reach);
  if (vehicle.occupied) {
    // La chapa para dos de cada tres balas.
    shotDir.set(rx * reach, vehicle.y + 0.35 + Math.random() * 0.85 - muzzleAt.y, rz * reach).normalize();
    if (!shootCar(vehicle, POLICE_DAMAGE * 1.6)) fx.impact(shotEnd, hitNormal.set(-rx, 0, -rz), 'metal', PLAIN, null);
    fx.tracer(muzzleAt, shotEnd);
    sound.play('hitMetal', shotEnd, { gain: 0.7 });
    if (Math.random() < 0.34) hurtPlayer(POLICE_DAMAGE, rx, rz);
    return true;
  }
  fx.tracer(muzzleAt, shotEnd);
  fx.blood(shotEnd, rx, rz, 0.4);
  sound.play('hitBody', null, { gain: 0.8 });
  // A la cabeza duele más, pero no mata de un tiro; en la pierna, cojea un rato.
  if (mark === 'legs') limp = 4;
  hurtPlayer(POLICE_DAMAGE * (mark === 'head' ? 1.7 : PART_HARM[mark]), rx, rz);
  return true;
}

// ---------------------------------------------------------- vida del jugador

/** Segundos que le quedan de cojear por un tiro en la pierna. */
let limp = 0;
const MAX_HEALTH = 100;
const REGEN_AFTER_S = 7;
const REGEN_PER_S = 5;
const HOSPITAL_FEE = 60;
let health = MAX_HEALTH;
let sinceHurt = Infinity;
/** Segundos desde que cayó, o −1 si sigue en pie. */
let downFor = -1;
let beat = 0;

/** Cara del jugador según lo que le pasa. */
function playerMood(): Mood | undefined {
  if (npcView.posed) return npcView.posed;
  if (health <= 0) return 'dead';
  if (player.fallen || sinceHurt < 0.7) return 'pain';
  const said = moodOfLine(crowd.playerSay?.text);
  if (said) return said;
  if (swing) return 'angry';
  if (player.isAiming || picking) return 'focus';
  if (tipsy.stage > 1) return 'drunk';
  if (health < 35) return 'worried';
  if (!vehicle.occupied && player.pace > 3.4) return 'effort';
  return crime.wantedLevel >= 2 ? 'worried' : undefined;
}

const creative = new Creative();

function hurtPlayer(damage: number, dx: number, dz: number): void {
  if (downFor >= 0 || (creative.on && creative.tough)) return;
  health = Math.max(0, health - damage);
  sinceHurt = 0;
  player.hurt(dx, dz);
  kickCamera(0.07, -dx, -dz);
  if (health > 0) return;
  downFor = 0;
  reload = null;
  swing = null;
  closeDialog();
  cancelRide();
  if (vehicle.occupied) vehicle.speed *= 0.4;
  else {
    player.die(dx, dz);
    sound.play('fall', null, { gain: 0.7, delay: 0.42 });
    fx.pool(player.position.x + dx * 0.3, player.position.z + dz * 0.3, player.position.y + 0.5, 0.95);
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
    const ward = nearestWard(world.zone.wards ?? [], player.position);
    if (downFor > 3.4 && (!ward || (world.prefetch(ward.x, ward.z, 13, 2) && world.outskirts(ward.x, ward.z, 13)) || downFor > 9)) {
      const fee = Math.min(wallet.balance, HOSPITAL_FEE);
      pay(fee, 'Hospital');
      freshStart();
      if (ward) {
        // Sale por la puerta del hospital que le pillaba más cerca.
        world.updateChunks(ward.x, ward.z);
        appear(onPavement(ward));
      }
      notify(ward ? `${ward.name}: te han atendido. ${fee} €.` : `Te han atendido en el hospital: ${fee} €.`, 4500);
    }
  }
  const fade = downFor < 0 ? 0 : Math.min(1, Math.max(0, (downFor - 1.8) / 1.2));
  const sting = Math.max(0, 1 - sinceHurt / 0.7) * 0.5 + Math.max(0, 0.5 - health / MAX_HEALTH) * 0.9;
  wound.style.opacity = Math.min(1, sting).toFixed(2);
  blackout.style.opacity = Math.max(fade, cabDark, custodyDark, arrivalDark, awayDark, homes.dark, homeLife.dark).toFixed(2);
}

/** Acera despejada más cercana, sin calzada a un paso: a quien acaba de salir del hospital no lo atropella el primero que pase. */
function onPavement(p: { x: number; z: number }): { x: number; z: number } {
  for (let r = 0; r <= 12; r += 0.75) {
    for (let k = 0; k < 16; k += 1) {
      const way = (k * Math.PI) / 8;
      const at = { x: p.x + Math.sin(way) * r, z: p.z + Math.cos(way) * r };
      if (strollWorld.collide(at.x, at.z, 0.4, 0) || world.contains(at.x, at.z)) continue;
      if ([0, 1, 2, 3, 4, 5, 6, 7].every((n) => !isRoad(world.surfaceAt(at.x + Math.sin((n * Math.PI) / 4) * 1.7, at.z + Math.cos((n * Math.PI) / 4) * 1.7)))) return at;
    }
  }
  return p;
}

/** Tras una detención o el hospital: sin búsqueda y la calle como estaba. */
function freshStart(): void {
  story.fail(custody ? 'arrest' : 'down');
  // Pueden detenerlo con una tienda abierta.
  closeDialog();
  stopPicking();
  if (ride) {
    ride.car.boarding = false;
    ride = null;
  }
  crime.clear();
  hunt.clear();
  overheard = null;
  handsUp = false;
  openCarry.reset();
  health = MAX_HEALTH;
  sinceHurt = Infinity;
  downFor = -1;
  if (vehicle.occupied) {
    vehicle.occupied = false;
    vehicle.speed = 0;
  }
  for (const own of ownCars) if (own.car.wrecked || own.car.fuse >= 0) newCar(own);
  force.standDown();
  npcs.replaceFallen();
  crowd.settle();
  resetPlayer();
}

/** Camino de comisaría: se funde a negro, se monta el barrio y sale a la calle unas horas después. */
let custody: { t: number; stage: 'out' | 'in'; to: Station; car: Vehicle | null } | null = null;
let custodyDark = 0;
/** Fundido al aparecer en otro barrio: se abre cuando la calle ya tiene muros y gente. */
let arrivalDark = 0;
let arrivalFor = -1;
const CUSTODY_H = 4;

function arrestPlayer(): void {
  if (custody) return;
  handsUp = false;
  phone.close();
  closeDialog();
  sound.play('cuffs', null, { gain: 0.6 });
  const to = world.zone.urban ? nearestStation(player.position) : { ...SPAWN, name: 'Comisaría', to: 'la comisaría' };
  notify(`Detenido. Te llevan a ${to.to}.`, 2600);
  // Si lo cogen en un coche, lo registran.
  custody = { t: 0, stage: 'out', to, car: vehicle.occupied ? vehicle : nook?.car ?? null };
}

/** Cobra lo pendiente y lo resume. */
function settleCharges(): { euros: number; lines: string } {
  const fines = finesOf(crime.charges);
  const euros = Math.min(wallet.balance, fines.reduce((sum, f) => sum + f.euros, 0));
  if (euros > 0) pay(euros, 'Multa');
  return { euros, lines: fines.map((f) => `${f.name}${f.times > 1 ? ` ×${f.times}` : ''}: ${f.euros.toLocaleString('es-ES')} €`).join('. ') };
}

/** Viaje comprado en el móvil: se funde a negro y se vuelve al mismo sitio, días después. */
let away: { t: number; back: string; name: string } | null = null;
let awayDark = 0;
function goAway(trip: Trip, nights: number, euros: number): string | null {
  if (crime.wantedLevel > 0) return 'Con la policía detrás no te dejan subir.';
  if (story.label) return 'Tienes un encargo a medias.';
  if (vehicle.occupied || ride || carrier() || cab || creative.flying || player.floor > 0 || world.contains(player.position.x, player.position.z)) return 'Sal a la calle, a pie, y te recogen.';
  if (away || custody || downFor >= 0 || player.fallen) return 'Ahora mismo no.';
  if (!pay(euros, `Viaje a ${trip.name}`)) return 'No te llega. Prueba de pie.';
  phone.close();
  away = { t: 0, back: trip.back, name: `${trip.name}, ${nights === 1 ? 'una noche' : `${nights} noches`}` };
  return null;
}
function updateAway(dt: number): void {
  if (!away) return;
  const before = away.t;
  away.t += dt;
  awayDark = away.t < 2.4 ? Math.min(1, away.t / 0.8) : Math.max(0, 1 - (away.t - 2.4) / 0.9);
  if (before < 1 && away.t >= 1) {
    health = MAX_HEALTH;
    hunt.clear();
    cycle.hour = 11;
    cycle.update(0);
    shade.refresh();
    notify(`${away.name}. ${away.back}`, 6500);
  }
  if (awayDark === 0 && away.t > 2.4) away = null;
}

function updateCustody(dt: number): void {
  if (!custody) return;
  custody.t += dt;
  if (custody.stage === 'in') {
    custodyDark = Math.max(0, 1 - (custody.t - 0.25) / 0.8);
    if (custodyDark === 0) custody = null;
    return;
  }
  custodyDark = Math.min(1, Math.max(0, custody.t - 0.7) / 0.8);
  if (custodyDark < 1) return;
  const { to } = custody;
  if (!(world.prefetch(to.x, to.z, 13, 2) && world.outskirts(to.x, to.z, 13)) && custody.t < 7) return;
  const found = custody.car ? cargo.search(custody.car, (slot) => licensed(slot, registry)) : { guns: [], stash: [], goods: [] };
  const seized = [...inventory.items().filter((s) => s.item.category === 'goods' && inventory.remove(s.item.id, s.qty)), ...found.stash].reduce((n, s) => n + s.qty, 0);
  const confiscated = [...confiscateIllegalWeapons(inventory, registry), ...found.guns.flatMap((s) => weaponById(s.item.id) ?? [])];
  // Lo confiscado se repone en su escondite.
  for (const [id, weapon] of pickedPickups) if (confiscated.some((w) => w.id === weapon)) pickedPickups.delete(id);
  syncPickups();
  arsenal.prune(inventory);
  syncEquippedWeapon();
  // Con mercancía encima, empiezan a preguntar de dónde sale.
  if (seized > 0) for (const b of premises.empire.businesses) premises.empire.law.sign(b, 'arrest');
  const { euros, lines } = settleCharges();
  freshStart();
  world.updateChunks(to.x, to.z);
  appear(to);
  cycle.hour = (cycle.hour + CUSTODY_H) % 24;
  cycle.update(0);
  shade.refresh();
  const taken = [...confiscated.map((w) => w.name.replace(' (sin registrar)', '').toLowerCase()), ...(swag.empty().length + found.goods.length > 0 ? ['lo robado'] : []), ...(seized > 0 ? [`${seized} de mercancía`] : [])].join(' y ');
  notify(`${to.name}. Sales ${CUSTODY_H} horas después. Multa: ${euros.toLocaleString('es-ES')} €.${taken ? ` Te han quitado ${taken}.` : ''}`, 5500);
  if (lines) apps.receive('Comisaría', `${lines}. Total cobrado: ${euros.toLocaleString('es-ES')} €.`);
  Object.assign(custody, { stage: 'in', t: 0 });
}

/** Infracción leve: se paga y cada uno a lo suyo. */
function ticketPlayer(): void {
  const { euros, lines } = settleCharges();
  crime.clear();
  hunt.clear();
  force.standDown();
  sound.play('ping', null, { gain: 0.4 });
  notify(`Multa de ${euros.toLocaleString('es-ES')} €. Puedes irte.`, 3600);
  if (lines) apps.receive('Ronda Local', `Denuncia: ${lines}.`);
}

let policeEye = 0;
let slackOff = 0;
let weaving = 0;
let nameTime = 0;
/** Tramo por el que va y a qué altura, para saber si se ha saltado una línea de detención. */
let lastRoad: { link: number; along: number } | null = null;

/** Conducir mal solo cuenta si lo ve un agente. */
function watchDriving(dt: number): void {
  slackOff = Math.max(0, slackOff - dt);
  policeEye -= dt;
  if (policeEye > 0) return;
  policeEye = 0.2;
  const on = vehicle.occupied && !(official(vehicle.kind) && vehicle.beacons) && Math.abs(vehicle.speed) > 2 && slackOff <= 0;
  if (!on || policeWatching(vehicle.x, vehicle.z, 0, 22) === 0) {
    lastRoad = null;
    return;
  }
  const report = (text: string, kind: CrimeKind = 'reckless'): void => {
    slackOff = 25;
    deed = guise();
    crime.report(kind, 1, vehicle.x, vehicle.z, performance.now() / 1000);
    raise(vehicle);
    notify(text, 3600);
  };
  // Haciendo eses un rato delante de una patrulla, cuanto más bebido antes lo ven.
  weaving = tipsy.stage > 1 ? weaving + 0.2 * (0.5 + tipsy.level) : 0;
  if (weaving > 1.2) {
    weaving = 0;
    report('La patrulla te ha visto hacer eses: has bebido. Para el coche.', 'drunk_driving');
    return;
  }
  const kmh = Math.abs(vehicle.speed) * 3.6;
  if (kmh > 90) {
    report(`Un agente te ha visto a ${Math.round(kmh)} km/h. Para si no quieres líos.`);
    return;
  }
  const road = nearestOnRoad(world.zone.roads, vehicle);
  const before = lastRoad;
  lastRoad = road.off < 3 ? { link: road.link, along: road.along } : null;
  if (!before || before.link !== road.link || road.along <= before.along) return;
  if (signals.on(road.link).some((stop) => stop.along > before.along && stop.along <= road.along && signals.light(stop) === 'red')) report('Un agente te ha visto saltarte el semáforo.');
}

/** Tras escapar de algo grave, un agente puede reconocerlo por la calle. */
function checkWarrant(dt: number): void {
  if (crime.wantedLevel > 0) return;
  if (hunt.warrant <= 0) {
    if (crime.charges.length > 0) crime.charges = [];
    nameTime = 0;
    return;
  }
  nameTime = hunt.recognised(guise()) && downFor < 0 && policeWatching(player.position.x, player.position.z, player.floor) > 0 ? nameTime + dt : Math.max(0, nameTime - dt);
  if (nameTime < 2.5) return;
  nameTime = 0;
  crime.heat = 40;
  raise(player.position);
  notify('Un agente te ha reconocido.', 3200);
}

// ----------------------------------------------------------------- atropellos

function runOver(hits: readonly Struck<NpcAgent>[]): void {
  for (const { who, impact, vx, vz } of hits) {
    if (impact <= NUDGE) {
      // A paso de persona solo lo aparta.
      const len = Math.hypot(vx, vz) || 1;
      npcs.jostle(who, vx / len, vz / len, impact);
      continue;
    }
    const len = Math.hypot(vx, vz) || 1;
    npcs.runOver(who, (impact - 1) * 14, vx, vz);
    sound.play('carHit', who, { gain: Math.min(1, 0.3 + impact * 0.08) });
    if (who.alive) sound.play('fall', who, { gain: 0.5, delay: 0.5 });
    shotEnd.set(who.x, who.y + 0.9, who.z);
    fx.blood(shotEnd, vx / len, vz / len, Math.min(1, impact / 9));
    kickCamera(Math.min(0.3, impact * 0.03), vx / len, vz / len);
    commit(who.role === 'police' ? (who.alive ? 'police_assault' : 'police_homicide') : 'run_over', who.x, who.z, 14);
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
        if (sinceHurt > 0.8 && !player.fallen) {
          cancelRide();
          hurtPlayer((impact - 1) * 11, dx, dz);
          if (downFor < 0) {
            // Sale despedido hacia el lado por el que lo pilla.
            const side = (player.position.x - car.x) * dz - (player.position.z - car.z) * dx < 0 ? -1 : 1;
            const kx = dx * 0.5 + dz * side * 0.87;
            const kz = dz * 0.5 - dx * side * 0.87;
            player.knock(kx, kz, Math.min(8, 3.5 + impact * 0.6));
            sound.play('fall', null, { gain: 0.6, delay: 0.42 });
          }
        }
      }
      if (player.fallen) continue;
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
      npcs.jostle(a, dx, dz, impact);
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
      if (a.hit) fx.pool(a.x + a.hit.dx * 0.3, a.z + a.hit.dz * 0.3, a.y + 0.5, 0.95);
    }
  }
}

/** Policías que ven al jugador: misma planta y sin muro entre medias. */
function policeWatching(px: number, pz: number, floor: number, reach = 10): number {
  let count = 0;
  for (const agent of [...npcs.agents, ...patrols.aboard]) {
    if (!agent.active || !agent.alive || agent.role !== 'police' || agent.floor !== floor) continue;
    const dx = px - agent.x;
    const dz = pz - agent.z;
    const dist = Math.hypot(dx, dz);
    if (dist > reach) continue;
    if (dist < 0.2) {
      count += 1;
      continue;
    }
    if (clearLine(world, agent.x, agent.z, dx / dist, dz / dist, dist, floor, shotLine(agent.y + GUN_M, player.position.y + CHEST_M - player.low, dist), 0.3)) count += 1;
  }
  return count;
}

const openCarry = new OpenCarry(() => illegalShown(arsenal.owned(inventory)), () => policeWatching(player.position.x, player.position.z, player.floor));

/** Un arma sin licencia a la vista es delito. Las que están a su nombre se llevan colgadas sin más. */
function updateOpenCarry(dt: number, onFoot: boolean): void {
  const seen = openCarry.update(dt, onFoot && !dialogOpen() && !(creative.on && creative.calm));
  if (seen === 0) return;
  const { x, z } = player.position;
  crime.report('illegal_weapon', seen, x, z, performance.now() / 1000);
  deed = guise();
  raise(player.position);
  notify('Un agente te ha visto con un arma sin registrar.', 3600);
}

// ------------------------------------------------------------------- diálogos

const bindings = new Bindings(store);
const thumbs = new Thumbs();
const shopUi = new ShopUi(() => {
  releaseInput();
  homes.closed();
});
const wheel = new WeaponWheel();
/** Se guarda entre partidas, como las teclas. */
const settings = { hints: store.getItem('cta-ayudas') !== '0', sharp: store.getItem('cta-nitidez') !== '0', glow: store.getItem('cta-brillos') !== '0', sway: store.getItem('cta-balanceo') !== '0' };
const fullScreen = new FullScreen();
const menu = new PauseMenu(bindings, {
  close: releaseInput,
  toggles: [
    { label: 'Sonido', note: 'Pasos, motores, disparos.', value: () => !sound.muted, flip: () => void sound.toggle() },
    { label: 'Ayudas en pantalla', note: 'Qué puedes hacer en cada momento y con qué tecla.', value: () => settings.hints, flip() {
      settings.hints = !settings.hints;
      store.setItem('cta-ayudas', settings.hints ? '1' : '0');
    } },
    { label: 'Pantalla completa', note: 'En Chrome y Edge, además, Ctrl + W no cierra el juego mientras andas agachado.', value: () => fullScreen.on, flip: () => fullScreen.flip() },
    { label: 'Máxima nitidez', note: 'Dibuja más píxeles de los que tiene la pantalla. Quítala si el juego no va fluido.', value: () => settings.sharp, flip() {
      settings.sharp = !settings.sharp;
      store.setItem('cta-nitidez', settings.sharp ? '1' : '0');
      pace.reset();
      applySharpness();
    } },
    { label: 'Balanceo al beber', note: 'La cámara se mece si has bebido. Quítalo si te marea: lo demás sigue igual.', value: () => settings.sway, flip() {
      settings.sway = !settings.sway;
      store.setItem('cta-balanceo', settings.sway ? '1' : '0');
    } },
    { label: 'Efectos de luz', note: 'Resplandor de las luces y sombra en los rincones.', value: () => settings.glow, flip() {
      settings.glow = !settings.glow;
      store.setItem('cta-brillos', settings.glow ? '1' : '0');
      pace.reset();
      applySharpness();
    } },
    { label: 'Contador de rendimiento', note: 'Fotogramas, llamadas de dibujo y triángulos.', value: () => !debugPanel.hidden, flip: () => { debugPanel.hidden = !debugPanel.hidden; } },
  ],
  credits: 'Calles y jardines: © colaboradores de OpenStreetMap (ODbL). Edificios: elaborado a partir de datos de la Dirección General del Catastro (diciembre de 2026). Relieve y alturas: obra derivada de MDT05 y MDSn, CC BY 4.0 scne.es, Instituto Geográfico Nacional. Fachadas, comercios y personajes son inventados.',
  buttons: [
    { label: 'Volver al inicio', note: 'Si te has quedado enganchado.', run() { if (!vehicle.occupied) resetPlayer(); menu.close(); } },
    { label: inTestZone ? 'Ir a Cáceres' : 'Ir a la zona de pruebas', note: inTestZone ? 'La Plaza Mayor, San Juan y Cánovas.' : 'Tiene taller y concesionario. Se empieza de cero.', run() { location.search = inTestZone ? '' : '?zona=pruebas'; } },
    ...(inTestZone ? [] : [{ label: 'Salir a la pantalla de inicio', note: 'Para cambiar de cuenta o empezar otra partida.', run() { location.reload(); } }]),
    { label: 'Cambiar de cámara', note: 'Desde arriba, en tercera persona o desde los ojos. También con su tecla.', run() { menu.close(); switchView(); } },
    { label: 'Adelantar tres horas', note: 'Para ver la zona a otra hora del día.', run: skipHours },
  ],
  creative: {
    on: () => creative.on,
    keeps: () => saving.account,
    enter(word) {
      // Se guarda justo antes: al salir del modo creativo se vuelve aquí.
      saving.flush();
      if (!creative.enter(word)) return false;
      saving.stop();
      creativeNote.show(true);
      armUp();
      notify(saving.account ? 'Modo creativo activado. Tu partida queda guardada como estaba: nada de lo que hagas ahora cuenta.' : 'Modo creativo activado.', saving.account ? 5200 : 2600);
      return true;
    },
    leave() {
      land();
      creative.leave();
      creativeNote.show(false);
      if (saving.account) {
        comeBack();
        return;
      }
      notify('Modo creativo desactivado.', 2600);
    },
    toggles: [
      { label: 'Invencible', note: 'Ni los golpes, ni los tiros, ni los coches te hacen daño.', value: () => creative.tough, flip: () => { creative.tough = !creative.tough; } },
      { label: 'Sin policía', note: 'Hagas lo que hagas, no te buscan.', value: () => creative.calm, flip: () => { creative.calm = !creative.calm; } },
    ],
    buttons: [
      { label: 'Traer mi coche', note: 'Aparece a tu lado.', run() { if (bringCar()) menu.close(); } },
      { label: 'Un millón de euros', note: 'Para comprar lo que quieras.', run() { wallet.earn(1_000_000); refreshHudNow(); } },
      ...([['Que llueva', 'rain'], ['Que se nuble', 'cloudy'], ['Que haga bueno', 'clear']] as const).map(([label, sky]) => ({ label, note: 'Se queda así hasta que cambie el cielo por su cuenta.', run() {
        weather.hold(sky, true);
        weather.hold(null);
        shade.refresh();
      } })),
      ...([['Mediodía', 13], ['Atardecer', 20], ['Noche', 23.5]] as const).map(([label, hour]) => ({ label, note: `Pone el reloj a las ${hour === 23.5 ? '23:30' : `${hour}:00`}.`, run() {
        cycle.hour = hour;
        cycle.update(0);
        shade.refresh();
        menu.close();
      } })),
    ],
  },
});
const shopMarks = new PremisesMarks({ get empire() { return premises.empire; }, door: (site) => premises.door(site) });
const saleMarks = new SaleMarks({ get sites() { return keyring.estate.sites; }, get listings() { return world.zone.chart ? LISTINGS : []; }, owns: (id) => keyring.estate.owns(id), has: (id) => homes.flats.has(id), door: (id) => keyring.door(id) });
/** El material se trae de fuera: sale de la parada que queda más o menos a esta distancia. */
const DEPOT_M = 550;
const haulage = new Haulage({
  get empire() { return premises.empire; }, door: (site) => premises.door(site), road: (from, to) => wayfinder.road(from, to), beat: (e) => meetings.beat(e),
  depot: (to) => (world.zone.buses?.stops ?? []).reduce<Vec2 | null>((best, s) => (!best || Math.abs(Math.hypot(s.x - to.x, s.z - to.z) - DEPOT_M) < Math.abs(Math.hypot(best.x - to.x, best.z - to.z) - DEPOT_M) ? s : best), null),
});
/** Lo que se ve en los dos mapas en este momento. */
let spotted = false;
function mapNow(): MapNow {
  const { x, z } = player.position;
  const up = is3d() ? view.forward : iso.basis.forward;
  const driving = vehicle.occupied ? vehicle : carrier();
  return {
    me: { x, z }, up: { x: up.x, z: up.z },
    facing: driving ? { x: Math.sin(driving.heading), z: Math.cos(driving.heading) } : { x: player.facingX, z: player.facingZ },
    speed: driving ? Math.abs(driving.speed) : 0,
    estate: keyring.marks(), homes: homes.marks, premises: shopMarks, sale: saleMarks.sale, hauls: haulage.marks,
    cars: ownCars.filter(({ car, lockup }) => !lockup && !car.occupied && !car.wrecked).map(({ car }) => ({ x: car.x, z: car.z })),
    jobs: story.spots,
    police: crime.wantedLevel > 0 ? [...npcs.agents.filter((a) => a.active && a.alive && a.role === 'police').map((a) => ({ x: a.x, z: a.z, heading: force.headingOf(a) })), ...patrols.units.filter(({ t }) => t.driver?.alive).map(({ t }) => t.car)] : [],
    hunt: crime.wantedLevel > 0 && !spotted ? hunt.zone : null,
    target: guide.target, route: guide.ahead, metres: guide.metres,
  };
}
const mapScreen = new MapScreen(cityMap, {
  plans(target) {
    const now = mapNow();
    const drives = wayfinder.drives(now.me, target, vehicle.occupied ? now.facing : undefined);
    if (vehicle.occupied) return drives;
    // Lo cercano se hace a pie; para lo demás, primero la carretera.
    const walk = wayfinder.walk(now.me, target);
    return walk.metres < 350 ? [walk, ...drives] : [...drives, walk];
  },
  follow: (plan, target) => guide.follow(plan, target, vehicle.occupied),
  clear: () => guide.clear(),
  now: mapNow,
  corner: () => minimap.pose,
  keyName: () => bindings.name('map'),
  zones: () => (inTestZone ? null : zoneInks(premises.empire.war.turf)),
  closed: releaseInput,
  jump: () => (creative.on ? (target, name) => {
    journey = { x: target.x, z: target.z, name, left: 4 };
    notify(`Camino de ${name}…`, 1400);
  } : null),
});
ui.append(wheel.root, shopUi.root, mapScreen.root, menu.root);
/** Afloja la resolución si la gráfica no llega. */
const pace = new Pace();
/** Desde cuándo se le hace caso: recién cargado aún se compilan materiales y llegan modelos, y eso no es que la gráfica no pueda. */
const pacing = { from: Infinity, programs: 0 };
function keepPace(took: number, busy: number, now: number): void {
  if (now < pacing.from || journey !== null || arrivalFor >= 0 || arrivalDark > 0) return pace.skip();
  const programs = renderer.info.programs?.length ?? 0;
  // Ni el fotograma que estrena un material ni los de montar calles dicen nada de la gráfica.
  const fresh = programs !== pacing.programs;
  pacing.programs = programs;
  if (!fresh && world.settled && pace.note(took, busy)) applySharpness();
}
function applySharpness(): void {
  const native = settings.sharp ? Math.min(window.devicePixelRatio, 2) : 1;
  if (renderer.getPixelRatio() !== native) renderer.setPixelRatio(native);
  const full = drawScale(window.innerWidth, window.innerHeight, window.devicePixelRatio, settings.sharp) / native;
  pace.sharp = Math.min(1, 1 / full);
  finish.resize(full * pace.scale);
  finish.effects = settings.glow;
}
applySharpness();
/**
 * Compila en segundo plano, de uno en uno, lo que aparece de golpe a media partida: la otra cámara, el primer
 * tiro, una moto, la discoteca. Hacerlo al salir a escena paraba la imagen hasta medio segundo cada vez.
 */
async function warmUp(): Promise<void> {
  const spare: THREE.Object3D[] = [];
  // Primero la ciudad a media distancia, que entra entera al cambiar de cámara.
  const plain = (options: THREE.MeshStandardMaterialParameters): THREE.Material => new THREE.MeshStandardMaterial(options);
  const drawn = new THREE.Texture();
  drawn.colorSpace = THREE.SRGBColorSpace;
  const crown = mats.foliage('broad');
  crown.vertexColors = true;
  for (const material of [plain({ map: drawn, emissiveMap: drawn, alphaTest: 0.4 }), mats.foliage('flower'), crown, mats.glass, mats.spill, plain({}), plain({ map: drawn, emissiveMap: drawn }), plain({ map: drawn, alphaTest: 0.45 }), plain({ map: drawn }), POOL_BLUE, POND, SPRAY, new THREE.MeshBasicMaterial()]) spare.push(standIn(material, { batched: true }));
  spare.push(standIn(plain({ map: drawn, alphaTest: 0.45 })), standIn(crossingFace()), standIn(POOL_BLUE), standIn(POOL_CLEAR), standIn(GLASSWARE), standIn(BROOK), standIn(mats.curtain), standIn(mats.pane), standIn(washing.frosted), standIn(telly.face.material), standIn(lifts.cars[0].display.material), standIn(washing.water, { many: true }), standIn(mats.roofTiles()));
  // Muros de ladrillo visto y de piedra de los edificios grandes, que no se funden con los demás.
  spare.push(standIn(mats.plasterTinted(0x9a6450)), standIn(mats.surface('ashlar')));
  for (const { id } of WEAPON_CATALOG) spare.push(createWeaponModel(id));
  spare.push(createDroppedModel('knife'));
  // La mano que sostiene el arma larga cambia de forma.
  const grip = gripHand('smg', weaponHold('smg').shape!, 'Left');
  spare.push(standIn(plain({}), {}, grip));
  // Copas que se aclaran al pasar por debajo y matas de hierba.
  const leaf = new THREE.PlaneGeometry();
  leaf.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
  const tuft = new THREE.InstancedMesh(leaf, mats.foliage('grass'), 1);
  tuft.setColorAt(0, new THREE.Color());
  spare.push(new THREE.Mesh(leaf, mats.faded(crown)), tuft);
  const armed = npcView.armedSample();
  if (armed) spare.push(armed);
  // Sin ropa para la ducha: la piel lisa no lleva dibujo y es otro sombreador.
  const bare = player.sample(undressing(closet.outfit).at(-1)!.look);
  if (bare) spare.push(bare);
  const club = clubShow.sample();
  if (club) spare.push(club);
  // De cuatro en cuatro: la gráfica las compila a la vez, y una a una se tardaba tres veces más.
  const queue: (readonly [THREE.Object3D, boolean])[] = [...spare.map((piece) => [piece, false] as const), ...shadowStandIns(grip).map((piece) => [piece, true] as const)];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) await rehearse(...next);
  }));
}
/**
 * Un coche como el que se va a coger: con lunas que se rompen y las puertas entornadas, que se dibujan aparte y tienen
 * sus sombreadores, uno de lejos y otros de cerca. Es lo primero que se toca al empezar: se compila durante la carga.
 */
function rehearsalCar(): THREE.Object3D | null {
  const model = carModels.get('compact-car');
  if (!model) return null;
  const car = new Vehicle(undefined, 'compact-car');
  car.attachModel(model, 0xffffff);
  new CarWear(car.body, car.root);
  const doors = car.body.userData.doors as CarDoors | undefined;
  for (const near of [false, true]) {
    car.detail(near);
    doors?.swing(near, 1);
    doors?.update(1 / 60);
  }
  // El maletero abierto, con su forro, un arma y una caja de balas.
  car.loadTrunk(['shotgun'], 1);
  doors?.swingBack(1);
  doors?.update(1 / 60);
  return car.root;
}
async function rehearse(piece: THREE.Object3D, shadow = false): Promise<void> {
  // Compila la gráfica por su cuenta: esperar más solo deja materiales sin ensayar cuando ya hacen falta.
  await idle(100);
  await (shadow ? compileShadow(renderer, piece, iso.camera, scene) : renderer.compileAsync(piece, iso.camera, scene));
}
/** Las motos se pintan de otra manera que los coches. */
async function warmBike(kind: CarKind): Promise<void> {
  const model = carModels.get(kind);
  if (!model) return;
  const bike = new Vehicle(undefined, kind);
  bike.attachModel(model, 0xffffff);
  // Su parabrisas se agrieta con el primer golpe, y no es como los de los coches: estrenarlo paraba el juego 350 ms.
  new CarWear(bike.body, bike.root);
  bike.detail(true);
  await rehearse(bike.root);
}
/** Un rato en que el navegador no tiene nada que hacer. Con la gráfica apurada no hay ninguno: a los `most` ms se sigue igual. */
const idle = (most = 1000): Promise<void> => new Promise((resolve) => {
  if ('requestIdleCallback' in window) window.requestIdleCallback(() => resolve(), { timeout: most });
  else setTimeout(resolve, 60);
});
/** Lo que no hace falta para empezar: los demás coches y las miniaturas de las tiendas. De uno en uno, sin parar el juego. */
async function catchUp(): Promise<void> {
  // Las motos primero: las hay en la calle desde el principio y ninguna se ha compilado con los coches.
  const early = (['scooter', 'trail'] as const).map(async (kind) => {
    const file = fileOf(kind);
    if (!firstCars.has(file)) {
      firstCars.add(file);
      await loadCar(file);
    }
    await warmBike(kind);
  });
  const warm = Promise.all([...early, warmUp()]);
  // Primero los de servicio: la policía puede acudir en cualquier momento.
  const onStreet = [...traffic.cars].sort((a, b) => b.unit - a.unit).map(({ car }) => car.kind).filter((kind) => kind !== 'bus');
  // Y los expuestos, que se ven desde la acera.
  for (const file of new Set([...onStreet, ...displays.map((car) => car.kind), ...CAR_KINDS].map(fileOf))) {
    if (firstCars.has(file)) continue;
    await loadCar(file);
    await idle();
  }
  await warm;
  // Los coches en venta se retratan con su pintura.
  const cars = [...CARS_ON_SALE].sort((a, b) => Number(b.fresh ?? false) - Number(a.fresh ?? false)).flatMap((sale): [string, THREE.Object3D][] => {
    const model = carModels.get(sale.kind)?.clone(true);
    model?.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const material = (node.material as THREE.MeshStandardMaterial).clone();
      if (material.name === 'Paint') {
        const { rough, metal } = FINISHES[sale.tuning.finish];
        material.color.set(sale.tuning.paint);
        if (rough >= 0) Object.assign(material, { roughness: rough, metalness: metal * 0.6 });
      }
      if (material.name === 'Rim' && sale.tuning.rim !== null) material.color.set(sale.tuning.rim);
      node.material = material;
    });
    return model ? [[sale.id, model]] : [];
  });
  for await (const _ of thumbs.shoot(WEAPON_CATALOG.map((w) => w.id), new Map(cars))) await idle();
}

/** Humo de los neumáticos que patinan y petardeo al levantar el pie. */
const puffAt = new THREE.Vector3();
const rubber = { due: 0, gas: 0, pops: 0, next: 0 };
function burnRubber(dt: number): void {
  rubber.due += dt;
  if (rubber.due >= 1 / 40) {
    rubber.due = 0;
    for (const car of fleet) {
      if (car.slip < 0.3 || car.wrecked || car.wading > 0 || Math.hypot(car.x - player.position.x, car.z - player.position.z) > 70) continue;
      const force = Math.min(1, (car.slip - 0.2) / 0.8) * (1 - 0.6 * road.wet);
      const paved = isRoad(world.surfaceAt(car.x, car.z)) || !/^(soil|field|sand|grass)$/.test(world.surfaceAt(car.x, car.z));
      const pace = car.speed * 0.35;
      for (const { x, z } of car.treads()) {
        if (Math.random() > 0.16 + force * 0.32) continue;
        puffAt.set(x + (Math.random() - 0.5) * 0.2, car.y + 0.12, z + (Math.random() - 0.5) * 0.2);
        fx.rubber(puffAt, paved ? car.tuning?.smoke ?? null : 0xa08a66, force, Math.sin(car.heading) * (pace - force * 1.4), Math.cos(car.heading) * (pace - force * 1.4));
      }
    }
  }
  const driven = vehicle.occupied && vehicle.tuning?.pops && !vehicle.model.bike && !vehicle.wrecked;
  if (!driven) {
    Object.assign(rubber, { gas: 0, pops: 0 });
    return;
  }
  // Hace falta haber ido un rato a fondo: a gas suelto y despacio no hay nada que quemar.
  if (vehicle.throttle > 0.7) {
    rubber.gas = Math.min(1.5, rubber.gas + dt);
    rubber.pops = 0;
  } else {
    if (rubber.gas > 0.6 && Math.abs(vehicle.speed) > 7) Object.assign(rubber, { pops: 3 + Math.floor(Math.random() * 4), next: 0.05 });
    rubber.gas = 0;
  }
  if (rubber.pops === 0) return;
  rubber.next -= dt;
  if (rubber.next > 0) return;
  rubber.pops -= 1;
  rubber.next = 0.06 + Math.random() * 0.16;
  const [sin, cos] = [Math.sin(vehicle.heading), Math.cos(vehicle.heading)];
  for (const at of vehicle.exhausts()) fx.backfire(at, -sin, -cos, sin * vehicle.speed, cos * vehicle.speed);
  sound.play('shotgun', vehicle, { gain: 0.16 + Math.random() * 0.08, rate: 1.7 + Math.random() * 0.5, reach: 18 });
}

let attackDelay = 0;

/** Portero de los locales: a quién se deja pasar, y se lo dice si lo intenta. */
function updateDoorman(): void {
  const { x, z } = player.position;
  const why = doorman.refused();
  if (why && performance.now() > turnedAway) {
    turnedAway = performance.now() + 5000;
    notify(why === 'wanted' ? 'Con la policía detrás no te dejan entrar.' : 'Al taller se entra con un vehículo.', 3000);
  }
  doorman.watch(vehicle.occupied || ride || creative.flying ? null : { x, z, floor: player.floor, wanted: crime.wantedLevel, armed: arsenal.equippedId !== null });
}
let turnedAway = 0;

/** Suelta teclas y botones al abrir o cerrar una ventana. */
function releaseInput(): void {
  keys.clear();
  mouse.left = false;
  mouse.right = false;
  mouse.middle = false;
}

function dialogOpen(): boolean {
  return shopUi.open || menu.open || wheel.open || mapScreen.pausing || decorating.open;
}

function closeDialog(): void {
  decorating.cancel();
  shopUi.close();
  menu.close();
  mapScreen.close();
  wheel.close();
}

function refreshHudNow(): void {
  updateHud(world.contains(player.position.x, player.position.z));
}

const share = (label: string, value: number, most: number, text: string): Stat => ({ label, value: value / most, text });
function weaponStats(w: WeaponDef): Stat[] {
  const stats = [
    share('Daño', w.damage * w.pellets, 110, w.pellets > 1 ? `${w.damage} × ${w.pellets}` : `${w.damage}`),
    share('Alcance', w.range, 18, `${w.range} m`),
    share('Cadencia', 1000 / w.cooldownMs, 9, `${(1000 / w.cooldownMs).toFixed(1).replace('.', ',')}/s`),
  ];
  if (w.magazine) stats.push(share('Cargador', w.magazine, 25, `${w.magazine}`), share('Precisión', 0.15 - w.spreadRad, 0.15, `±${THREE.MathUtils.radToDeg(w.spreadRad).toFixed(1).replace('.', ',')}°`));
  return stats;
}

function weaponOffers(shop: Building): Offer[] {
  return SHOP_WEAPONS.map((weapon) => {
    const price = market.buyPrice(weapon);
    const owned = inventory.count(weapon.id) > 0;
    const ammo = ammoById(weapon.ammoId);
    return {
      id: weapon.id, name: weapon.name, image: thumbs.get(weapon.id), price, verb: 'Comprar con licencia', stats: weaponStats(weapon),
      text: `${weapon.description}${ammo ? ` Usa ${ammo.name.toLowerCase()}.` : ''}`,
      ...(owned ? { owned: 'La tienes', blocked: 'Ya la tienes' } : wallet.canAfford(price) ? {} : { blocked: 'No te llega' }),
      run() {
        const buy = (): string => {
          const result = buyShopWeapon(wallet, inventory, market, registry, weapon, performance.now() / 1000);
          if (!result.ok) return 'No se ha podido hacer la compra.';
          keepNew(weapon);
          return `${weapon.name} es tuya, con la licencia ${result.serial}.`;
        };
        if (rivals(inventory, arsenal, weapon).length === 0) return buy();
        // Se paga después de elegir cuál se deja.
        makeRoom(weapon, buy, () => openShop(shop, weapon.id));
        return '';
      },
    };
  });
}

function ammoOffers(): Offer[] {
  return AMMO_CATALOG.map((ammo) => {
    const price = ammoPackPrice(ammo, market);
    return {
      id: ammo.id, name: `${ammo.name} × ${ammo.packSize}`, image: thumbs.get(ammo.id), price, verb: 'Comprar caja', owned: `Llevas ${inventory.count(ammo.id)} de ${POCKETS[ammo.id]}`,
      text: `Para ${WEAPON_CATALOG.filter((w) => w.shop && w.ammoId === ammo.id).map((w) => w.name.toLowerCase()).join(' y ')}.`,
      ...(!wallet.canAfford(price) ? { blocked: 'No te llega' } : inventory.canAdd(ammo, ammo.packSize) ? {} : { blocked: 'No te cabe otra caja' }),
      run: () => (buyAmmoPack(wallet, inventory, market, ammo) ? `${ammo.packSize} más a la bolsa.` : 'No te llega.'),
    };
  });
}

function saleOffers(): Offer[] {
  return arsenal.owned(inventory).map(({ weapon, legal, serial }) => ({
    id: `sell-${weapon.id}`, name: weapon.name, image: thumbs.get(weapon.id), price: market.sellPrice(weapon), verb: 'Vender', stats: weaponStats(weapon),
    owned: legal ? serial : 'Sin licencia', text: legal ? `Registrada a tu nombre con el número ${serial}.` : 'Aquí no se tocan armas sin registrar.',
    ...(legal ? {} : { blocked: 'No la aceptan' }),
    run() {
      const left = arsenal.unload(inventory, weapon);
      const result = sellRegisteredWeapon(wallet, inventory, market, registry, weapon.id);
      if (!result.ok) return 'Solo recompran armas con licencia.';
      arsenal.prune(inventory);
      syncEquippedWeapon();
      return `Vendida por ${result.price} €.${left > 0 ? ` No te cabían ${left} balas y se han ido con ella.` : ''}`;
    },
  }));
}

const tipsy = new Tipsy();
const glass = new Glass({
  tipsy,
  busy: () => vehicle.occupied || ride !== null || carrier() !== null || player.fallen || player.tied || player.haul || downFor >= 0 || custody !== null || away !== null || homeLife.busy || arsenal.equippedId !== null || creative.flying,
  moving: () => player.pace > 0.3,
  pour: (seconds) => player.give(seconds),
  sound: (what) => sound.play(what === 'down' ? 'empty' : what, null, { gain: what === 'down' ? 0.2 : 0.5 }),
  note: (text) => notify(text, 3200),
});
/** Una copa: en un bar se paga y la ponen en la mano; en casa se la sirve él. */
function drinkOffer(drink: Drink, home: boolean): Offer {
  const { refusal } = glass;
  return {
    id: drink.id, name: drink.name, image: thumbs.get(drink.id), price: home ? 0 : drink.price, text: drink.text, verb: home ? 'Servirte' : 'Pedir', stats: [{ label: 'Alcohol', value: drink.units / 1.5, text: `${drink.units.toLocaleString('es-ES')} copas` }],
    ...(refusal ? { blocked: refusal } : !home && !wallet.canAfford(drink.price) ? { blocked: 'No te llega' } : {}),
    run() {
      arsenal.holster();
      syncEquippedWeapon();
      if (home) {
        shopUi.close();
        glass.serve(drink);
        return '';
      }
      wallet.spend(drink.price);
      glass.take(drink);
      return `${drink.name}: la tienes en la mano.`;
    },
  };
}

function goodOffer(good: Good): Offer {
  const well = health >= MAX_HEALTH;
  return {
    id: good.id, name: good.name, image: thumbs.get(good.id), price: good.price, text: good.text, verb: good.treat ? 'Invitar' : 'Tomar aquí',
    stats: good.treat ? [] : [{ label: 'Vida', value: good.heal / MAX_HEALTH, text: `+${good.heal}` }],
    ...(!wallet.canAfford(good.price) ? { blocked: 'No te llega' } : well && !good.treat ? { blocked: 'Estás perfectamente' } : {}),
    run() {
      wallet.spend(good.price);
      health = Math.min(MAX_HEALTH, health + good.heal);
      if (!good.treat) return `${good.name}: te sienta de maravilla.`;
      const guests = crowd.treat(presence);
      return guests > 0 ? `${guests === 1 ? 'Un vecino brinda' : `${guests} vecinos brindan`} contigo.` : 'No hay nadie cerca, pero el detalle cuenta.';
    },
  };
}

/** ¿Hay alguien tras el mostrador que quiera atender? Si no, lo cuenta. */
function attended(clerk: NpcAgent | undefined, hunted = crime.wantedLevel > 0): boolean {
  if (!clerk?.alive || clerk.down > 0) notify('No hay nadie que atienda.');
  else if (hunted) notify('Con la policía detrás no te atienden.');
  else if (crowd.barred(clerk)) notify('No quieren atenderte después de lo que has hecho. Vuelve más tarde.');
  else return true;
  return false;
}

const closet: Closet = {
  outfit: { ...PLAYER_OUTFIT, face: PLAYER_FACE, hairStyle: 'short', beardStyle: 'full', boots: 0xffffff },
  owned: new Set(STARTING_GARMENTS),
  show(outfit) {
    if (outfit === shown) return;
    shown = outfit;
    // En la peluquería se quita lo que lleve en la cabeza, para ver el pelo.
    const { hat: _hat, beanie: _beanie, cap: _cap, headphones: _headphones, ...bare } = outfit;
    player.dress(bareheaded ? bare : outfit);
    shade.refresh();
  },
};
const bather = new Bather(closet);
let shown: Outfit | null = closet.outfit;
let bareheaded = false;
player.dress(closet.outfit);

const dripAt = new THREE.Vector3();
/** Lo que le moja la piscina cuando se mete vestido. */
const soaked = new Soaked(player, () => fx.drip(dripAt.set((Math.random() - 0.5) * 0.4, 0.35 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4).add(player.position)));

/** Lo que enfoca la cámara mientras se compra. */
let stageAt: THREE.Vector3 | null = null;
/** El ángulo más parecido al pedido desde el que ni una pared ni un mueble tapan lo que se mira. */
function clearYaw(at: THREE.Vector3, distance: number, pitch: number, yaw: number, skip: number): number {
  const rise = Math.sin(THREE.MathUtils.degToRad(pitch));
  const flat = Math.cos(THREE.MathUtils.degToRad(pitch));
  const free = (turn: number): number => {
    for (let r = skip; r < distance; r += 0.2) {
      const [x, z] = [at.x + Math.cos(turn) * flat * r, at.z + Math.sin(turn) * flat * r];
      if (world.touches(x, z, 0.12, player.floor, at.y - 0.3 + rise * r)) return r;
    }
    return distance;
  };
  let best = { turn: yaw, free: free(yaw) };
  for (let i = 1; i <= 8 && best.free < distance; i += 1) for (const s of [-1, 1]) {
    const turn = yaw + s * i * 0.38;
    const room = free(turn);
    if (room > best.free + 0.35) best = { turn, free: room };
  }
  return best.turn;
}

function stage(at: THREE.Vector3, distance: number, pitch: number, yaw?: number): void {
  stageAt = at;
  // La tarifa va a la izquierda: lo que se enseña se corre hacia el otro lado.
  const { covered } = shopUi;
  iso.stage(distance, pitch, covered < 0.8 ? -covered : 0, yaw);
}
function unstage(): void {
  stageAt = null;
  iso.unstage();
}

/** Ropa y peluquería: el jugador se ve en grande mientras se prueba las cosas. */
function openMirror(kind: 'clothes' | 'barber' | 'closet', { fit, name }: Partial<Building['def']> = {}): void {
  releaseInput();
  const barber = kind === 'barber';
  if (barber) {
    bareheaded = true;
    shown = null;
    closet.show(closet.outfit);
  }
  shopUi.show({
    sign: fit?.front.sign ?? { board: 0x5b4a6e, trim: 0xd8c8e8, ink: '#f7efff', font: 'narrow' },
    name: fit ? name! : kind === 'closet' ? 'Tu armario' : kind === 'clothes' ? 'Tienda de ropa' : 'Peluquería',
    line: fit ? fit.greet : kind === 'closet' ? 'Lo que has ido comprando.' : kind === 'clothes' ? 'Pruébate lo que quieras, sin compromiso.' : 'Siéntate. ¿Qué hacemos hoy?',
    money: () => wallet.balance,
    tabs: kind === 'closet' ? [...wardrobeTabs(closet, wallet, homes.flats.outfits, icon('jacket', 0x8a6a4a)), ...(homes.here ? [] : [bathTab(closet, bather)])] : kind === 'clothes' ? clothesTabs(closet, wallet) : barberTabs(closet, wallet),
    live: true, revert: () => closet.show(bather.worn),
    onClose() {
      unstage();
      if (!bareheaded) return;
      bareheaded = false;
      shown = null;
      closet.show(closet.outfit);
    },
  });
  const at = player.position.clone().setY(player.position.y + (barber ? 1.42 : 0.88));
  const [away, pitch] = barber ? [1.9, 8] : [4.6, 14];
  const yaw = clearYaw(at, away, pitch, iso.yaw, 0.4);
  stage(at, away, pitch, yaw);
  player.turnTo(Math.cos(yaw), Math.sin(yaw));
}

/** Taller en cuya plaza hay un coche, o a cuyo mecánico se tiene delante. */
function garageAt(px: number, pz: number): { clerk: NpcAgent | undefined; car: Vehicle | null; style: GarageDef['style'] } | null {
  for (const { bay, clerk, style } of world.zone.garages) {
    const mechanic = npcs.agents.find((a) => a.id === clerk);
    // En una nave vale cualquier sitio, con el coche ya dentro del todo.
    const hall = world.zone.halls?.find((h) => inHall(h, bay.x, bay.z));
    const inBay = (car: Vehicle): boolean => (hall ? inHall(hall, car.x, car.z) && toHall(hall, car.x, car.z).z < -3.2 : Math.hypot(car.x - bay.x, car.z - bay.z) < BAY_REACH);
    if (vehicle.occupied) {
      if (vehicle.kind !== 'bus' && inBay(vehicle) && Math.abs(vehicle.speed) < 0.35) return { clerk: mechanic, car: vehicle, style };
    } else if (mechanic && player.floor === 0 && Math.hypot(mechanic.x - px, mechanic.z - pz) < 2.2 && world.buildingAt(px, pz) === world.buildingAt(mechanic.x, mechanic.z)) return { clerk: mechanic, car: fleet.find((car) => car.kind !== 'bus' && inBay(car) && !traffic.driverOf(car)) ?? null, style };
  }
  return null;
}

const NOBODY: readonly NpcAgent[] = [];
/** Visita al taller: el coche entra, baja el portón, se abre la lista y al acabar vuelve a subir. */
const visit = { hall: null as ReturnType<World['hallAt']>, done: false, still: 0 };

function updateHalls(dt: number): void {
  const driving = vehicle.occupied && !creative.flying;
  const at = driving ? vehicle : { x: player.position.x, z: player.position.z };
  const hall = player.floor === 0 ? world.hallAt(at.x, at.z) : null;
  if (hall !== visit.hall || !driving) Object.assign(visit, { hall, done: false, still: 0 });
  const garage = driving && hall && !visit.done ? garageAt(at.x, at.z) : null;
  // Con el portón bajado del todo y el coche en su sitio, atienden sin tener que pedirlo.
  if (garage) {
    visit.still += dt;
    if (visit.still > 0.4 && hall!.open === 0) {
      visit.done = true;
      openGarage(garage);
    }
  } else visit.still = 0;
  world.updateHalls(dt, { x: at.x, z: at.z, car: driving, leaving: visit.done || Math.abs(vehicle.speed) > 0.6 }, (o, open) => {
    sound.play(open ? 'doorOpen' : 'doorShut', o.def, { gain: o.def.kind === 'garage' ? 0.7 : 0.35, ...(open ? {} : { delay: o.def.kind === 'garage' ? 1.1 : 0.4 }) });
  }, meetings.walkers);
}

/** Vehículos robados a los que ya se les han cambiado los papeles. */
let claimed = 0;
/** El mecánico ofrece poner a nombre del jugador un vehículo que no es suyo. */
function offerPapers({ clerk, car, style }: NonNullable<ReturnType<typeof garageAt>>): void {
  if (!car) return;
  const { bike } = car.model;
  if (car.wrecked || car.fuse >= 0) {
    notify(car.wrecked ? '«Eso es chatarra. No hay papeles que lo arreglen.»' : '«¡Que está ardiendo! ¡Sácalo de aquí!»', 3600);
    return;
  }
  if (!registrable(car.kind) || car === job?.car || car === trial?.car) {
    notify(`«${bike ? 'Esa moto' : 'Ese coche'} no lo toco: ${bike ? 'la' : 'lo'} conoce todo el mundo.»`, 3600);
    return;
  }
  releaseInput();
  const plate = plateOf(claimed + 1);
  const name = CAR_MODELS[car.kind].name.replace(/^(el|la|un|una) /, '').replace(/^./, (c) => c.toUpperCase());
  shopUi.show({
    ...hallSign(car, style?.frame), name: style?.name ?? 'Taller', line: `${bike ? 'Esta moto' : 'Este coche'} no es ${bike ? 'tuya' : 'tuyo'}. Todavía.`, money: () => wallet.balance, live: true, onClose: unstage,
    tabs: [claimTab({
      name, bike: bike !== undefined, colour: car.colour, health: car.health, fee: claimFee(car.kind, car.health, car.flat.filter(Boolean).length), plate,
      get barred() {
        return refusal({
          mine: ownCars.some((o) => o.car === car), occupied: traffic.seated(car).length + cargo.peopleIn(car).length > 0,
          ruined: car.wrecked || car.fuse >= 0, wanted: crime.wantedLevel > 0, full: roomForMore(),
        });
      },
      take(fee) {
        claimCar(car, name, fee, plate);
        // Con los papeles en regla se abre la lista de siempre.
        queueMicrotask(() => {
          openGarage({ clerk, car, style });
          notify(`${name}, matrícula ${plate}: a tu nombre.`, 4200);
        });
      },
    }, wallet)],
  });
  stage(new THREE.Vector3(car.x, car.y + 0.6, car.z), 7.2 * Math.max(1, car.bulk.nose / 2.35), 21, Math.PI / 2 - car.heading + 0.25);
}

/** Pasa a ser del jugador con lo que tenga encima. El tráfico recibe otro igual en su lugar. */
function claimCar(car: Vehicle, name: string, price: number, plate: string): void {
  claimed += 1;
  if (traffic.of(car)) {
    const fresh = createVehicle({ x: 0, z: 0, heading: 0 }, car.kind);
    const model = carModels.get(car.kind);
    if (model) fresh.attachModel(model, car.model.paint ?? PAINTS[(claimed * 3) % PAINTS.length]!);
    traffic.surrender(car, fresh);
    scene.add(restful(fresh.root));
  }
  const stranger = strangers.find((s) => s.car === car);
  if (stranger) {
    strangers = strangers.filter((s) => s !== stranger);
    parked.yield(stranger.at.index, false);
  }
  Object.assign(careOf(car), { stolen: false, forced: false });
  car.alarm = 0;
  car.tuning ??= stock(car.colour);
  ownCars = [...ownCars, { car, name, price, plate, home: world.zone.car }];
  // Sin bajarse: la policía deja de ver en él el que buscaba.
  looked = null;
  countFleet();
}

function openGarage({ clerk, car, style }: NonNullable<ReturnType<typeof garageAt>>): void {
  if (job && car === job.car) {
    // Solo lo esperan en Rosillo; en los demás, sin papeles no se toca.
    if (Math.hypot(car.x - WORKSHOP.x, car.z - WORKSHOP.z) < 16) {
      notify(story.workshop(), 4200);
      if (job.done && car.occupied) toggleVehicle();
      return;
    }
  }
  // El mecánico no pregunta.
  if (!attended(clerk, false)) return;
  if (!car) {
    notify('«Mételo en el elevador y lo miramos.»', 3600);
    return;
  }
  if (!ownCars.some((o) => o.car === car)) {
    offerPapers({ clerk, car, style });
    return;
  }
  if (car.wrecked || car.fuse >= 0) return;
  releaseInput();
  const shop = {
    car, tuning: { ...car.tuning! },
    keep(tuning: Tuning) {
      car.tune(tuning);
      careOf(car).wear?.remember();
      shade.refresh();
    },
    marked: () => careOf(car).shot,
    repair() {
      careOf(car).wear?.repair();
      car.detail(false);
      car.health = 100;
      car.flat.fill(false);
      car.tune(shop.tuning);
      Object.assign(careOf(car), { smoke: 0, shot: false });
    },
    look(from: CarAngle) {
      const front = Math.PI / 2 - car.heading + 0.25;
      const [turn, away, pitch, up] = { front: [0, 7.2, 21, 0.6], rear: [Math.PI - 0.95, 6.6, 12, 0.55], side: [0.75, 7.6, 11, 0.65], wheel: [0.5, 5.4, 7, 0.45] }[from] as [number, number, number, number];
      stage(new THREE.Vector3(car.x, car.y + up, car.z), away * Math.max(1, car.bulk.nose / 2.35), pitch, front + turn);
    },
  };
  shopUi.show({
    home: () => shop.look('front'), ...hallSign(car, style?.frame), name: style?.name ?? 'Taller', line: style?.greet ?? '¿Qué le hacemos? Lo que elijas se ve puesto antes de pagar.', money: () => wallet.balance, tabs: garageTabs(shop, wallet),
    live: true, revert: () => car.tune(shop.tuning), onClose: unstage,
  });
  shop.look('front');
}

/** El rótulo de la nave en la que se está, con el filo del color de la casa. */
function hallSign({ x, z }: { x: number; z: number }, trim = 0xc8553a): { sign?: ShopSign } {
  const look = world.hallAt(x, z)?.def.look;
  return look ? { sign: { board: look.board, trim: look.board === trim ? look.trim : trim, ink: look.ink, font: look.font } } : {};
}

/** Lo que vende un concesionario. */
const salesOf = ({ stock, order = [] }: DealerDef): readonly CarOnSale[] => (stock ? [...stock, ...order].map((id) => CARS_ON_SALE.find((s) => s.id === id)!) : CARS_ON_SALE);

/** Concesionario: el vendedor o uno de los coches expuestos (con su posición en la lista). */
function dealerAt(px: number, pz: number): { clerk: NpcAgent | undefined; pick: string | undefined; dealer: DealerDef; room: (typeof showrooms)[number] } | null {
  if (vehicle.occupied || player.floor !== 0) return null;
  for (const [i, dealer] of world.zone.dealers.entries()) {
    const room = showrooms[i]!;
    const clerk = npcs.agents.find((a) => a.id === dealer.clerk);
    if (Math.hypot(dealer.desk.x - px, dealer.desk.z - pz) < 2.2) return { clerk, pick: undefined, dealer, room };
    const away = (d: Vehicle): number => Math.hypot(d.x - px, d.z - pz);
    const near = room.reduce<(typeof room)[number] | null>((best, d) => (away(d.car) < (best ? away(best.car) : 3.7) ? d : best), null);
    if (near) return { clerk, pick: near.sale.id, dealer, room };
  }
  return null;
}

/** Reservas del móvil: cada una espera en el concesionario que vende ese modelo. */
const orders = new CarOrders(world.zone.dealers.map(salesOf));
/** El rótulo va en mayúsculas; al nombrarlo, no. */
const dealerName = (index: number): string => (world.zone.dealers[index]?.style?.name ?? 'Concesionario').toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());

function reserveCar(sale: CarOnSale): string {
  const fee = depositOf(sale.price);
  if (!wallet.canAfford(fee)) return 'No te llega para la señal.';
  const made = orders.reserve(sale);
  if (!made) return 'Ese ya lo tienes reservado.';
  wallet.spend(fee);
  mapScreen.aim(world.zone.dealers[made.dealer]!.desk, dealerName(made.dealer));
  return `Te lo guardan en ${dealerName(made.dealer)}. Marcado en el mapa.`;
}

/** El coche que se está probando. */
let trial: { car: Vehicle; sale: CarOnSale; run: Trial } | null = null;

function tryCar(sale: CarOnSale, bay: Bay): string {
  const model = carModels.get(sale.kind);
  if (!model) return 'Lo están lavando. Vuelve en un momento.';
  const car = createVehicle(bay, sale.kind);
  car.tuning = { ...sale.tuning };
  car.attachModel(model, sale.tuning.paint);
  car.settle(world);
  scene.add(car.root);
  // Lleva las llaves puestas: subirse no es robarlo.
  careOf(car).stolen = true;
  strangers = [...strangers, { car, at: { ...bay, index: TRIAL_INDEX, kind: sale.kind, paint: sale.tuning.paint } }];
  trial = { car, sale, run: new Trial(bay) };
  countFleet();
  shade.refresh();
  mapScreen.aim(bay, `${sale.name}, de prueba`);
  shopUi.close();
  notify(`${sale.name}: en la puerta y con las llaves puestas. Tienes ${Math.round(TRIAL_S / 60 * 2) / 2} minutos desde que te subas.`.replace('.5', ',5'), 5200);
  return '';
}
/** Fuera de los números de las plazas y de los hospitales. */
const TRIAL_INDEX = -90_000;

function updateTrial(dt: number): void {
  if (!trial) return;
  const { car, sale, run } = trial;
  const seller = dealerName(orders.dealerOf(sale));
  if (!strangers.some((s) => s.car === car)) {
    trial = null;
    return;
  }
  if (car.wrecked) {
    const owed = Math.min(wallet.balance, sale.price);
    pay(owed, `${seller} · ${sale.name} destrozado`);
    notify(`Has destrozado el ${sale.name} de prueba: ${owed.toLocaleString('es-ES')} €.`, 5000);
    trial = null;
    refreshHudNow();
    return;
  }
  const aboard = vehicle === car && car.occupied;
  const news = run.step(dt, car, aboard || ride?.car === car, Math.hypot(player.position.x - car.x, player.position.z - car.z));
  if (news === 'hurry') notify('Te quedan 30 segundos de prueba. Vuelve al concesionario.', 3600);
  else if (news === 'late') notify(`Se ha acabado la prueba. Devuelve el ${sale.name} o lo darán por robado.`, 5000);
  else if (news === 'gone') {
    trial = null;
    deed = guise();
    crime.report('theft', 1, car.x, car.z, performance.now() / 1000);
    raise({ x: car.x, z: car.z });
    notify(`${seller} ha denunciado el robo del ${sale.name}.`, 4600);
  } else if (news === 'back') {
    trial = null;
    const harm = car.health < 97 ? Math.min(wallet.balance, repairPrice(car.health, car.flat.filter(Boolean).length)) : 0;
    if (harm > 0) pay(harm, `${seller} · Desperfectos`);
    notify(!run.started ? 'Han guardado el coche de prueba.' : harm > 0 ? `Devuelto. Los golpes, ${harm} €.` : `Devuelto. Si te ha gustado, está en ${seller}.`, 4200);
    // Sin la marca se recoge solo, como cualquier aparcado, al alejarse.
    careOf(car).stolen = false;
    if (vehicle === car) vehicle = homeCar;
    refreshHudNow();
  }
}

function openDealer({ clerk, pick, dealer, room }: NonNullable<ReturnType<typeof dealerAt>>): void {
  if (!attended(clerk)) return;
  const { deliveries, style } = dealer;
  releaseInput();
  // Los de la exposición se arreglan antes de enseñarlos.
  for (const { car } of room) {
    if (!cares.has(car)) continue;
    cares.get(car)!.wear?.repair();
    car.detail(false);
    car.renew(car);
    cares.delete(car);
  }
  const freeBay = (): Bay | undefined => deliveries.find((bay) => !fleet.some((car) => Math.hypot(car.x - bay.x, car.z - bay.z) < 4.4));
  /** Lo que se vende sin estar expuesto ocupa un momento la primera plaza. */
  let guest: Vehicle | null = null;
  let shown: CarOnSale | null = null;
  const restore = (): void => {
    shown = null;
    for (const { car, sale } of room) car.tune(sale.tuning);
    if (!guest) return;
    guest.dispose();
    guest = null;
    room[0]!.car.body.visible = true;
  };
  shopUi.show({
    ...hallSign(dealer.desk, style?.trim), name: style?.name ?? 'Concesionario', line: style?.greet ?? 'Todos con papeles, seguro y la llave en la mano.', money: () => wallet.balance, live: true, revert: restore, onClose: unstage,
    tabs: dealerTabs({
      sales: salesOf(dealer),
      own: () => ownCars,
      loaded,
      full: () => (roomForMore() ?? (freeBay() ? null : 'No hay hueco para entregarlo')),
      image: (id) => thumbs.get(id),
      preview(sale) {
        restore();
        let car = (room.find((d) => d.sale === sale) ?? room.find((d) => d.sale.kind === sale.kind))?.car;
        const model = carModels.get(sale.kind);
        shown = sale;
        // Si aún no ha llegado, se pide ya y se enseña en cuanto esté.
        if (!model) void loadCar(fileOf(sale.kind)).then(() => { if (shown === sale && carModels.has(sale.kind)) this.preview(sale); });
        if (!car && model) {
          room[0]!.car.body.visible = false;
          car = guest = createVehicle(room[0]!.car, sale.kind);
          car.attachModel(model, sale.tuning.paint);
          car.settle(world);
          scene.add(car.root);
        }
        if (!car) return;
        car.tune(sale.tuning);
        stage(new THREE.Vector3(car.x, car.y + 0.7, car.z), 8.4, 11, Math.PI / 2 - car.heading + 0.25); // De frente y por debajo de los banderines.
      },
      deliver(sale) {
        const bay = freeBay();
        if (bay) deliver(sale, bay);
        orders.settle(sale);
      },
      left: (sale) => orders.left(sale),
      kept: () => orders.list.filter((r) => world.zone.dealers[r.dealer] === dealer).map((r) => r.sale),
      also(sale) {
        const bay = freeBay();
        return trial || !bay ? undefined : { verb: 'Probarlo antes', run: () => tryCar(sale, bay) };
      },
      takeBack: takeBackCar,
    }, wallet),
  }, pick);
}

/** Con cosas dentro no se vende: se perderían. */
const loaded = ({ car }: { car: Vehicle }): string | null => (cargo.of(car) ? `Vacía antes ${car.model.hold ? 'la caja' : 'el maletero'}` : null);
/** Coche vendido: desaparece de la calle. */
function takeBackCar({ car }: { car: Vehicle }): void {
  ownCars = ownCars.filter((o) => o.car !== car);
  if (vehicle === car) vehicle = homeCar;
  cares.delete(car);
  car.dispose();
  countFleet();
}

/** Coche recién comprado, aparcado en una plaza de entrega. */
function deliver(sale: CarOnSale, bay: Bay): void {
  const car = createVehicle(bay, sale.kind);
  car.tuning = { ...sale.tuning };
  const model = carModels.get(sale.kind);
  if (model) car.attachModel(model, sale.tuning.paint);
  car.settle(world);
  scene.add(car.root);
  ownCars = [...ownCars, { car, name: sale.name, price: sale.price, home: bay }];
  countFleet();
  shade.refresh();
}

/** En la pista de una discoteca abierta y con las manos libres. */
function canDance(): boolean {
  if (vehicle.occupied || player.floor !== 0 || arsenal.equippedId || dialogOpen()) return false;
  const def = world.buildingAt(player.position.x, player.position.z)?.def;
  return def?.fit?.club !== undefined && clubOpen(def.fit.club, cycle.hour) && onDanceFloor(def, player.position.x, player.position.z);
}

const STEPS = ['dance', 'groove', 'jump'] as const;
/** Se pone a bailar o cambia de paso; andar lo deja. */
function dance(): void {
  player.dancing = STEPS[(player.dancing ? STEPS.indexOf(player.dancing) + 1 : 0) % STEPS.length]!;
  crowd.corners.applaud(presence);
}

function openShop(shop: Building, focus?: string): void {
  const kind = shop.def.kind;
  if (!isShop(kind)) return;
  if (!attended(npcs.agents.find((a) => a.role === 'clerk' && world.buildingAt(a.x, a.z) === shop))) return;
  if (kind === 'clothes' || kind === 'barber') {
    openMirror(kind, shop.def);
    return;
  }
  releaseInput();
  shopUi.show({
    sign: shop.def.fit?.front.sign ?? { board: 0x3a4a3a, trim: 0xc8553a, ink: '#f4efe2', font: 'heavy' },
    name: shop.def.fit ? shop.def.name! : kind === 'gunshop' ? 'Armería' : kind === 'store' ? 'Ultramarinos' : 'Bar La Cigüeña',
    line: shop.def.fit ? shop.def.fit.greet : kind === 'gunshop' ? 'Todo lo que se vende aquí sale con licencia a tu nombre.' : kind === 'store' ? 'Buenas, ¿qué te pongo?' : '¿Qué va a ser?',
    money: () => wallet.balance,
    tabs: kind === 'gunshop' ? [
      { title: 'Armas', empty: '', offers: () => weaponOffers(shop) }, { title: 'Munición', empty: '', offers: ammoOffers }, { title: 'Vender', empty: 'No llevas ningún arma que vender.', offers: saleOffers },
    ] : [{ title: 'Para tomar', empty: '', offers: () => GOODS_ON_SALE[shop.def.fit?.club ? 'club' : (kind as 'store' | 'bar')].map(goodOffer) }, ...(kind === 'bar' || shop.def.fit?.club ? [{ title: 'Con alcohol', empty: '', offers: () => DRINKS[shop.def.fit?.club ? 'club' : 'bar'].map((d) => drinkOffer(d, false)) }] : [])],
  }, focus);
}

function openWheel(): void {
  if (vehicle.occupied || ride || carrier() || downFor >= 0 || dialogOpen() || homes.here) return;
  const owned = arsenal.owned(inventory);
  const row = (ids: readonly (string | null)[]): WheelItem[] => ids.map((id) => {
    const own = owned.find((o) => o.weapon.id === id);
    if (!own) return { id: null, name: 'Hueco libre', image: '', ammo: '', legal: null, free: true };
    const { weapon, legal } = own;
    const ammo = ammoById(weapon.ammoId);
    return { id: weapon.id, name: weapon.name.replace(' (sin registrar)', ''), image: thumbs.get(weapon.id), ammo: ammo ? `${arsenal.loaded(weapon.id)} / ${inventory.count(ammo.id)}` : '', legal };
  });
  releaseInput();
  wheel.show({ hands: { id: null, name: 'Manos vacías', image: '', ammo: '', legal: null }, short: row(slots.at.short), long: row(slots.at.long) }, arsenal.equippedId);
}

function closeWheel(): void {
  const item = wheel.close();
  if (!item || item.id === arsenal.equippedId) return;
  if (item.id) {
    sound.play(weaponById(item.id)?.weaponType === 'firearm' ? 'rack' : 'whoosh', null, { gain: 0.35 });
    arsenal.equip(inventory, item.id);
  } else arsenal.holster();
  syncEquippedWeapon();
  refreshHudNow();
}

function skipHours(): void {
  cycle.hour = (cycle.hour + 3) % 24;
  cycle.update(0);
  shade.refresh();
  notify(`${cycle.label.startsWith('01') ? 'Es la' : 'Son las'} ${cycle.label}.`, 1800);
}

/** Tecla de robar: el ladrón que huye, la caja, un vecino a punta de arma o un bolsillo. */
function steal(): void {
  if (homes.here || creative.flying || dialogOpen() || downFor >= 0 || vehicle.occupied || ride || carrier() || player.tied) return;
  const { x, z } = player.position;
  if (crowd.nab(presence)) {
    player.attack(0.4);
    return;
  }
  // Parado en su parada: subir es pagar, y esto es llevárselo.
  const bus = busAtHand(x, z);
  if (bus && !crowd.mark(presence, true)) {
    boardCar(bus);
    return;
  }
  if (crowd.clerkAt(presence)) {
    const clerk = crowd.holdUp(presence);
    if (clerk) {
      heist = { clerk, loose: 0, total: 0, idle: 0 };
      commit('threat', x, z, 12);
    } else notify('La caja está vacía.');
    return;
  }
  if (crowd.mark(presence)) {
    rob();
    return;
  }
  const taken = crowd.pickpocket(presence);
  if (!taken) return;
  player.attack(0.35);
  if (taken.cash > 0) wallet.earn(taken.cash);
  if (taken.noticed) {
    commit('theft', x, z, 12);
    notify(taken.cash > 0 ? 'Se ha dado cuenta.' : 'Te ha pillado con la mano en el bolsillo.', 2600);
  } else notify(taken.cash > 0 ? 'Ni se ha enterado.' : 'No llevaba nada.', 2200);
  refreshHudNow();
}

/** Saludar a quien le robaron, con lo suyo en la mano, es devolvérselo. */
function greet(): void {
  if (homes.here) return;
  const who = crowd.approach(presence);
  if (loot && who === loot.owner && who.who === loot.who && wallet.spend(loot.cash)) {
    const { owner, cash } = loot;
    loot = null;
    crowd.repaid(owner, presence);
    const thanks = Math.max(3, Math.round(cash * 0.3));
    wallet.earn(thanks);
    notify(`Se lo has devuelto. Te da ${thanks} € por las molestias.`, 4000);
    return;
  }
  if (who && crowd.corners.at(presence)?.m.self === who && crowd.corners.engage(presence)) return;
  const known = who ? crowd.portrait(who) : null;
  crowd.greeted(presence);
  // Cada vez que se sabe algo más de alguien, su ficha.
  const now = who ? crowd.portrait(who) : null;
  if (now && now !== known) notify(now, 5200);
}

function updateHeist(dt: number): void {
  if (!heist) return;
  heist.idle += dt;
  if (heist.idle > 0.6) {
    hud.heist(null);
    if (heist.total >= 1) notify(`Te llevas ${Math.round(heist.total)} € de la caja.`, 3000);
    heist = null;
  } else hud.heist(crowd.tillLeft(heist.clerk), heist.total);
}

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
  if (creative.flying || dialogOpen() || downFor >= 0 || ride || player.tied || crowd.corners.card) return;
  if (vehicle.occupied) {
    if (!keyring.stow(vehicle)) toggleVehicle();
    return;
  }
  if (myBus) {
    leaveBus();
    return;
  }
  if (nook) {
    leaveNook();
    return;
  }
  if (picking) {
    strikePick();
    return;
  }
  if (searching) return;
  const px = player.position.x;
  const pz = player.position.z;
  if (homes.here) {
    if (!visits.interact(presence)) homes.use({ x: px, z: pz });
    return;
  }
  const van = vanAtHand(px, pz);
  if (van && crowd.held) {
    openGate(van, () => shoveIn(van));
    return;
  }
  // Con el coche ya en la puerta, lo que toca es hablar con ella.
  if (story.step === 'hand' && crowd.corners.engage(presence)) return;
  // Quien ya tiene las manos en alto va antes que el coche o el mostrador.
  if (crowd.mark(presence, true)) {
    rob();
    return;
  }
  const house = world.lockedAt(px, pz, player.floor);
  if (house?.def.fit?.club) {
    notify(`Cerrado. Abre a las ${clockText(house.def.fit.club.hours[0])}.`);
    return;
  }
  if (keyring.interact({ x: px, z: pz }, house?.def.id, () => { if (house?.locked) startPicking(house); })) return;
  if (house) {
    startPicking(house);
    return;
  }
  const stash = stashNear();
  if (stash) {
    startSearch(stash);
    return;
  }
  if (tasks.interact(presence)) return;
  if (homeLife.interact(presence)) return;
  if (meetings.interact(presence)) return;
  if (premises.interact(px, pz)) return;
  if (homes.interact({ x: px, z: pz })) return;
  const garage = garageAt(px, pz);
  if (garage) {
    openGarage(garage);
    return;
  }
  const bus = busAtHand(px, pz);
  if (bus) {
    takeBus(bus);
    return;
  }
  if (van) {
    openGate(van, () => enterNook(van));
    return;
  }
  const trunk = trunkAtHand(px, pz);
  if (trunk) {
    openTrunk(trunk);
    return;
  }
  if (carAtHand(px, pz)) {
    toggleVehicle();
    return;
  }
  const dropped = droppedNear();
  if (dropped) {
    takeDropped(dropped);
    return;
  }
  const dealer = dealerAt(px, pz);
  if (dealer) {
    openDealer(dealer);
    return;
  }
  const shop = world.shopAt(px, pz, player.floor);
  // En la barra, primero se bebe lo que se tiene en la mano.
  if (shop && glass.use()) return;
  if (shop) {
    openShop(shop);
    return;
  }
  const pickup = pickupNear();
  if (pickup) takePickup(pickup);
  else if (!crowd.corners.engage(presence) && !petDog()) glass.use();
}

// ------------------------------------------------------------------ ganzúa

const lockUi = new LockUi();
ui.append(lockUi.root);
/** Cerradura que se está forzando. */
let picking: { house: Building; lock: LockPick; age: number; seen: boolean } | null = null;
/** Con la ganzúa rota hay que preparar otra. */
let pickReady = 0;
/** Mueble que se está registrando, y los que ya se vaciaron. */
let searching: { house: Building; stash: Stash; left: number } | null = null;
const rummaged = new Rummaged();
const swag = new Swag();
swag.cut = story.cut;
const played = (): number => performance.now() / 1000;

/** Mueble al alcance en la casa en la que está. */
function stashNear(): { house: Building; stash: Stash } | null {
  const { x, z } = player.position;
  const house = vehicle.occupied ? null : world.buildingAt(x, z);
  // Lo de su casa no hay que registrarlo.
  if (!house || world.mine(house.def.id)) return null;
  const near = house.stashes
    .filter((s) => s.floor === player.floor && !rummaged.has(house.def.id, s.kind, played()) && Math.hypot(s.x - x, s.z - z) < STASH_REACH)
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
    // Un tabique por medio no deja: la cocina no se registra desde el dormitorio.
    .find((s) => house.sameRoom({ x, z }, s, player.floor));
  return near ? { house, stash: near } : null;
}

function startSearch(at: { house: Building; stash: Stash }): void {
  arsenal.holster();
  syncEquippedWeapon();
  const { x, z } = player.position;
  searching = { ...at, left: SEARCH_S };
  player.workAt = { dx: at.stash.x - x, dz: at.stash.z - z };
  sound.play('empty', null, { gain: 0.3, rate: 0.6 });
}

function stopSearch(): void {
  searching = null;
  player.workAt = null;
}

function updateSearch(dt: number): void {
  if (!searching) return;
  const { x, z } = player.position;
  const away = ['forward', 'back', 'left', 'right', 'jump'].some((action) => pressed(action as Action));
  if (away || downFor >= 0 || vehicle.occupied || sinceHurt < 0.2 || arsenal.equippedId || !world.buildingAt(x, z)) {
    stopSearch();
    return;
  }
  searching.left -= dt;
  if (searching.left > 0) return;
  const { house, stash } = searching;
  rummaged.mark(house.def.id, stash.kind, played());
  const { cash, text, item } = rummage(stash.kind);
  stopSearch();
  notify(text, 3000);
  // Revolver cajones hace ruido.
  if (dweller?.active && Math.random() < 0.45) crowd.startle(dweller, presence);
  if (cash <= 0 && !item) return;
  if (item) swag.add(item);
  wallet.earn(cash);
  commit('burglary', x, z, 6);
  refreshHudNow();
}

/** A quien despiertan arriba: huye por la escalera. */
let woken: NpcAgent | null = null;
/** Quien está en la casa que se ha abierto, y las casas en las que ya se ha mirado hoy. */
let dweller: NpcAgent | null = null;
const visited = new Map<Building, number>();
const homeNow = (house: Building): boolean => {
  // En el piso de encima del portal solo se nota gente cuando duerme.
  if (house.def.portal && !abed()) return false;
  const at = visited.get(house);
  return (at === undefined || played() - at > REFILL_S) && someoneHome(house.def.id, Math.floor(played() / REFILL_S), cycle.hour);
};
const abed = (): boolean => cycle.hour < 7;

/** Al abrirse una casa con gente, el vecino está a lo suyo: en el sofá o, a la hora de comer, en la cocina. */
function occupy(house: Building): void {
  const someone = homeNow(house);
  if (visited.has(house) && played() - visited.get(house)! <= REFILL_S) return;
  visited.set(house, played());
  if (!someone) return;
  if (abed()) {
    dweller = crowd.lodge(presence, { ...house.bed, seated: false, asleep: true });
    return;
  }
  const h = cycle.hour;
  const cooking = (h >= 7.5 && h < 9.5) || (h >= 13.5 && h < 15) || (h >= 20.5 && h < 22);
  const perch = house.perches[cooking ? 'kitchen' : 'sofa'];
  // El asiento del sofá queda algo más alto que un banco.
  const at = cooking ? perch.at : { ...perch.at, y: house.baseY + 0.07 };
  dweller = crowd.lodge(presence, { ...perch, at, seated: !cooking, asleep: false });
}

/** Casa ajena en la que está. */
let intruding: Building | null = null;

function startPicking(house: Building): void {
  if (pickReady > 0) {
    notify('Estás enderezando otra ganzúa.', 1600);
    return;
  }
  arsenal.holster();
  syncEquippedWeapon();
  picking = { house, lock: new LockPick(houseLock(house.def.floors)), age: 0, seen: false };
  sound.play('empty', null, { gain: 0.35, rate: 0.8 });
  notify(!homeNow(house) ? 'No se oye a nadie dentro.' : abed() ? 'Se oyen ronquidos: hay alguien durmiendo.' : 'Se oye la tele: hay alguien en casa.', 2600);
}

function stopPicking(): void {
  picking = null;
  player.workAt = null;
  lockUi.show(null);
}

function strikePick(): void {
  if (!picking) return;
  const { house, lock } = picking;
  const { x, z } = player.position;
  const result = lock.strike();
  if (result === 'jammed') return;
  if (result === 'set') sound.play('empty', null, { gain: 0.6, rate: 0.9 + lock.pin * 0.12 });
  else if (result === 'open') {
    sound.play('magIn', null, { gain: 0.6 });
    house.locked = false;
    occupy(house);
    stopPicking();
    notify('Cerradura forzada.', 1800);
  } else {
    // El resbalón se oye a unos pasos.
    sound.play('hitMetal', null, { gain: 0.35, rate: 1.4 });
    commit('burglary', x, z, 5, true);
    if (result === 'slip') return;
    pickReady = 3;
    stopPicking();
    notify('Se te ha partido la ganzúa.', 2200);
  }
}

/** Un paso de la ganzúa, y lo que pasa al colarse en una casa. */
function updateBreakIn(dt: number): void {
  pickReady = Math.max(0, pickReady - dt);
  const { x, z } = player.position;
  const inside = vehicle.occupied ? null : world.buildingAt(x, z);
  const home = inside && !isShop(inside.def.kind) && !world.mine(inside.def.id) ? inside : null;
  // Los de dentro se dan cuenta de que hay un extraño.
  if (home) occupy(home);
  if (home && home !== intruding) commit('trespass', x, z, 9);
  intruding = home;
  // Quien lo descubre en su salón se queda con su cara y su ropa.
  if (dweller && (!dweller.active || crowd.mind(dweller).act !== 'lodge')) {
    if (dweller.active && home) deed = guise();
    woken = dweller.floor > 0 ? dweller : null;
    dweller = null;
  }
  if (woken) {
    const act = woken.active && woken.alive ? crowd.mind(woken).act : null;
    // Quien planta cara se queda en la habitación mientras siga allí el intruso.
    const stays = act === 'confront' && player.floor === woken.floor && !upstairs.climbing(woken);
    if (!act || woken.down > 0) upstairs.drop(woken);
    else if (!stays && !upstairs.toFloor(woken, 0, 3.2, dt)) woken = null;
    if (!act) woken = null;
  }
  updateSearch(dt);
  if (!picking) return;
  const { house, lock } = picking;
  const away = ['forward', 'back', 'left', 'right', 'jump'].some((action) => pressed(action as Action));
  if (away || downFor >= 0 || vehicle.occupied || sinceHurt < 0.2 || arsenal.equippedId || world.lockedAt(x, z, player.floor) !== house) {
    stopPicking();
    return;
  }
  picking.age += dt;
  lock.advance(dt);
  lockUi.show(lock);
  // Se planta delante de la hoja, sin saltos.
  const spot = house.doorstep(0.72);
  const gap = Math.hypot(spot.x - x, spot.z - z);
  const part = gap > 0 ? Math.min(1, (dt * 1.6) / gap) : 0;
  player.position.x += (spot.x - x) * part;
  player.position.z += (spot.z - z) * part;
  const to = house.door;
  player.workAt = { dx: to.x - spot.x, dz: to.z - spot.z };
  // Un vistazo no basta: hay que verlo un momento hurgando.
  if (!picking.seen && picking.age > 1.4) {
    picking.seen = true;
    commit('burglary', x, z, 11);
  }
}

function tryAttack(held = false): void {
  if (vehicle.occupied || ride || carrier() || homeLife.busy || player.tied || player.handling || dialogOpen() || attackDelay > 0 || downFor >= 0 || homes.here) return;
  if (!held && glass.use()) return;
  if (held && glass.held) return;
  if (picking) stopPicking();
  if (searching) stopSearch();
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
    spreadRad: spreadNow(weapon, steady),
    pellets: weapon.pellets,
    range: weapon.range,
    damage: weapon.damage,
    floor,
    world: footWorld,
    height: bulletLine(aim, weapon.range),
    exact: is3d(),
    agents: npcs.agents,
    tall: tallOf,
    aimed: aimedBody ?? undefined,
  });
  const dirX = aim.dx / length;
  const dirZ = aim.dz / length;
  const power = weaponHold(weapon.id).kick;
  // Agachado, el arma da menos culatazo.
  steady = jolt(steady, power * (player.low > 0.3 ? 0.6 : 1));
  player.muzzleWorld(muzzleAt);
  fx.shot(muzzleAt, dirX, dirZ, power);
  fx.casing(player.ejectWorld(shotEnd), dirX, dirZ, weapon.ammoId === 'ammo_shells');
  showShot(outcome, weapon.damage, aimedCar);
  kickCamera(0.03 + power * 0.035, dirX, dirZ);
  view.kick(power);
  let hits = 0;
  let fatal = false;
  let victim: NpcAgent | null = null;
  for (const [agent, damage] of outcome.damageByAgent) {
    if (!npcs.damageAgent(agent, damage, dirX, dirZ, outcome.partByAgent.get(agent))) continue;
    hits += 1;
    fatal ||= !agent.alive;
    if (!victim || agent.role === 'police') victim = agent;
  }
  for (const [agent, car] of struckInside) {
    hits += 1;
    fatal ||= !agent.alive;
    if (!victim || agent.role === 'police') victim = agent;
    if (car instanceof Bus) buses.shotAt(car);
    else if (car instanceof Bike) spill(car, dirX, dirZ, 3);
  }
  struckInside.clear();
  if (hits > 0) reticle.hit(fatal);
  // Un disparo en público siempre alerta; acertar a alguien es además agresión.
  commit('gunfire', px, pz, 22, true);
  raids.sign('shots', { x: px, z: pz });
  gunfire = { x: px, z: pz, left: 4 };
  if (hits > 0) reportAssault(victim, px, pz);
  crowd.gunshot(px, pz, true);
  traffic.alarm(px, pz);
  refreshHudNow();
}

/** Destello azul del coche patrulla más cercano con las luces puestas. */
const beaconLight = new THREE.PointLight(0x3a78ff, 0, 16, 1.5);
scene.add(beaconLight);
let sirenClock = 0;
const sirens = new SirenWatch();
/** Luces de los coches patrulla y sirenas de todos. */
function updateSirens(dt: number): void {
  let near: Vehicle | null = null;
  const gap = (car: Vehicle): number => Math.hypot(car.x - player.position.x, car.z - player.position.z);
  for (const t of traffic.cars) {
    if (!t.unit || !t.out || !t.car.beacons || t.car.wrecked) continue;
    if (!near || gap(t.car) < gap(near)) near = t.car;
  }
  sirenClock = (sirenClock + dt) % 1.1;
  if (near) {
    beaconLight.position.set(near.x, near.y + 2.1, near.z);
    beaconLight.intensity = (sirenClock % 0.35) < 0.1 ? 5 + cycle.night * 22 : 0;
  } else beaconLight.intensity = 0;
  sirens.look(traffic.cars, player.position, dt);
  sound.blare(sirens.list, sirens.count, dt);
}

/** Coche al que se puede subir: el más cercano, vacío o con alguien a quien sacar. */
function carAtHand(px: number, pz: number): Vehicle | null {
  let best: Vehicle | null = null;
  let closest = 3.4;
  for (const car of fleet) {
    const dist = car.entryGap(px, pz);
    const driven = traffic.driverOf(car) !== null;
    // Ya entregado: está cerrado.
    if (job?.done && car === job.car) continue;
    if (dist >= closest || !car.canEnter(px, pz) || Math.abs(car.y - player.position.y) > STOREY_M || player.floor !== 0 || (driven && Math.abs(car.speed) > 2.5)) continue;
    best = car;
    closest = dist;
  }
  return best;
}

/** Autobús parado con la puerta abierta al lado. Buscado por la policía no se sube. */
const busAtHand = (px: number, pz: number): Bus | null => (player.floor === 0 && !vehicle.occupied ? buses.at(px, pz) : null);

/** Subiendo o bajando de un coche. */
interface Ride {
  car: Vehicle;
  stage: 'walk' | 'break' | 'open' | 'haul' | 'in' | 'out' | 'shut' | 'gate' | 'gateShut' | 'lift' | 'don' | 'doff';
  t: number;
  at: THREE.Vector3;
  /** Hacia dónde queda el coche desde la puerta. */
  dx: number;
  dz: number;
  side: 'left' | 'right' | null;
  /** Dónde estaba el coche al elegir la puerta. */
  cx: number;
  cz: number;
  walker: Walker;
  /** Si va a los portones y no a una puerta, qué hacer con ellos abiertos. */
  then?: () => void;
  /** Acaba de forzarla: ya tiene la mano en la puerta. */
  primed?: boolean;
}
let ride: Ride | null = null;
const HANDLE_S = 0.32;
/** Rodeo más largo que se da por una puerta, y el tiempo que se le concede. */
const DETOUR_M = 14;
const WALK_UP_S = 7;
/** Al cerrar desde fuera, cuándo suelta la puerta. */
const SHUT_PUSH_S = 0.2;
const northward = { forward: new THREE.Vector3(0, 0, 1), right: new THREE.Vector3(1, 0, 0) };

/** Junto a la puerta `p` del coche: algo más cerca que donde se deja a quien baja. */
function rideFrom(car: Vehicle, spot: { x: number; z: number }, stage: Ride['stage']): Ride {
  const side = car.sideOf(spot.x, spot.z);
  const len = Math.hypot(car.x - spot.x, car.z - spot.z) || 1;
  // En el garaje o bajo un puente, el suelo es el del coche y no el de encima.
  const at = new THREE.Vector3(spot.x, from(car.y, () => world.groundAt(spot.x, spot.z)), spot.z);
  return { car, stage, t: 0, at, dx: (car.x - spot.x) / len, dz: (car.z - spot.z) / len, side, cx: car.x, cz: car.z, walker: new Walker() };
}

function cancelRide(): void {
  homeLife.drop();
  if (myBus) {
    buses.drop(myBus);
    player.reset(player.position.x, player.position.z, from(myBus.y, () => world.groundAt(player.position.x, player.position.z)));
    myBus = null;
    seatIn = null;
    alighting = false;
  }
  if (nook) {
    const { car } = nook;
    nook = null;
    car.showHold(false);
    const at = wayBehind(car);
    player.reset(at.x, at.z, from(car.y, () => world.groundAt(at.x, at.z)));
  }
  if (!ride) return;
  ride.car.boarding = false;
  if (ride.stage === 'don' && ride.car instanceof Bike) ride.car.spare = true;
  if (ride.stage !== 'walk') player.reset(ride.at.x, ride.at.z, ride.at.y);
  ride = null;
}

/** ¿Es de otro y tiene el seguro echado? */
const lockedCar = (car: Vehicle): boolean => {
  const { stolen, forced } = careOf(car);
  return car.doored && !stolen && !forced && !traffic.driverOf(car) && (traffic.owned(car) || isStranger(car) || official(car.kind));
};

const standAt = new THREE.Vector3();
/** Dónde se planta: de donde llegó andando (0) a pegado a la puerta (1). */
function besideDoor({ car, at, side }: Ride, near: number): THREE.Vector3 {
  const s = side === 'right' ? -1 : 1;
  const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
  const across = (at.x - car.x) * cos - (at.z - car.z) * sin;
  const along = (at.x - car.x) * sin + (at.z - car.z) * cos;
  const x = across + (s * Math.min(Math.abs(across), 1.2) - across) * near;
  const z = along + (-0.32 - along) * near;
  return standAt.set(car.x + x * cos + z * sin, at.y, car.z - x * sin + z * cos);
}

const handAt = { Left: new THREE.Vector3(), Right: new THREE.Vector3() };
/** La mano del lado del capó va a la puerta. */
const doorHand = (right: boolean): 'Left' | 'Right' => (right ? 'Right' : 'Left');

/** La mano en el tirador, siguiéndolo mientras la hoja gira. */
function workDoor(r: Ride, { pose, near, grip }: DoorWork, dt: number): void {
  const right = r.side === 'right';
  const hand = doorHand(right);
  player.workDoor(besideDoor(r, near), r.dx, r.dz, pose, { [hand]: r.car.handleAt(right, false, handAt[hand]) }, grip, dt);
}

/** Rompe la luna del coche, mete la mano y quita el pestillo. */
function breakIn(r: Ride, dt: number): void {
  const { car, t } = r;
  const right = r.side === 'right';
  const passed = (at: number): boolean => t >= at && t - dt < at;
  const work = breakWork(t, right ? -1 : 1);
  const hand = doorHand(right);
  const at = car.besideDoor(right, work.spot, handAt[hand]);
  player.workDoor(besideDoor(r, work.near), r.dx, r.dz, work.pose, { [hand]: at }, work.grip, dt, work.tool);
  BLOWS.forEach((blow, i) => {
    if (!passed(blow)) return;
    const wear = wearOf(car);
    if (!wear || wear.paneless(right)) return;
    const gone = wear.knock(right, at);
    hitNormal.set(-r.dx, 0.15, -r.dz);
    fx.shatter(at, hitNormal, gone ? 46 : 8);
    sound.play('hitGlass', car, { gain: gone ? 0.75 : 0.45, rate: gone ? 0.9 : 1.25 });
    if (i === 0 && !gone) return;
    if (alarmed(car.kind)) car.alarm = ALARM_S;
  });
  if (passed(UNLOCK_S)) {
    careOf(car).forced = true;
    sound.play('doorOpen', car, { gain: 0.3, rate: 1.5 });
  }
}

const GATE_FAR = [0.78, 0.95, 0.62] as const;
/** Una tapa deja arrimarse; una puerta de lado o una trampilla barren más sitio. */
const TRUNK_FAR = { up: [0.62, 0.78, 0.5], deck: [0.55, 0.7, 0.45], winged: [0.55, 0.7, 0.45], hood: [0.4, 0.55, 0.3], side: [1, 1.15, 0.9], drop: [0.95, 1.1, 0.85] } as const;
/** Va hasta los portones, los abre con las dos manos y hace lo que toque. */
function openGate(car: Vehicle, then: () => void): void {
  const free = (car.trunk ? TRUNK_FAR[car.trunk.style] : GATE_FAR).map((far) => car.behind(far)).find((at) => from(car.y, () => !footWorld.collide(at.x, at.z, 0.24, 0)));
  if (!free) {
    notify(car.trunk ? 'No hay sitio para abrir el maletero.' : 'No hay sitio para abrir los portones.', 2000);
    return;
  }
  reload = null;
  player.hold.cancelReload();
  car.boarding = true;
  ride = { ...rideFrom(car, free, 'walk'), then };
}

/** Empuja los portones desde fuera; `wait` los deja abiertos un rato antes. */
function closeGate(car: Vehicle, wait = 0): void {
  if (ride || nook || vehicle.occupied || car.wrecked || downFor >= 0 || player.fallen || !(car.atBack(player.position.x, player.position.z) || car.atTrunk(player.position.x, player.position.z))) return;
  bootHands.settle();
  ride = { ...rideFrom(car, player.position, 'gateShut'), t: -wait };
}

function workGate(r: Ride, { pose, near, grip }: DoorWork, dt: number): void {
  for (const side of ['Left', 'Right'] as const) r.car.backGrip(side === 'Right', handAt[side]);
  standAt.copy(r.at).addScaledVector(gateWay.set(r.dx, 0, r.dz), near * 0.2);
  player.workDoor(standAt, r.dx, r.dz, pose, handAt, grip, dt);
}
const gateWay = new THREE.Vector3();

const bootHands = new Rummage(scene);
/** Dónde tiene los pies ante el maletero, y hacia dónde mira. */
const footing = { at: new THREE.Vector3(), dx: 0, dz: -1 };
/** Las manos a la tapa, que va con ellas. */
function workTrunk(r: Ride, work: TrunkWork, dt: number): void {
  for (const side of ['Left', 'Right'] as const) r.car.backGrip(side === 'Right', bootHands.grips[side]);
  r.car.leadLid(work.level);
  bootHands.ease(work.pose, work.near, work.sink, work.hands, dt);
  standAtTrunk(r.at, r.dx, r.dz, dt);
}
function standAtTrunk(at: THREE.Vector3, dx: number, dz: number, dt: number): void {
  standAt.copy(at).addScaledVector(gateWay.set(dx, 0, dz), bootHands.near * 0.2);
  standAt.y -= bootHands.sink;
  player.workDoor(standAt, dx, dz, bootHands.pose, bootHands.grips, bootHands.weight, dt);
}
const bootFloor = { Left: new THREE.Vector3(), Right: new THREE.Vector3() };
/** Con la tapa arriba: mira lo que hay, y mete o saca lo que se elija. */
function updateRummage(car: Vehicle, dt: number): void {
  car.bottom(0.15, bootFloor.Left);
  car.bottom(-0.15, bootFloor.Right);
  bootHands.step(dt, footing.at, Math.atan2(-footing.dx, -footing.dz), bootFloor);
  standAtTrunk(footing.at, footing.dx, footing.dz, dt);
}
/** Lo que pasa por las manos. Lo de dentro cambia cuando llegan al fondo; en una furgoneta, sin más. */
function handOver(car: Vehicle, way: 'store' | 'take', item: { id: string; category: string }): void {
  if (!car.trunk || cargoOpen !== car || nook) dressTrunk(car);
  else bootHands.carry(way, parcel(item.id, item.category === 'weapon'), () => dressTrunk(car));
}

function takeCar(car: Vehicle): void {
  // Sacar a un muerto no es atacar a nadie: cuenta como llevarse un coche.
  const stolen = traffic.driverOf(car)?.alive === true;
  const police = isPolice(car.kind);
  // Contado como ocupado: así el propio coche no tapa la vista a los testigos.
  car.occupied = true;
  const again = careOf(car).stolen && !stolen;
  if (police && !again) commit(stolen ? 'police_assault' : 'theft', car.x, car.z, 20);
  else if (!again && (stolen || traffic.owned(car) || isStranger(car) || car.kind === 'ambulancia')) commit('theft', car.x, car.z, 16);
  car.occupied = false;
  if (stolen || official(car.kind) || traffic.owned(car) || isStranger(car)) careOf(car).stolen = true;
  if (!stolen) crowd.carHarmed(car, 'taken', presence);
}

const moving = (): boolean => (['forward', 'back', 'left', 'right', 'jump'] as const).some((action) => pressed(action));

/** Lo primero ante una moto: ponerla de pie y, si no va con prisa, el casco. */
function readyBike(bike: Bike): 'lift' | 'don' | 'open' {
  if (bike.fallen) return 'lift';
  // El que dejó en el suelo, si lo tiene a mano.
  if (!bike.spare && castoff && ride && castoff.position.distanceTo(ride.at) < 1.1) {
    Object.assign(bike, { spare: true, tossed: castoff.position.clone() });
    castoff.removeFromParent();
    castoff = null;
  }
  return bike.spare && !player.helmeted && !traffic.driverOf(bike) && crime.wantedLevel < 1 ? 'don' : 'open';
}

/** La levanta por el manillar y el asiento, y se va arrimando con ella. */
function liftBike(r: Ride, bike: Bike, dt: number): void {
  const work = liftWork(r.t);
  const side = bike.fallen;
  bike.heave(work.up);
  // De cara a la moto y mirando a su costado, el manillar cae a una mano o a la otra.
  const front = side > 0 ? 'Right' : 'Left';
  bike.liftGrip(false, handAt[front]);
  bike.liftGrip(true, handAt[front === 'Left' ? 'Right' : 'Left']);
  const [sin, cos] = [Math.sin(bike.heading), Math.cos(bike.heading)];
  const across = (r.at.x - bike.x) * cos - (r.at.z - bike.z) * sin;
  const along = (r.at.x - bike.x) * sin + (r.at.z - bike.z) * cos;
  const x = across + (Math.sign(across) * Math.min(Math.abs(across), 0.66) - across) * work.up;
  standAt.set(bike.x + x * cos + along * sin, r.at.y, bike.z - x * sin + along * cos);
  player.liftBike(standAt, -Math.sign(across) * cos, Math.sign(across) * sin, work, handAt, dt);
  if (r.t < LIFT_S) return;
  r.at.copy(standAt);
}

/** Tras una caída o una carrera, al quedarse quieto se quita el casco y lo deja en el suelo. */
let idleHelmet = 0;
const CASTOFF_S = 1.6;
let castoff: THREE.Object3D | null = null;
/** `true` mientras tiene las manos ocupadas con él. */
function shedHelmet(dt: number, still: boolean): boolean {
  if (!player.helmeted && idleHelmet < CASTOFF_S) {
    idleHelmet = 0;
    return false;
  }
  const left = DON_S - (idleHelmet - CASTOFF_S);
  if (!still) {
    if (idleHelmet > CASTOFF_S) {
      const { x, y, z } = player.position;
      if (left <= CAP_S) dropHelmet();
      player.reset(x, z, y, left <= CAP_S);
    }
    idleHelmet = 0;
    return false;
  }
  idleHelmet += dt;
  if (idleHelmet < CASTOFF_S) return false;
  const [dx, dz] = [-Math.sin(player.heading), -Math.cos(player.heading)];
  player.workHelmet(player.position, dx, dz, Math.max(0, left), player.helmetTone, floorHelmet, dt, true);
  if (left > 0) return true;
  dropHelmet();
  player.reset(player.position.x, player.position.z, player.position.y);
  idleHelmet = 0;
  return false;
}

/** En el suelo, delante de los pies. */
function floorHelmet(at: THREE.Vector3, turned: THREE.Quaternion): void {
  turned.setFromAxisAngle(UPWARD, player.heading);
  at.set(player.position.x - Math.sin(player.heading) * 0.5, player.position.y - 0.01, player.position.z - Math.cos(player.heading) * 0.5);
}

/** Lejos de su moto, el casco que se dejó por ahí vuelve a estar en ella. */
function returnHelmets(): void {
  if (player.helmeted) return;
  for (const { car } of ownCars) {
    if (!(car instanceof Bike) || car.spare || car.occupied || Math.hypot(car.x - player.position.x, car.z - player.position.z) < 60) continue;
    car.spare = true;
    castoff?.removeFromParent();
    castoff = null;
  }
}

function dropHelmet(): void {
  castoff?.removeFromParent();
  castoff = helmetFor(scene, player.helmetTone);
  castoff.visible = true;
  floorHelmet(castoff.position, castoff.quaternion);
}

function updateRide(dt: number): void {
  if (!ride) return;
  const { car, at, dx, dz, side } = ride;
  ride.t += dt;
  if (ride.stage !== 'out' && ride.stage !== 'shut' && ride.stage !== 'gateShut' && ride.stage !== 'doff') {
    traffic.detain(car);
    if (car instanceof Bus) car.held = 0.4;
    if (car.wrecked || car.fuse >= 0 || downFor >= 0) {
      cancelRide();
      return;
    }
  }
  if (ride.stage === 'walk') {
    // Va solo hasta la puerta; si se toca el movimiento, lo deja.
    const away = Math.hypot(at.x - player.position.x, at.z - player.position.z);
    if (Math.abs(car.speed) < 0.1) {
      // El coche aún rodaba al ir a por él: la puerta ya no está donde estaba.
      const checks = Math.hypot(car.x - ride.cx, car.z - ride.cz) > 0.05 || Math.floor(ride.t * 2) !== Math.floor((ride.t - dt) * 2);
      const door = ride.then || !checks ? null : car.doorway(traffic.around(car), false, handy);
      if (door && Math.hypot(door.x - at.x, door.z - at.z) > 0.25) Object.assign(ride, { ...rideFrom(car, door, 'walk'), t: ride.t, walker: ride.walker });
    }
    const late = ride.t > WALK_UP_S;
    if (moving() || (late && away > 0.9)) {
      if (late && !moving()) notify('Desde aquí no se llega a la puerta.', 2000);
      cancelRide();
      return;
    }
    if (away < 0.3 || (away < 0.9 && (late || ride.walker.lost))) {
      if (Math.abs(car.speed) > 0.1) {
        player.update(dt, { x: 0, z: 0, run: false }, northward, strollWorld);
        return;
      }
      ride.at.set(player.position.x, player.position.y, player.position.z);
      ride.stage = ride.then ? 'gate' : side && lockedCar(car) ? 'break' : car instanceof Bike ? readyBike(car) : 'open';
      // Con la luna ya rota solo queda meter la mano.
      if (ride.stage === 'gate' && car.trunk) {
        bootHands.reset();
        player.blend(0.18);
      }
      ride.t = ride.stage === 'break' && wearOf(car)?.paneless(side === 'right') ? REACH_IN_S : 0;
      return;
    }
    const next = away < 0.8 ? at : ride.walker.next(paths, player.position, at, dt) ?? at;
    const gx = next.x - player.position.x;
    const gz = next.z - player.position.z;
    const len = Math.hypot(gx, gz) || 1;
    player.update(dt, { x: gx / len, z: gz / len, run: away > 2.2, speedScale: away < 0.8 ? 0.7 : 1 }, northward, strollWorld);
  } else if (ride.stage === 'lift' && car instanceof Bike) {
    if (moving()) {
      cancelRide();
      return;
    }
    liftBike(ride, car, dt);
    if (ride.t < LIFT_S) return;
    car.raise();
    Object.assign(ride, { stage: readyBike(car), t: 0 });
  } else if (ride.stage === 'don' && car instanceof Bike) {
    if (moving()) {
      cancelRide();
      return;
    }
    // El golpe sordo al encajar y el chasquido del cierre.
    for (const [when, name, rate] of [[1.2, 'doorShut', 1.7], [1.5, 'empty', 1.3]] as const) if (ride.t >= when && ride.t - dt < when) sound.play(name, car, { gain: 0.14, rate });
    car.spare = false;
    // Si salió rodando al caerse la moto, se agacha a por él.
    const [hx, hz] = car.tossed ? [car.tossed.x - at.x, car.tossed.z - at.z] : [dx, dz];
    player.workHelmet(at, hx, hz, ride.t, car.tone, (spot, turned) => car.helmetRest(spot, turned), dt, car.tossed !== null);
    if (ride.t < DON_S) return;
    car.tossed = null;
    Object.assign(ride, { stage: 'open', t: 0 });
  } else if (ride.stage === 'doff' && car instanceof Bike) {
    // Si echa a andar antes de sacárselo, se queda con él puesto.
    const left = DON_S - ride.t;
    const off = left <= CAP_S;
    if (left > 0 && !moving() && downFor < 0 && !car.wrecked && !car.fallen) {
      player.workHelmet(at, dx, dz, left, car.tone, (spot, turned) => car.helmetRest(spot, turned), dt);
      return;
    }
    if (off) car.spare = true;
    if (downFor < 0) player.reset(at.x, at.z, at.y, off);
    ride = null;
  } else if (ride.stage === 'break') {
    breakIn(ride, dt);
    if (ride.t < BREAK_S) return;
    ride.primed = true;
    ride.stage = 'open';
    ride.t = 0;
  } else if (ride.stage === 'gate' && car.trunk) {
    const way = lidMove(car.trunk.style);
    if (ride.t >= UNLATCH_S && ride.t - dt < UNLATCH_S) sound.play('doorOpen', car, { gain: 0.5, rate: 0.85 });
    if (ride.t - dt <= 0) {
      for (const right of [false, true]) car.backGrip(right, bootHands.grips[right ? 'Right' : 'Left']);
      if (way === 'lift') bootHands.measure(at);
      else bootHands.close = 1;
    }
    workTrunk(ride, trunkOpen(way, ride.t, bootHands.close), dt);
    if (ride.t < TRUNK_OPEN_S[way]) return;
    const { then } = ride;
    car.openBack(0.4);
    car.boarding = false;
    footing.at.copy(at);
    Object.assign(footing, { dx, dz });
    ride = null;
    then?.();
  } else if (ride.stage === 'gateShut' && car.trunk) {
    const way = lidMove(car.trunk.style);
    if (downFor >= 0 || car.wrecked || ride.t >= TRUNK_SHUT_S[way]) {
      car.shutBack();
      if (downFor < 0) {
        player.reset(at.x, at.z, at.y);
        player.blend(0.2);
      }
      ride = null;
      return;
    }
    workTrunk(ride, trunkShut(way, Math.max(0, ride.t), bootHands.close), dt);
  } else if (ride.stage === 'gate') {
    if (ride.t >= LATCH_S && ride.t - dt < LATCH_S) sound.play('doorOpen', car, { gain: 0.5, rate: 0.85 });
    if (ride.t >= LATCH_S) car.openBack(0.35);
    workGate(ride, gateWork(ride.t), dt);
    if (ride.t < GATE_S) return;
    const { then } = ride;
    car.boarding = false;
    player.reset(at.x, at.z, at.y);
    ride = null;
    then?.();
  } else if (ride.stage === 'gateShut') {
    if (ride.t < GATE_PUSH_S) car.openBack(0.05);
    else if (ride.t - dt < GATE_PUSH_S) car.shutBack();
    if (downFor >= 0 || ride.t >= GATE_SHUT_S || car.wrecked) {
      if (downFor < 0) player.reset(at.x, at.z, at.y);
      ride = null;
      return;
    }
    workGate(ride, gateShutWork(Math.max(0, ride.t)), dt);
  } else if (ride.stage === 'open') {
    // Autobuses y motos no tienen puerta de la que tirar.
    const doored = side !== null && car.doored;
    if (doored) {
      if (ride.t >= LATCH_S && ride.t - dt < LATCH_S) {
        car.openDoor(side === 'right', OPEN_S - LATCH_S + BOARD_S * 0.66);
        sound.play('doorOpen', car, { gain: 0.5 });
      }
      workDoor(ride, openWork(ride.t, side === 'right' ? -1 : 1, ride.primed), dt);
    } else {
      if (ride.t - dt <= 0) {
        if (car instanceof Bike) car.raise();
        else sound.play('doorOpen', car, { gain: 0.5 });
      }
      player.reachDoor(dx, dz, ride.t / (HANDLE_S * 1.6), dt);
    }
    if (ride.t < (doored ? OPEN_S : HANDLE_S)) return;
    ride.t = 0;
    const victim = traffic.driverOf(car);
    takeCar(car);
    if (victim) {
      if (!traffic.evict(car, true)) {
        cancelRide();
        return;
      }
      if (car instanceof Bus) {
        const inside = car.riders.length;
        buses.seize(car);
        if (inside > 0) notify(`Van ${inside} dentro. Con las puertas abiertas saldrán corriendo.`, 4200);
      }
      car.speed = 0;
      if (side) car.openDoor(side === 'right', HAUL_S + BOARD_S * 0.66);
      sound.play('whoosh', car, { gain: 0.4, reach: 14 });
      sound.play('fall', car, { gain: 0.45, delay: HAUL_S + 0.25, reach: 16 });
      ride.stage = 'haul';
    } else ride.stage = 'in';
  } else if (ride.stage === 'haul') {
    player.reachDoor(dx, dz, ride.t / HAUL_S, dt, side === 'right' ? -1 : 1);
    if (ride.t < HAUL_S) return;
    ride.stage = 'in';
    ride.t = 0;
  } else if (ride.stage === 'in') {
    const p = ride.t / BOARD_S;
    if (p < 1) {
      player.climb(car, at, dx, dz, p, side && car.doored ? car.handleAt(side === 'right', true, handAt.Left) : undefined);
      return;
    }
    car.boarding = false;
    car.speed = 0;
    car.occupied = true;
    vehicle = car;
    player.position.set(car.x, car.y, car.z);
    if (car instanceof Bus) sound.play('doorShut', car, { gain: 0.6 });
    ride = null;
  } else if (ride.stage === 'out') {
    // Con el coche ardiendo se sale más deprisa.
    const p = 1 + PUSH - ride.t / (BOARD_S * (car.fuse >= 0 ? 0.6 : 1));
    if (p > 0) {
      player.climb(car, at, -dx, -dz, p);
      return;
    }
    player.reset(at.x, at.z, at.y, !car.model.bike);
    if (side && !car.model.bike && car.fuse < 0) Object.assign(ride, { stage: 'shut', t: 0 });
    else if (car instanceof Bike && !car.spare && player.helmeted && car.fuse < 0 && crime.wantedLevel < 1) Object.assign(ride, { stage: 'doff', t: 0 });
    else ride = null;
  } else {
    // Se vuelve lo justo para empujar la puerta; si se echa a andar, se cierra sola.
    const leaves = moving();
    if (ride.t < SHUT_PUSH_S && !leaves) car.openDoor(side === 'right', 0.05);
    if (ride.t >= SHUT_S || leaves || downFor >= 0) {
      if (downFor < 0) player.reset(at.x, at.z, at.y);
      ride = null;
      return;
    }
    workDoor(ride, shutWork(ride.t, side === 'right' ? -1 : 1), dt);
  }
}

// ------------------------------------------------- la caja de las furgonetas

/** Furgoneta cuyos portones se tienen delante. */
function vanAtHand(px: number, pz: number): Vehicle | null {
  if (player.floor !== 0 || vehicle.occupied) return null;
  return fleet.find((car) => car.atBack(px, pz) && !car.wrecked && car.fuse < 0 && Math.abs(car.speed) < 2.5 && Math.abs(car.y - player.position.y) < STOREY_M && !(job?.done && car === job.car)) ?? null;
}

/** Hueco para salir por detrás o, si hay algo pegado, por una puerta. */
function wayBehind(car: Vehicle): { x: number; z: number } {
  const free = (at: { x: number; z: number }): boolean => from(car.y, () => !footWorld.collide(at.x, at.z, 0.24, 0));
  return [0.78, 0.6, 0.95].map((far) => car.behind(far)).find(free) ?? car.doorway(footWorld) ?? car.behind(0.6);
}

function enterNook(car: Vehicle): void {
  reload = null;
  player.hold.cancelReload();
  const [sin, cos] = [Math.sin(car.heading), Math.cos(car.heading)];
  const [dx, dz] = [player.position.x - car.x, player.position.z - car.z];
  nook = { car, p: 0, way: 1, from: { x: dx * cos - dz * sin, z: dx * sin + dz * cos }, seen: spotted, wait: 0 };
  // Los junta desde dentro.
  car.openBack(CLIMB_S * 0.8);
}

function leaveNook(): void {
  if (!nook || nook.p < 1) return;
  const { car } = nook;
  if (Math.abs(car.speed) > 3 && car.fuse < 0) {
    notify('Va demasiado deprisa para saltar.', 1800);
    return;
  }
  nook.way = -1;
  nook.wait = 0.35;
  nook.from = { x: 0, z: car.model.hold!.rear - 0.78 };
  car.openBack(CLIMB_S + 1);
  sound.play('doorOpen', car, { gain: 0.5, rate: 0.85 });
}

function updateNook(dt: number): void {
  if (!nook) return;
  const { car, way } = nook;
  if (car.wrecked || downFor >= 0) {
    cancelRide();
    return;
  }
  if (nook.p < 1 || way < 0) traffic.detain(car);
  if (spotted && nook.p < 0.9) nook.seen = true;
  // Una vez dentro y sin nadie a la vista, vuelve a ser un escondite.
  else if (crime.wantedLevel === 0) nook.seen = false;
  // Antes de saltar, los portones ya van abiertos.
  if (way < 0 && nook.wait > 0) nook.wait -= dt;
  else nook.p = Math.max(0, Math.min(1, nook.p + (way * dt) / CLIMB_S));
  if (way < 0 && nook.p === 0) {
    cancelRide();
    closeGate(car);
    return;
  }
  const hold = car.model.hold!;
  const at = berthAt(hold, seatsOf(hold).length - 1, nook.p, nook.from);
  player.travel(car.root, way < 0 && !at.sit ? { ...at, yaw: Math.PI } : at, car.y, dt);
}

/** Al que se lleva delante, para dentro. */
function shoveIn(car: Vehicle): void {
  if (cargo.freeSeat(car) < 0) {
    notify('Ahí detrás no cabe nadie más.', 2000);
    closeGate(car);
    return;
  }
  const who = crowd.handOver();
  if (!who) {
    closeGate(car);
    return;
  }
  cargo.shut(car, who);
  player.attack(0.4);
  closeGate(car, 0.7);
  commit('kidnap', car.x, car.z, 14);
  notify(`${lifeName(who)} va detrás. Si dejas la furgoneta sola, se escapará.`, 3800);
}

const lifeName = (a: NpcAgent): string => personOf(a.who ?? a.id).name;

/** Abre y deja salir a alguien, que echa a correr. */
function setFree(car: Vehicle, who: NpcAgent, slot = 0): void {
  if (!cargo.free(car, who, slot)) return;
  if (!who.alive) {
    npcs.adopt(who);
    return;
  }
  crowd.freed(who, player.position.x, player.position.z);
}

/** Tecla de llevarse a alguien; con las manos libres, abre la carga de la furgoneta. */
function grab(): void {
  if (creative.flying || dialogOpen() || downFor >= 0 || vehicle.occupied || ride || myBus || player.tied) return;
  if (homes.here) {
    if (homes.busy) return;
    if (homes.mine) decorating.start();
    else homes.offer();
    return;
  }
  if (nook) {
    if (nook.p === 1) openCargo(nook.car);
    return;
  }
  const { x, z } = player.position;
  if (crowd.held) {
    crowd.letGo();
    return;
  }
  // Quien está con las manos en alto va antes que la furgoneta.
  const who = crowd.seize(presence);
  if (!who) {
    const van = vanAtHand(x, z);
    if (van) openGate(van, () => openCargo(van));
    return;
  }
  player.attack(0.35);
  commit('kidnap', x, z, 14);
  crowd.violence(x, z, 12, who);
  notify('Irá delante de ti. Acércate a los portones de una furgoneta.', 3200);
}

/** Lo que se guarda y lo que se saca de la caja. */
function openCargo(car: Vehicle, focus?: string): void {
  releaseInput();
  // Los portones no se cierran con las manos dentro.
  cargoOpen = car;
  const euros = (n: number): string => `${n.toLocaleString('es-ES')} €`;
  const leave = (): void => {
    cargoOpen = null;
    closeGate(car);
  };
  const desk = trunkDesk(car, leave);
  const gauged = (): string => gunGauge(car.kind, cargo.of(car)?.slots ?? []);
  if (car.trunk) {
    shopUi.show(trunkScreen(carName(car), desk, gauged, () => wallet.balance, leave), focus);
    return;
  }
  shopUi.show({
    name: carName(car), line: 'La parte de atrás.', money: () => wallet.balance,
    onClose: leave,
    tabs: [
      {
        title: 'Dentro', empty: 'No hay nada. Cambia de sección para guardar algo.', brief: gauged,
        offers() {
          const load = cargo.of(car);
          if (!load) return [];
          return [
            ...load.people.map(({ agent }, i): Offer => ({
              id: `gente-${agent.id}`, name: lifeName(agent), image: thumbs.get('person'), price: 0, tag: '', verb: 'Soltar', text: agent.alive ? 'Quiere irse a su casa. En cuanto salga irá a contarlo.' : 'Ya no se mueve.',
              run() {
                setFree(car, agent, i);
                return 'Ha salido corriendo.';
              },
            })),
            ...takeOffers(desk),
            ...(load.goods.length > 0 ? [{ id: 'botin', name: `${load.goods.length} objetos`, image: thumbs.get('loot'), price: 0, tag: '', verb: 'Coger', text: `${load.goods.map((g) => g.name).join(', ')}.`, run() { for (const g of cargo.unpile(car)) swag.add(g); return 'Los llevas encima.'; } }] : []),
            ...(load.cash > 0 ? [{ id: 'fajos', name: 'Dinero', image: thumbs.get('cash'), price: 0, tag: euros(load.cash), verb: 'Coger', text: 'Fajos debajo del poyete.', run() { wallet.earn(cargo.cashOut(car)); return 'De vuelta al bolsillo.'; } }] : []),
          ];
        },
      },
      {
        title: 'Guardar', empty: 'No llevas nada que guardar.',
        offers: () => [
          ...storeOffers(desk),
          ...(swag.items.length > 0 ? [{ id: 'guarda-botin', name: `${swag.items.length} objetos`, image: thumbs.get('loot'), price: 0, tag: '', verb: 'Guardar', text: `${swag.items.map((g) => g.name).join(', ')}.`, run() { cargo.pile(car, swag.empty()); return 'Guardado.'; } }] : []),
          ...[100, 1000, 10000].filter((n) => wallet.canAfford(n)).map((n): Offer => ({
            id: `guarda-${n}`, name: euros(n), image: thumbs.get('cash'), price: 0, tag: '', verb: 'Guardar', text: 'Efectivo, debajo del poyete.',
            run() {
              wallet.spend(n);
              cargo.bank(car, n);
              return 'Guardado.';
            },
          })),
        ],
      },
    ],
  }, focus);
}
let cargoOpen: Vehicle | null = null;
const carName = (car: Vehicle): string => `${CAR_MODELS[car.kind].name.charAt(0).toUpperCase()}${CAR_MODELS[car.kind].name.slice(1)}`;

/** Lo que se ve al abrir el maletero. */
function dressTrunk(car: Vehicle): void {
  const slots = cargo.of(car)?.slots ?? [];
  car.loadTrunk(slots.filter((s) => s.item.category === 'weapon').map((s) => s.item.id), slots.filter((s) => s.item.category !== 'weapon').length);
}

/** Pasar armas y munición entre lo que se lleva encima y un coche. */
function trunkDesk(car: Vehicle, leave: () => void): TrunkDesk {
  const full = (): string => `${gauge(car.kind, cargo.of(car)?.slots ?? [])}.`;
  return {
    stored: () => cargo.of(car)?.slots ?? [], carried: () => inventory.items(),
    space: (item) => cargo.room(car, item), pocket: (item) => inventory.room(item), has: (id) => inventory.count(id) > 0, image: (id) => goodPicture(id) || thumbs.get(id),
    lies: (item) => `${item.category === 'weapon' ? 'Bien envuelta en una manta.' : car.trunk ? 'En su caja, al fondo.' : 'Cajas apiladas contra el mamparo.'} ${full()}`,
    note: () => `Se queda en este vehículo. ${full()}`,
    store(id, most) {
      const before = inventory.count(id);
      const item = inventory.items().find((s) => s.item.id === id)?.item;
      arsenal.pack(inventory, id);
      if (!cargo.put(car, inventory, id, most)) return 'No cabe.';
      arsenal.prune(inventory);
      syncEquippedWeapon();
      if (item) handOver(car, 'store', item);
      const left = inventory.count(id);
      return left > 0 && most === Infinity ? `Guardas ${before - left}; el resto no cabe.` : 'Guardado.';
    },
    take(slot, most, focus) {
      const weapon = weaponById(slot.item.id);
      const take = (): string => {
        const before = slot.qty;
        const { item } = slot;
        if (!cargo.take(car, inventory, cargo.of(car)?.slots.indexOf(slot) ?? -1, most)) return 'No te cabe.';
        if (weapon) arsenal.unpack(inventory, weapon.id);
        handOver(car, 'take', item);
        return slot.qty > 0 && slot.item.stackable && most === Infinity ? `Coges ${before - slot.qty}; el resto no te cabe.` : 'Lo llevas encima.';
      };
      if (!weapon || rivals(inventory, arsenal, weapon).length === 0) return take();
      makeRoom(weapon, take, () => openCargo(car, focus), leave, car);
      return '';
    },
  };
}

/** Un coche del que se tienen las llaves: propio, o ya robado. Ni el del encargo ni el que se está probando. */
const holdsKeys = (car: Vehicle): boolean => (ownCars.some((o) => o.car === car) || careOf(car).stolen) && car !== job?.car && car !== trial?.car;
const openable = (car: Vehicle): boolean => car.trunk !== null && !car.occupied && !car.boarding && !car.wrecked && car.fuse < 0 && Math.abs(car.speed) < 0.3 && !traffic.driverOf(car) && holdsKeys(car);

/** Maletero que se tiene delante. */
function trunkAtHand(px: number, pz: number): Vehicle | null {
  if (player.floor !== 0 || vehicle.occupied) return null;
  return fleet.find((car) => car.atTrunk(px, pz) && Math.abs(car.y - player.position.y) < STOREY_M && openable(car)) ?? null;
}

function openTrunk(car: Vehicle): void {
  dressTrunk(car);
  openGate(car, () => openCargo(car));
}

/** A esa distancia se baja un momento a dejar el arma que sobra. */
const TRUNK_M = 30;
/** El más cercano de los suyos donde cabe un arma más. */
function trunkFor(weapon: WeaponDef): Vehicle | null {
  const far = (car: Vehicle): number => Math.hypot(car.x - player.position.x, car.z - player.position.z);
  return fleet.filter((car) => far(car) < TRUNK_M && openable(car) && cargo.room(car, weapon) > 0).sort((a, b) => far(a) - far(b))[0] ?? null;
}

const impound = new Impound<Vehicle>();
let impoundIn = 0;
/** Coches ajenos con cosas dentro: no se reciclan, pero la grúa se lleva el más viejo si son demasiados. */
function updateImpound(dt: number): void {
  impoundIn -= dt;
  if (impoundIn > 0) return;
  impoundIn = 1;
  const held = cargo.holding().filter((car) => !ownCars.some((o) => o.car === car));
  // A un patrulla abandonado tampoco lo recoge nadie mientras guarde algo.
  for (const car of held) {
    const t = traffic.of(car);
    if (t && !t.driver) t.left = 0;
  }
  const { warn, tow } = impound.update(1, held, (car) => !car.occupied && !car.boarding && cargoOpen !== car && nook?.car !== car && unseen(car.x, car.z));
  if (warn) apps.receive('Grúa municipal', `${carName(warn)}, abandonado en ${streetOf(warn)}. Lo retiramos en ${TOW_S / 60} minutos con lo que tenga dentro.`);
  if (!tow) return;
  const load = cargo.of(tow);
  apps.receive('Grúa municipal', `Retirado de ${streetOf(tow)}: ${CAR_MODELS[tow.kind].name}. Lo que llevaba se ha destruido: ${loadText(load)}.`);
  cargo.wreck(tow);
  const t = traffic.of(tow);
  if (t) traffic.retire(t);
}
const loadText = (load: ReturnType<typeof cargo.of>): string => (load ? inventoryText(load.slots, [...(load.goods.length > 0 ? ['lo robado'] : []), ...(load.cash > 0 ? [`${load.cash.toLocaleString('es-ES')} €`] : [])]) : '');
/** Furgonetas que se ven sin techo desde arriba. */
let bared: Vehicle | null = null;
const crates = new Map<Vehicle, THREE.Group>();

/** Cajas de cartón al fondo, tantas como cosas haya. */
function stackCrates(car: Vehicle, count: number): void {
  const had = crates.get(car);
  if ((had?.children.length ?? 0) === count) return;
  had?.removeFromParent();
  crates.delete(car);
  if (count === 0) return;
  const pile = new THREE.Group();
  for (let i = 0; i < count; i += 1) {
    const box = new THREE.Mesh(CRATE, i % 2 === 0 ? CARDBOARD : CARDBOARD_DARK);
    const [floor, z] = car.model.hold ? [car.model.hold.floor, -0.93] : [car.trunk!.floor, car.trunk!.front - 0.2];
    box.position.set(((i % 3) - 1) * 0.3, floor + 0.12 + Math.floor(i / 3) * 0.25, z - (i % 2) * 0.03);
    box.rotation.y = (i * 0.7) % 0.3;
    box.receiveShadow = true;
    // Ni se abollan ni cuentan como piezas del coche.
    box.userData.lite = true;
    box.raycast = () => {};
    pile.add(box);
  }
  car.body.add(pile);
  crates.set(car, pile);
}
const CRATE = new THREE.BoxGeometry(0.28, 0.24, 0.24);
const CARDBOARD = new THREE.MeshStandardMaterial({ color: 0x9c7a50, roughness: 0.95 });
const CARDBOARD_DARK = new THREE.MeshStandardMaterial({ color: 0x826342, roughness: 0.95 });

function updateCargo(dt: number): void {
  if (cargoOpen) {
    if (cargoOpen.wrecked || cargoOpen.fuse >= 0) shopUi.close();
    else {
      // Desde dentro no hace falta abrirlos.
      if (!nook) cargoOpen.openBack(0.4);
      traffic.detain(cargoOpen);
    }
  }
  for (const car of cargo.update(dt, player.position)) {
    const names = cargo.peopleIn(car).map(lifeName);
    for (const a of cargo.peopleIn(car)) cargo.free(car, a);
    car.openBack(6);
    crime.report('kidnap', 1, car.x, car.z, performance.now() / 1000);
    raise(car);
    notify(`${names.join(' y ')} ${names.length > 1 ? 'se han escapado' : 'se ha escapado'} de la furgoneta. La policía ya lo sabe.`, 4800);
  }
  updateImpound(dt);
  for (const car of new Set([...crates.keys(), ...fleet.filter((c) => c.model.hold || c.trunk?.style === 'drop')])) stackCrates(car, cargo.crates(car));
  const bare = is3d() ? null : nook?.car ?? (cargoOpen?.trunk ? null : cargoOpen);
  if (bare !== bared) {
    bared?.showHold(false);
    bare?.showHold(true);
    bared = bare;
  }
}

function toggleVehicle(): void {
  if (ride) return;
  if (vehicle.occupied) {
    const exit = from(vehicle.y, () => vehicle.exit(footWorld));
    if (!exit) {
      if (Math.abs(vehicle.speed) < 0.35) notify(vehicle.model.bike ? 'No hay sitio para bajarse. Mueve un poco la moto.' : 'No hay sitio para abrir la puerta. Mueve un poco el coche.', 2200);
      return;
    }
    vehicle.speed = 0;
    ride = rideFrom(vehicle, exit, 'out');
    if (ride.side) vehicle.openDoor(ride.side === 'right', BOARD_S * (1 + PUSH) + 0.05);
    player.root.visible = true;
    if (!vehicle.model.bike) sound.play('doorOpen', vehicle, { gain: 0.5 });
    return;
  }
  const car = carAtHand(player.position.x, player.position.z);
  if (car) boardCar(car);
}

/** ¿Se llega andando hasta ahí sin dar un rodeo largo? */
function handy(to: { x: number; z: number }): boolean {
  const { x, z } = player.position;
  if (Math.hypot(to.x - x, to.z - z) < 1.2 || paths.straight(player.position, to)) return true;
  let [far, last] = [0, { x, z }];
  for (const p of paths.find(player.position, to) ?? [{ x: Infinity, z: 0 }]) {
    far += Math.hypot(p.x - last.x, p.z - last.z);
    last = p;
  }
  return far < DETOUR_M;
}

/** Va hasta la puerta de un coche y se sube. */
function boardCar(car: Vehicle): void {
  player.crouching = false;
  if (crowd.held) crowd.letGo();
  const door = car.doorway(traffic.around(car), false, handy);
  if (!door || (car.doored && !car.sideOf(door.x, door.z))) {
    notify(car.model.bike ? 'No hay sitio para subirse.' : 'No hay sitio para abrir la puerta.', 2000);
    return;
  }
  reload = null;
  player.hold.cancelReload();
  car.boarding = true;
  ride = rideFrom(car, door, 'walk');
}

// ------------------------------------------------------------------- móvil

const errands = new Errands();
const ledger = new Ledger();
const inbox = new Inbox();
wallet.onMove = (amount) => ledger.note(wallet.concept || shopUi.name || (amount > 0 ? 'Ingreso en efectivo' : 'Pago'), amount, cycle.label, performance.now() / 1000);
/** Paga algo dejando dicho qué es. */
function pay(amount: number, concept: string): boolean {
  wallet.concept = concept;
  const done = wallet.spend(amount);
  wallet.concept = '';
  return done;
}

const streetOf = (at: { x: number; z: number }): string => cityMap.streetAt(at.x, at.z) ?? 'Cáceres';

/** Hueco de aparcamiento libre cerca del jugador, mejor si no se ve aparecer nada en él. */
function dropBay(): Bay | null {
  const { x, z } = player.position;
  const away = (b: { x: number; z: number }): number => Math.hypot(b.x - x, b.z - z);
  const near = world.zone.parking.filter((b) => away(b) > 9 && !parked.holds(b) && !fleet.some((c) => Math.hypot(c.x - b.x, c.z - b.z) < 4.6)).sort((a, b) => away(a) - away(b));
  // Desde casa no se ve llegar: se deja en la plaza más cercana a la puerta.
  if (near[0] && away(near[0]) < 160) return homes.here ? near[0] : near.filter((b) => away(b) < 160).find((b) => unseen(b.x, b.z)) ?? near[0];
  // En las calles peatonales no hay plazas: se deja a un lado, en un sitio ancho por el que se pase andando.
  const clear = (x2: number, z2: number): boolean => !noRoom(x2, z2) && !strollWorld.collide(x2, z2, 2.4, 0) && !isRoad(world.surfaceAt(x2, z2)) && Math.abs(world.groundAt(x2, z2) - world.groundAt(x, z)) < 4
    && ![...fleet, ...npcs.agents.filter((a) => a.active)].some((o) => Math.hypot(o.x - x2, o.z - z2) < 4.6);
  let shown: Bay | null = null;
  for (let r = 12; r <= 72; r += 6) for (let i = 0; i < 16; i += 1) {
    const turn = (i / 16) * Math.PI * 2 + r;
    const at = { x: x + Math.cos(turn) * r, z: z + Math.sin(turn) * r, heading: turn };
    if (!clear(at.x, at.z)) continue;
    const path = wayfinder.nearestWalk(at);
    if (Math.hypot(path.x - at.x, path.z - at.z) > 9) continue;
    if (unseen(at.x, at.z)) return at;
    shown ??= at;
  }
  return shown ?? near[0] ?? null;
}

/** Coches y motos que se han pedido y aún no han llegado. */
const onTheWay: CarOnSale[] = [];
/** Los que están en un garaje suyo no cuentan. */
const roomForMore = (): string | null => (ownCars.filter((o) => o.lockup === undefined).length + onTheWay.length >= GARAGE_MAX ? 'No te caben más vehículos' : null);

function orderCar(sale: CarOnSale): void {
  orders.settle(sale);
  onTheWay.push(sale);
  const arrive = (): void => {
    const bay = dropBay();
    if (!bay) {
      errands.after(5, arrive);
      return;
    }
    onTheWay.splice(onTheWay.indexOf(sale), 1);
    deliver(sale, bay);
    mapScreen.aim(bay, sale.name);
    apps.receive('Al Volante', `${sale.name}: aparcado en ${streetOf(bay)}. Llaves puestas y depósito lleno. Te lo hemos marcado en el mapa.`);
  };
  errands.after(12, arrive);
}

/** El médico está avisado y pagado. */
let doctorComing = false;
function callDoctor(): void {
  doctorComing = true;
  errands.after(8, () => {
    doctorComing = false;
    if (downFor >= 0) return;
    health = MAX_HEALTH;
    apps.receive('Emergencias', 'Ya está usted atendido. Reposo y nada de carreras.');
  });
}

/** El mecánico acerca uno de los vehículos propios. */
const towing = new Set<Vehicle>();
/** Una casa con garaje trae el coche incluido; arreglarlo, no. */
const towFee = (broken: boolean): number => (homes.parks ? 0 : TOW_FEE) + (broken ? FIX_FEE : 0);
function bringOwn(index: number): string {
  const own = ownCars[index];
  if (!own) return 'Ese ya no está.';
  const { car, name } = own;
  if (car.occupied || car.boarding) return 'Vas subido en él.';
  if (towing.has(car)) return 'Ya está de camino.';
  const broken = car.wrecked || car.fuse >= 0;
  const fee = towFee(broken);
  if (fee > 0 && !pay(fee, `Mecánico · ${name}`)) return 'No te llega.';
  tow(own);
  return 'Fermín va para allá.';
}
function tow(own: OwnCar): void {
  const { car, name } = own;
  const broken = car.wrecked || car.fuse >= 0;
  towing.add(car);
  const arrive = (): void => {
    const bay = dropBay();
    if (!bay && !car.occupied) {
      errands.after(5, arrive);
      return;
    }
    towing.delete(car);
    // Se lo ha llevado él mientras tanto.
    if (!bay || car.occupied || !ownCars.some((o) => o.car === car)) return;
    if (broken) newCar(own);
    Object.assign(car, { x: bay.x, z: bay.z, heading: bay.heading, speed: 0 });
    car.settle(world);
    countFleet();
    shade.refresh();
    mapScreen.aim(bay, name);
    apps.receive('Fermín, el mecánico', `Tienes ${name} en ${streetOf(bay)}. ${broken ? 'Ha costado, pero anda.' : 'No le he tocado la radio.'}`);
  };
  errands.after(9, arrive);
}

/** Carrera de taxi: espera, funde a negro, monta el barrio de destino y aparece allí. */
let cab: { to: { x: number; z: number }; name: string; fare: number; metres: number; t: number; stage: 'wait' | 'out' | 'in' } | null = null;
let cabDark = 0;
const cabMetres = (to: { x: number; z: number }): number => Math.hypot(to.x - player.position.x, to.z - player.position.z) * 1.3;

function callCab(to: { x: number; z: number }, name: string): string {
  if (cab) return 'Ya hay un taxi de camino.';
  if (crime.wantedLevel >= 2) return 'Con la policía detrás no te cogen.';
  if (vehicle.occupied || carrier()) return 'Bájate primero.';
  if (creative.flying || player.floor > 0 || world.contains(player.position.x, player.position.z)) return 'Espera al taxi en la calle.';
  const metres = cabMetres(to);
  if (metres < 60) return 'Está ahí mismo. Andando llegas antes.';
  const fare = taxiFare(metres, cycle.hour);
  if (!wallet.canAfford(fare)) return 'No te llega para la carrera.';
  cab = { to, name, fare, metres, t: 0, stage: 'wait' };
  return `Taxi a ${name}: ${fare} €. Llega enseguida.`;
}

function updateCab(dt: number): void {
  if (!cab) return;
  cab.t += dt;
  if (cab.stage !== 'in' && (downFor >= 0 || vehicle.occupied || ride || carrier() || crime.wantedLevel >= 2)) {
    cab = null;
    cabDark = 0;
    notify('El taxi se ha ido sin ti.', 2600);
    return;
  }
  if (cab.stage === 'wait') {
    if (cab.t < 5) return;
    phone.close();
    sound.play('doorShut', null, { gain: 0.5 });
    Object.assign(cab, { stage: 'out', t: 0 });
  } else if (cab.stage === 'out') {
    cabDark = Math.min(1, cab.t / 0.7);
    if (cabDark < 1) return;
    const { to } = cab;
    if (!(world.prefetch(to.x, to.z, 13, 2) && world.outskirts(to.x, to.z, 13)) && cab.t < 5) return;
    if (appear(to)) {
      pay(cab.fare, `Taxi a ${cab.name}`);
      cycle.hour = (cycle.hour + (cab.metres / 1000) * 0.06) % 24;
      notify(`${cab.name}. ${cab.fare} € la carrera.`, 3000);
    } else notify('«Por ahí no se puede parar.»', 2600);
    sound.play('doorOpen', null, { gain: 0.5 });
    Object.assign(cab, { stage: 'in', t: 0 });
  } else {
    cabDark = Math.max(0, 1 - (cab.t - 0.25) / 0.7);
    if (cabDark === 0) cab = null;
  }
}

/** Locales del jugador: aquí solo se enchufan. */
const premises = new PremisesDesk(SITES, {
  world, wallet, inventory,
  show(spec) {
    releaseInput();
    shopUi.show(spec);
  },
  closed() {
    if (shopUi.open) shopUi.close();
    refreshHudNow();
  },
  tell: (from, text) => apps.receive(from, text),
  sound: (what) => sound.play(what === 'box' ? 'empty' : 'ping', null, { gain: 0.35 }),
  vanBlock: roomForMore,
  van: () => orderCar(CARS_ON_SALE.find((s) => s.id === 'furgoneta')!),
  searching: (site) => raids.inside(site),
  relit: () => shade.refresh(),
});

/** Las viviendas del jugador: dentro, lo de la calle queda muy abajo. */
let streetZoom: number | null = null;
const homeRoot = new THREE.Group();
scene.add(homeRoot);
shade.fixed.push(homeRoot);
const homes = new HomeDesk(new Flats<Outfit>(), {
  world, scene: homeRoot, wallet, at: () => ({ x: player.position.x, z: player.position.z }), relit: () => shade.refresh(), note: (text) => notify(text, 3600),
  place(x, z, heading) {
    if (homes.here) {
      arsenal.holster();
      syncEquippedWeapon();
    }
    // Una casa se mira de cerca; al salir, como se iba por la calle.
    if (homes.here) {
      streetZoom ??= iso.zoom;
      iso.setZoom(Math.min(iso.zoom, 15));
    } else if (streetZoom !== null) {
      iso.setZoom(streetZoom);
      streetZoom = null;
    }
    const y = world.groundAt(x, z);
    player.reset(x, z, y);
    player.turnTo(Math.sin(heading), Math.cos(heading));
    iso.snapTo(new THREE.Vector3(x, y + 1, z));
    if (is3d()) view.face(heading);
  },
  compile: (o) => Promise.all([renderer.compileAsync(o, activeCamera(), scene), ...shadowDoubles(o).map((double) => compileShadow(renderer, double, activeCamera(), scene))]),
  barred() {
    if (crime.wantedLevel > 0) return 'Con la policía detrás, no: los llevarías a tu puerta.';
    if (vehicle.occupied || ride || carrier() || player.tied || player.fallen || downFor >= 0 || custody || away || journey || cab) return 'Ahora mismo no.';
    if (crowd.held) return 'Así no puedes subir.';
    return null;
  },
  show(spec) {
    releaseInput();
    shopUi.show(spec);
  },
  done: () => shopUi.close(),
  rest: (kind, spot, screen) => homeLife.rest(kind, spot, screen),
  bought: () => domicile.mend(),
  wardrobe: () => openMirror('closet'),
  study: () => studyScreen(premises.empire, { wealth, guide: markSite, off: () => shopUi.close(), paid: () => sound.play('ping', null, { gain: 0.35 }) }),
  sound: (what) => sound.play(what === 'cash' ? 'ping' : what === 'open' ? 'doorOpen' : 'doorShut', null, { gain: 0.4 }),
});
const pieceShots = new PieceShots(mats);
/** La reforma de una casa: la cámara sube, se suelta y el ratón lleva los muebles. */
const decorating = new Decorating(homes, {
  camera: () => iso.camera,
  frame(at, covered) {
    releaseInput();
    document.body.classList.toggle('decorating', at !== null);
    if (!at) {
      unstage();
      shade.refresh();
      return;
    }
    phone.close();
    stageAt = at;
    iso.stage(11, 62, -covered);
    freeMouse();
  },
  axes: () => iso.basis, at: () => player.position, pay, balance: () => wallet.balance, note: (text) => notify(text, 3600),
  earn(amount, concept) {
    wallet.concept = concept;
    wallet.earn(amount);
    refreshHudNow();
  },
  sound: (what) => sound.play(what === 'cash' ? 'ping' : 'tap', null, { gain: what === 'cash' ? 0.35 : what === 'no' ? 0.12 : 0.22 }),
});
decorating.ui = new DecorateUi(decorating.hooks, pieceShots);
ui.append(decorating.ui.root);

/** Garajes y casas del jugador: aquí solo se enchufan. */
const keyring = new Keys(PROPERTIES, ADDRESSES, {
  world, wallet, cars: () => ownCars, image: carPicture,
  barred(car) {
    if (car.wrecked || car.fuse >= 0) return 'Así no se guarda nada.';
    if (crime.wantedLevel > 0) return 'Con la policía detrás, no.';
    if (cargo.peopleIn(car).length > 0 || traffic.seated(car).some((a) => a.active)) return 'Queda gente dentro.';
    return car === job?.car || car === trial?.car || towing.has(car) ? 'Ese coche tiene que seguir en marcha.' : null;
  },
  room: (at) => !fleet.some((c) => Math.hypot(c.x - at.x, c.z - at.z) < 4) && !npcs.agents.some((a) => a.active && Math.hypot(a.x - at.x, a.z - at.z) < 1.6),
  park(car, bay) {
    Object.assign(car, { x: bay.x, z: bay.z, heading: bay.heading, speed: 0 });
    car.settle(world);
    shade.refresh();
  },
  alight(aisle) {
    toggleVehicle();
    if (!vehicle.occupied) return;
    vehicle.occupied = false;
    player.reset(aisle.x, aisle.z, world.groundAt(aisle.x, aisle.z));
    player.root.visible = true;
  },
  show(spec) {
    releaseInput();
    shopUi.show(spec);
  },
  closed() {
    if (shopUi.open) shopUi.close();
    refreshHudNow();
  },
  note: (text) => notify(text, 3200),
  tell: (from, text) => apps.receive(from, text),
  sound: (what) => sound.play(what === 'keys' ? 'magIn' : 'ping', null, { gain: 0.35 }),
  // Los vecinos dejan de tener esa casa entre sus sitios.
  changed() {
    domicile.mend();
    surveyed.x = Infinity;
  },
}, LUXURY_UPSTAIRS);
/** Lo que vale lo que tiene, para las cuentas. */
const wealth = (): Wealth => ({ pocket: wallet.balance, homes: keyring.estate.deeds.reduce((n, d) => n + d.paid, 0) + homes.flats.owned.reduce((n, l) => n + l.price, 0) });
function markSite(site: string): boolean {
  const [at, b] = [premises.door(site), premises.empire.of(site)];
  if (at && b) mapScreen.aim(at, placeName(b.site));
  return Boolean(at && b);
}
/** Entre casas y pisos, dónde vive. */
const domicile = new Domicile(keyring.estate, homes.flats);

/** Lo que se hace dentro de casa: aquí solo se enchufa. */
const armoury = new Armoury();
const telly = new Telly(SCREEN.w, SCREEN.h);
const washing = new Washing(SHOWER.w, SHOWER.d, SHOWER.h, (at) => fx.smoke(at, 0, 1.3));
const soaking = new Soaking(mats, (at) => fx.smoke(at, 0, 1.3));
const gunRack = new GunRack(world, armoury, (house) => keyring.siteOf(house));
scene.add(telly.root, washing.root, soaking.root, gunRack.root);
let waterIn = 0;
/** Piscinas en las que se nada, con la cota de su orilla. */
const basins: readonly { basin: Basin; y: number; house: number | undefined }[] = (world.zone.pools ?? []).filter((p) => p.deep).map((p) => ({ basin: basinOf(p), y: world.terrain.drawnHeightAt(p.poly[0]!.x, p.poly[0]!.z), house: p.house }));
function poolAt(x: number, z: number, near: number): (typeof basins)[number] | null {
  for (const one of basins) if (Math.abs(one.basin.x - x) < 12 && Math.abs(one.basin.z - z) < 12 && toWater(one.basin, x, z) <= near) return one;
  return null;
}
const inYard = (x: number, z: number): boolean => (world.zone.estates ?? []).some((e) => pointInPolygon(x, z, e.poly));
const wished = { x: 0, z: 0, run: false };
/** Hacia dónde empuja el jugador, en el mapa y según la cámara. */
function wish(): typeof wished {
  const { forward, right } = is3d() ? view : iso.basis;
  const [x, z] = [(pressed('right') ? 1 : 0) - (pressed('left') ? 1 : 0), (pressed('forward') ? 1 : 0) - (pressed('back') ? 1 : 0)];
  return Object.assign(wished, { x: forward.x * z + right.x * x, z: forward.z * z + right.z * x, run: pressed('run') });
}
/** Desde cuándo está despierto: mientras duerme, los negocios siguen, pero no más de la mitad de lo que ha estado en pie. */
let wokeAt = 0;
const BUSINESS_HOUR_S = 30;
function sleepThrough(hours: number): void {
  cycle.hour = (cycle.hour + hours) % 24;
  cycle.update(0);
  tipsy.sleep(hours);
  premises.empire.update(Math.min(hours * BUSINESS_HOUR_S, (played() - wokeAt) / 2));
  wokeAt = played();
  health = Math.min(MAX_HEALTH, health + MAX_HEALTH * (hours / 8));
  shade.refresh();
  refreshHudNow();
  saving.flush();
  notify(`${cycle.label.startsWith('01') ? 'Es la' : 'Son las'} ${cycle.label}. Has dormido ${hours} horas.${saving.on ? ' Partida guardada.' : ''}`, 3200);
}
function updateHome(dt: number): void {
  homeLife.update(dt);
  telly.update(dt);
  washing.update(dt);
  soaking.update(dt);
  if (!washing.on) return;
  waterIn -= dt;
  if (waterIn > 0) return;
  waterIn = 1.1;
  sound.play('shower', null, { gain: 0.45 });
}
/** Ascensores a los áticos. */
const shaftWorld: CollisionWorld = { ...strollWorld, collide: () => false };
const lifts = new Lifts({
  world, mats, scene, links: LUXURY_LIFTS, upstairs,
  arrived(end) {
    sound.play('ding', end.at, { gain: 0.5 });
    sound.play('liftDoors', end.at, { gain: 0.5 });
  },
});
/** Lo que se va quitando para ducharse. */
let strip: Step[] = [];
const homeLife = new HomeLife({
  lifts,
  note: (text) => notify(text, 2400),
  lift: {
    body: player, moving,
    walk: (x, z, dt) => player.update(dt, { x, z, run: false, speedScale: 0.8 }, northward, shaftWorld),
    shift(x, z, end, turn) {
      player.position.set(x, end.at.y, z);
      player.floor = end.floor;
      player.turnBy(turn);
      view.face(view.yaw + turn);
      iso.snapTo(new THREE.Vector3(x, end.at.y + 1, z));
    },
    down: () => downFor >= 0 || player.fallen || custody !== null || away !== null,
    gaze: (face, dt) => { if (is3d()) view.drift(face, dt); },
    eyes: () => is3d() && view.close,
    film(end) {
      lifts.film(end);
      cabinLens = end ? lifts.lens : null;
    },
    sound: (what) => sound.play(what === 'ding' ? 'ding' : what === 'doors' ? 'liftDoors' : 'liftRun', null, { gain: what === 'run' ? 0.35 : 0.5 }),
  },
  swim: {
    body: player, poolAt, wish, mine: (pool) => pool.house === undefined || world.mine(pool.house), stow() {
      arsenal.holster();
      syncEquippedWeapon();
    },
    down: () => downFor >= 0 || player.fallen || custody !== null || away !== null, caught: () => custody !== null,
    splash(x, y, z, power) {
      ripple(x, z, Math.min(1.6, power));
      fx.splash(splashAt.set(x, y, z), power * 1.5);
      sound.play(power > 1 ? 'splash' : 'stepWater', splashAt, { gain: Math.min(1, 0.25 + power * 0.5) });
    },
    ring: (x, z, power) => ripple(x, z, power),
  },
  repose: {
    body: player, moving, hunted: () => crime.wantedLevel > 0,
    stroll: (x, z, dt) => player.update(dt, { x, z, run: false, speedScale: 0.8 }, northward, strollWorld),
    down: () => downFor >= 0 || player.fallen || custody !== null || away !== null,
    gaze: (face, dt) => { if (is3d() && (view.close || !washing.on)) view.drift(face, dt); },
    tv: (at) => { if (at) telly.show(at.at, at.face, at.size); else telly.hide(); },
    zap() {
      sound.play('tap', null, { gain: 0.4 });
      return telly.next();
    },
    clothes: {
      layers() {
        strip = undressing(bather.worn);
        return strip.map((s) => s.layer);
      },
      wear(off) {
        player.dress(off > 0 ? strip[off - 1]!.look : bather.worn);
        player.wear(off > 0 ? { short: [], long: [] } : slots.at);
      },
    },
    bath(at) {
      waterIn = 0;
      if (soaking.on || at?.kind === 'bath') sound.play('stepWater', null, { gain: 0.6 });
      washing.hide();
      soaking.hide();
      if (at?.kind === 'bath') soaking.show(at.at, at.face, at.size!);
      else if (at) washing.show(at.at, at.face, at.size);
    },
    hour: () => cycle.hour, sleep: sleepThrough, note: (text) => notify(text, 1800),
  },
  world, inventory, arsenal, armoury, siteOf: (house) => keyring.siteOf(house), money: () => wallet.balance, image: (id) => thumbs.get(id),
  show(spec) {
    releaseInput();
    shopUi.show(spec);
  },
  closed: () => refreshHudNow(),
  rearmed() {
    syncEquippedWeapon();
    refreshHudNow();
  },
  holding: () => glass.held !== null,
  cellar: () => [{ title: 'Qué te sirves', empty: '', offers: () => DRINKS.home.map((d) => drinkOffer(d, true)) }],
  wardrobe: () => openMirror('closet', {}),
  sound: (what) => sound.play(what === 'rack' ? 'magIn' : 'doorOpen', null, { gain: what === 'rack' ? 0.4 : 0.25 }),
});

/** Clientes, mayorista y empleados: aquí solo se enchufan. */
const meetings = new Meetings({
  trade: premises.empire.trade, crowd, wallet, inventory, stops: world.zone.buses?.stops ?? [],
  road: (at) => isRoad(world.surfaceAt(at.x, at.z)), hall: (site) => premises.hall(site), business: (site) => premises.empire.of(site),
  contacts: () => tasks.contacts, talk: (who) => tasks.open(who), station: nearestStation,
  tell: (from, text) => apps.receive(from, text),
  note(text) {
    notify(text, 3600);
    refreshHudNow();
  },
  sound: (what) => sound.play(what === 'box' ? 'empty' : 'ping', null, { gain: 0.35 }),
  hand: (seconds) => player.give(seconds),
  dealt({ x, z }) {
    // Los vecinos miran para otro lado; un agente, no.
    if ([...npcs.agents, ...patrols.aboard].some((a) => a.active && a.alive && a.role === 'police' && Math.hypot(a.x - x, a.z - z) < 20 && clearView(a, x, z))) {
      commit('dealing', x, z, 12);
      raids.sign('deal', { x, z });
    }
  },
});

/** Visitas en casa: aquí solo se enchufan. */
const visits = new Visits({
  desk: homes, crowd, trade: premises.empire.trade, wallet, inventory, engaged: (who) => meetings.expected(who),
  occupied: () => dialogOpen() || homeLife.busy || crime.wantedLevel > 0 || downFor >= 0,
  note(text) {
    notify(text, 4200);
    refreshHudNow();
  },
  sound(what) {
    if (what === 'door') sound.play('doorOpen', null, { gain: 0.4 });
    else if (what === 'cash') sound.play('ping', null, { gain: 0.35 });
    else for (const delay of [0, 0.4]) sound.play('ding', null, { gain: 0.5, delay });
  },
});
meetings.house = visits;

/** Encargos y registros: aquí solo se enchufan. */
const tasks = new Tasks({
  empire: premises.empire, scene, mats, ground: (x, z) => world.groundAt(x, z), place: (name, aside) => meetings.spot(name, aside), person: (who) => meetings.person(who), say: (who, text) => meetings.speak(who, text),
  tell: (from, text) => apps.receive(from, text),
  note(text) {
    notify(text, 4200);
    refreshHudNow();
  },
  sound: (what) => sound.play(what === 'box' ? 'empty' : 'ping', null, { gain: 0.35 }),
  dress: () => premises.dress(),
  reach(seconds) {
    petting = seconds;
    player.stooped = true;
  },
});
const raids = new Raids({
  empire: premises.empire, patrols, hall: (site) => premises.hall(site), door: (site) => premises.door(site), walkers: meetings.walkers,
  world(hall, x, z) {
    const p = rotate(x, z, hall.angle);
    return { x: hall.x + p.x, z: hall.z + p.z };
  },
  tell: (from, text) => apps.receive(from, text), note: (text) => notify(text, 4200), sound: () => sound.play('doorOpen', null, { gain: 0.5 }),
  caught({ x, z }) {
    crime.report('stash', 1, x, z, performance.now() / 1000);
    raise(player.position);
  },
});

/** Bandas y vigilantes: aquí solo se enchufan. */
const shotGame: ShotGame = {
  npcs, world: footWorld, gun: GUN_M, chest: CHEST_M, point: (id, part, out) => npcView.gunPoint(id, part, out), muzzle: muzzleAt, eject: shotEnd,
  flash: (dx, dz) => fx.shot(muzzleAt, dx, dz, 1), casing: (dx, dz) => fx.casing(shotEnd, dx, dz, false), show: (outcome) => showShot(outcome),
  heard(a) {
    sound.play('pistol', a, { gain: 0.8, reach: 24, rate: 1.02 });
    crowd.gunshot(a.x, a.z);
    raids.heard(a);
  },
};
const crews = new Crews({
  empire: premises.empire, npcs, grid: paths, hidden: (x, z) => unseen(x, z) && !world.contains(x, z), sees: (a, at, you) => clearView(a, at.x, at.z, you && suspect.inCar, you ? player.low : 0),
  open: (a, b) => sightline(a, b), shoot: (a, foe) => (foe ? crewShot(shotGame, a, foe) : policeShot(a) && (crowd.gunshot(a.x, a.z), raids.heard(a), true)),
  door: (site) => premises.door(site), place: (name, aside) => meetings.spot(name, aside), stops: world.zone.buses?.stops ?? [],
  beat(who) {
    const e = premises.empire.trade.employee(who);
    return e ? meetings.beat(e) : null;
  },
  tell: (from, text) => apps.receive(from, text),
  note(text) {
    notify(text, 4200);
    refreshHudNow();
  },
  sound: () => sound.play('doorOpen', null, { gain: 0.5 }), dress: () => premises.dress(),
});
premises.empire.war.zoneOf = (id) => {
  const at = premises.door(id) ?? (/^p\d+$/.test(id) ? meetings.spot(id) : null);
  return at && barrioAt(at.x, at.z);
};

/** Foto de un coche suyo. */
function carPicture({ car, name }: OwnCar): string {
  return thumbs.get((CARS_ON_SALE.find((s) => s.name === name) ?? CARS_ON_SALE.find((s) => s.kind === car.kind))?.id ?? '');
}
const carShelf = (title: string, sales: readonly CarOnSale[]): ShopTab => {
  const offers = (): Offer[] => carOffers({ full: roomForMore, image: (id) => thumbs.get(id), preview() {}, deliver: orderCar,
    left: (sale) => orders.left(sale), also: (sale) => (orders.of(sale) ? undefined : { verb: `Reservar para verlo · ${depositOf(sale.price).toLocaleString('es-ES')} €`, run: () => reserveCar(sale) }) }, sales, wallet);
  return { title, empty: '', offers: () => offers().map(({ preview: _preview, ...o }) => ({ ...o, run() { o.run(); return 'Comprado. Te lo dejamos aparcado cerca.'; } })) };
};
const usedCars = dealerTabs({
  own: () => ownCars.filter(({ car }) => !car.occupied && !car.boarding && !towing.has(car)), loaded, full: () => null, image: () => '', preview() {}, deliver() {}, takeBack: takeBackCar,
}, wallet).at(-1)!;

let hoaxes = 0;
/** Vecinos a los que ya se les ha apuntado el número. */
const numbers = new Set<number>();
const fullName = (who: number): string => `${personOf(who).name} ${lifeOf(who).surname}`;

/** Lo que cuenta la gente en la red: lo suyo, los corrillos que hay ahora y lo que se ha visto. */
function gossip(): { who: string; text: string }[] {
  const crowdNow = [...crowd.minds.values()].filter((m) => m.self.resident && !m.person.service && m.self.alive).slice(0, 14);
  const voices = crowdNow.map((m) => fullName(m.self.who ?? m.self.id));
  const events = cityMap.places.filter((p) => p.kind === 'people' && p.away === false).slice(0, 3).map((p) => `${p.name}, ahora mismo en ${streetOf(p)}. Yo que tú me pasaba.`);
  const scares = newsOf(crime.records, (x, z) => cityMap.streetAt(x, z), 2).map((s) => `¿Alguien sabe algo de esto? «${s.title}».`);
  const own = crowdNow.map((m) => m.life.hobbyLines[(m.self.who ?? 0) % m.life.hobbyLines.length]!);
  const texts = [...new Set([...scares, ...events, ...own])].slice(0, 9);
  return texts.map((text, i) => ({ who: voices[(i * 5 + 3) % Math.max(1, voices.length)] ?? 'Corrillo', text }));
}

const nextBus = (stop: number): string => {
  if (!inService(cycle.hour)) return 'Servicio terminado hasta mañana.';
  const { coming } = buses.news(stop);
  return coming?.length ? `${coming.slice(0, 4).map(({ ref, seconds }) => `${ref}: ${minutesTo(seconds)}`).join(' · ')}.` : 'Ninguno en camino.';
};

let phonePose: 'phone' | 'call' | 'film' = 'phone';
const apps = new PhoneApps({
  hour: () => cycle.hour, clock: () => cycle.label, money: () => wallet.balance, stars: () => crime.wantedLevel, health: () => health,
  me: () => ({ x: player.position.x, z: player.position.z }), street: streetOf,
  friends: () => crowd.acquaintances().map(({ who, grudge, agent }): Friend => ({
    who, name: fullName(who), about: portrait(who, 1).replace(/^[^,]*, /, ''), sour: grudge > 0.5, doing: agent ? crowd.doing(agent) : null, at: agent ? { x: agent.x, z: agent.z } : null,
  })).sort((a, b) => a.name.localeCompare(b.name)),
  gift(friend, euros) {
    if (!pay(euros, `Para ${friend.name}`)) return false;
    crowd.favour(friend.who);
    return true;
  },
  cars: () => ownCars.map((own): MyCar => ({ name: own.name, x: own.car.x, z: own.car.z, street: own.lockup ? `guardado en ${estate.of(own.lockup)?.site.name ?? 'tu garaje'}` : streetOf(own.car), broken: own.car.wrecked || own.car.fuse >= 0, image: carPicture(own) })),
  bring: bringOwn, towFee,
  reserved: () => orders.list.map(({ sale, dealer }) => ({ name: sale.name, image: thumbs.get(sale.id), dealer: dealerName(dealer), left: orders.left(sale), at: world.zone.dealers[dealer]!.desk })),
  shops: {
    cars: [['Novedades', CARS_ON_SALE.filter((s) => s.fresh)] as const, ...aislesOf(CARS_ON_SALE)].map(([title, sales]) => carShelf(title, sales)),
    used: [usedCars],
  },
  pay, travel: goAway,
  concept: (text) => { wallet.concept = text; },
  find: (text) => cityMap.find(text), places: () => cityMap.places,
  target: () => mapScreen.goal,
  guide: (at, name) => mapScreen.aim(at, name),
  unguide: () => { mapScreen.forget(); guide.clear(); },
  openMap: () => PRESS.map!(),
  taxi: callCab, taxiPrice: (to) => taxiFare(cabMetres(to), cycle.hour),
  lawyer() {
    const fee = lawyerFee(crime.wantedLevel);
    if (spotted) return '«Con un agente mirándote no puedo hacer nada. Piérdelos de vista y me llamas.»';
    if (!pay(fee, 'Abogada')) return '«Sin provisión de fondos no muevo un papel.»';
    crime.clear();
    hunt.clear();
    force.standDown();
    return '«Arreglado. No has estado allí y nadie te ha visto. Pórtate bien.»';
  },
  job: () => !inTestZone && story.open && crime.wantedLevel === 0,
  takeJob: () => story.summon(),
  swag: () => ({ names: swag.items.map((i) => i.name.toLowerCase()), offer: swag.offer }),
  sellSwag() {
    const price = swag.offer;
    if (swag.empty().length === 0) return '«¿Y qué me ibas a vender?»';
    wallet.concept = 'Casimiro';
    wallet.earn(price);
    refreshHudNow();
    return '«Hecho. Mando al chico a recogerlo. Tú y yo no nos conocemos.»';
  },
  doctor() {
    if (health >= MAX_HEALTH) return '«Por lo que me cuenta está usted como una rosa. Deje la línea libre.»';
    if (!pay(DOCTOR_FEE, 'Médico')) return '«Vaya al hospital, que ahí no cobran por adelantado.»';
    callDoctor();
    return `«Mandamos a alguien. Aguante donde está.» Son ${DOCTOR_FEE} €.`;
  },
  surrender: arrestPlayer,
  hoax() {
    hoaxes += 1;
    if (hoaxes < 2) return '«¿Y qué ha pasado exactamente? ¿Nada? No use este número para charlar.»';
    crime.report('trespass', 1, player.position.x, player.position.z, performance.now() / 1000);
    raise(player.position);
    return '«Otra vez usted. Le mandamos una patrulla para que se ría en persona.»';
  },
  stops: () => (world.zone.buses?.stops ?? []).map((s, i) => ({ s, i, metres: Math.hypot(s.x - player.position.x, s.z - player.position.z) })).sort((a, b) => a.metres - b.metres).slice(0, 6)
    .map(({ s, i, metres }) => ({ name: s.name, at: { x: s.x, z: s.z }, metres, lines: s.lines, next: nextBus(i) })),
  news: () => newsOf(crime.records, (x, z) => cityMap.streetAt(x, z)),
  licences: () => registry.list().map((r) => ({ name: WEAPON_CATALOG.find((w) => w.id === r.weaponId)?.name ?? r.weaponId, serial: r.serial })),
  posts: gossip,
  premises: { empire: premises.empire, wealth, door: (site) => premises.door(site), me: () => ({ x: player.position.x, z: player.position.z }), street: streetOf, guide: (at, name) => mapScreen.aim(at, name) },
  deals: { empire: premises.empire, where: (order) => meetings.where(order), beat: (e) => meetings.beat(e), errand: (a) => tasks.where(a), carried: (good) => inventory.count(good), me: () => ({ x: player.position.x, z: player.position.z }), guide: (at, name) => mapScreen.aim(at, name) },
  zones: {
    empire: premises.empire, me: () => ({ x: player.position.x, z: player.position.z }), wallet, door: (site) => premises.door(site), guide: (at, name) => mapScreen.aim(at, name),
    beat(who) {
      const e = premises.empire.trade.employee(who);
      return e ? meetings.beat(e) : null;
    },
    map() {
      phone.close();
      PRESS.map!();
      mapScreen.showZones(true, true);
    },
  },
  estate: {
    estate: keyring.estate, empire: premises.empire, door: (id) => keyring.door(id) ?? premises.door(id) ?? listingOf(id)?.door ?? null, settle: (id) => keyring.settle(id), street: streetOf, me: () => ({ x: player.position.x, z: player.position.z }), guide: (at, name) => mapScreen.aim(at, name),
    stored: (id) => keyring.stored(id).map((own) => ({ name: own.name, image: carPicture(own), health: own.car.health })),
    flats: {
      desk: homes, domicile: () => domicile.id,
      settle(id) {
        const done = domicile.toFlat(id);
        if (done) keyring.dress();
        return done;
      },
      me: () => ({ x: player.position.x, z: player.position.z }), wallet, guide: (at, name) => mapScreen.aim(at, name), cars: () => ownCars.map(({ name }) => ({ name })), bring: bringOwn,
      earn(amount, concept) {
        wallet.concept = concept;
        wallet.earn(amount);
        domicile.mend();
        refreshHudNow();
      },
    },
  },
  pose: (use) => { phonePose = use; },
  sound: (name) => sound.play(name === 'shutter' ? 'empty' : name, null, { gain: name === 'tap' ? 0.25 : 0.45 }),
  after: (seconds, run) => errands.after(seconds, run),
  peek: (from, text) => notify(`Mensaje de ${from}: ${text}`, 5200),
  inbox, ledger,
}, store);
const phone = new Phone(apps.home, {
  opened() {
    phonePose = 'phone';
    arsenal.holster();
    syncEquippedWeapon();
  },
  closed: () => { phonePose = 'phone'; },
  tap: () => sound.play('tap', null, { gain: 0.15 }),
});
apps.phone = phone;
ui.insertBefore(phone.root, wheel.root);
errands.after(7, () => inbox.of('Encina Móvil') ?? apps.receive('Encina Móvil', `Bienvenido a tu línea. Saca el móvil con la tecla ${bindings.name('phone')}: llamadas, coches, mapa, banco e internet. Lo demás se compra en su tienda.`));

let numbersIn = 0;
function updatePhone(dt: number, able: boolean): void {
  errands.update(dt);
  updateCab(dt);
  if (phone.open && (dialogOpen() || !able || ride || player.fallen)) phone.close();
  if (phone.open && arsenal.equippedId) {
    arsenal.holster();
    syncEquippedWeapon();
  }
  phone.update(dt, cycle.label);
  player.toast(glass.held, glass.sip);
  player.handset(handsUp ? 'handsup' : phone.open && !vehicle.occupied && !carrier() ? phonePose : glass.held ? 'drink' : null);
  // Quien se presenta da su número al rato.
  numbersIn -= dt;
  if (numbersIn > 0) return;
  numbersIn = 1.5;
  for (const { who } of crowd.acquaintances()) {
    if (numbers.has(who)) continue;
    numbers.add(who);
    errands.after(6, () => apps.receive(fullName(who), `Soy ${personOf(who).name}, nos acabamos de conocer. Guárdate mi número por si acaso.`));
  }
}

/** Lo que ve la cámara del móvil: un recorte del fotograma, con el jugador en medio. */
const finderAt = new THREE.Vector3();
function drawFinder(): void {
  const { finder, zoom } = apps;
  if (!finder) return;
  const view = renderer.domElement;
  if (is3d()) finderAt.set(0, 0, 0);
  else finderAt.set(player.position.x, player.position.y + 1, player.position.z).project(iso.camera);
  const tall = (view.height * 0.8) / zoom;
  const wide = (tall * finder.width) / finder.height;
  const x = Math.max(0, Math.min(view.width - wide, (finderAt.x * 0.5 + 0.5) * view.width - wide / 2));
  const y = Math.max(0, Math.min(view.height - tall, (0.5 - finderAt.y * 0.5) * view.height - tall / 2));
  finder.getContext('2d')!.drawImage(view, x, y, wide, tall, 0, 0, finder.width, finder.height);
}

// ------------------------------------------------------------------- input

const keys = new Set<string>();
guardKeys(keys);
const pressed = (action: Action): boolean => bindings.held(keys, action);
/** Lo que hace cada tecla al pulsarla; moverse, correr y frenar se miran en cada paso. */
const PRESS: Partial<Record<Action, () => void>> = {
  view: switchView,
  fly: takeOff,
  jump: () => { if (!creative.flying && !vehicle.occupied && !ride && !carrier() && !player.fallen && downFor < 0) player.jump(strollWorld); },
  crouch() {
    if (creative.flying || vehicle.occupied || ride || carrier() || nook || handsUp || player.tied || player.fallen || player.haul || downFor >= 0 || custody || away) return;
    player.crouching = !player.crouching;
  },
  use: interact,
  rob: steal,
  greet() {
    if (downFor >= 0) return;
    if (!vehicle.occupied) greet();
    else {
      // Con la sirena puesta, la bocina cambia el toque.
      if (official(vehicle.kind) && vehicle.beacons) sirens.swap();
      else sound.play('horn', vehicle, { gain: 0.8, reach: 40 });
      crowd.honked(vehicle.x, vehicle.z, vehicle.heading);
    }
  },
  ask() {
    if (downFor >= 0) return;
    const garage = vehicle.occupied ? garageAt(vehicle.x, vehicle.z) : null;
    if (garage) openGarage(garage);
    else if (!vehicle.occupied && !homes.here) crowd.questioned(presence);
  },
  provoke() {
    if (downFor >= 0 || homes.here) return;
    if (canDance()) dance();
    else if (!vehicle.occupied) crowd.provoked(presence);
    else if (official(vehicle.kind)) vehicle.beacons = !vehicle.beacons;
    else if (vehicle instanceof Bus && Math.abs(vehicle.speed) < 0.5) buses.toggleDoors(vehicle);
  },
  yield: toggleHands,
  grab,
  reload: startReload,
  wheel: openWheel,
  phone() {
    if (phone.open) phone.close();
    else if (downFor < 0 && !ride && !player.fallen && !cabDark) phone.show();
  },
  map() {
    if (downFor >= 0) return;
    phone.close();
    releaseInput();
    // Con el mapa abierto el juego se para: lo que enseña se mira justo antes.
    for (const marks of [shopMarks, saleMarks, haulage]) marks.look();
    mapScreen.show();
  },
  sound: () => notify(sound.toggle() ? 'Sonido apagado.' : 'Sonido encendido.', 1400),
  debug: () => { debugPanel.hidden = !debugPanel.hidden; },
  later: skipHours,
  home: () => { if (!vehicle.occupied && !ride && !carrier() && downFor < 0) resetPlayer(); },
};
/** Sentado, tumbado o en la ducha, las teclas del cuerpo no hacen lo de siempre; devuelve si se la queda. */
function restless(action: Action): boolean {
  if (action === 'use') homeLife.use();
  else if (action === 'grab') homeLife.other();
  return !['view', 'phone', 'map', 'sound', 'debug'].includes(action);
}
window.addEventListener('keydown', (event) => {
  // Escribiendo en una casilla, las teclas son letras.
  if (event.target instanceof HTMLInputElement) {
    if (event.code === 'Escape') event.target.blur();
    return;
  }
  const action = bindings.actionOf(event.code);
  // Que Tab, Espacio, F3 o las flechas no muevan la página ni el foco.
  // Con una pantalla abierta el navegador conserva las suyas (F5, F12, Ctrl+…).
  if (action || (isShortcut(event) && !dialogOpen()) || (dialogOpen() && !/^F\d+$/.test(event.code) && !event.ctrlKey && !event.metaKey)) event.preventDefault();
  // Mantenida no cuenta más de una vez: cierra lo que toca y nada más.
  if (event.code === 'Escape') {
    if (event.repeat) return;
    escapeHeld = dialogOpen() || phone.open;
  }
  if (event.repeat && !shopUi.open && !(phone.open && event.code.startsWith('Arrow'))) return;
  // Algún navegador suelta el ratón y además manda la tecla: sin esto, la pausa se cerraría nada más abrirse.
  if (menu.open && event.code === 'Escape' && performance.now() - pausedAt < 250) return;
  if (menu.open) menu.key(event.code);
  else if (mapScreen.pausing) mapScreen.key(event.code, action === 'map');
  else if (shopUi.open) shopUi.key(event.code);
  else if (decorating.open) {
    // Las de andar mueven la vista; las demás, lo que se lleva en la mano.
    if (action === 'forward' || action === 'back' || action === 'left' || action === 'right') keys.add(event.code);
    else decorating.key(event.code);
  }
  else if (wheel.open) {
    if (event.code === 'Escape') wheel.close();
    else if (action === 'left' || action === 'right') wheel.next(action === 'left' ? -1 : 1);
  } else if (action !== 'phone' && phone.key(event.code)) event.preventDefault();
  else if ((story.card ?? tasks.card ?? visits.card ?? crowd.corners.card) && event.code === 'Escape') closeCard();
  else if ((story.card ?? tasks.card ?? visits.card ?? crowd.corners.card) && /^(Digit|Numpad)[1-9]$/.test(event.code)) answerCard(Number(event.code.slice(-1)) - 1);
  else if (event.code === 'Escape' && picking) stopPicking();
  else if (event.code === 'Escape') {
    releaseInput();
    menu.show();
  } else {
    keys.add(event.code);
    if (action && !(homeLife.busy && restless(action))) PRESS[action]?.();
  }
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
  if (event.code === 'Escape') escapeHeld = false;
  mapScreen.release(event.code);
  if (wheel.open && bindings.actionOf(event.code) === 'wheel') closeWheel();
});

// Ratón: click izquierdo pega/dispara hacia el cursor; click derecho apunta.
renderer.domElement.addEventListener('mousedown', (event) => {
  if (decorating.open && !shopUi.open && !menu.open) {
    decorating.point(event.clientX, event.clientY);
    if (event.button === 0) decorating.click();
    else if (event.button === 1) {
      event.preventDefault();
      mouse.middle = true;
    } else if (event.button === 2) decorating.release();
    return;
  }
  if (dialogOpen()) {
    // Al probarse algo, arrastrar gira la vista.
    if (shopUi.live) mouse.middle = true;
    return;
  }
  // Con el móvil en la mano, el primer clic en la calle lo guarda.
  if (phone.open && event.button !== 1) {
    phone.close();
    if (event.button === 0) return;
  }
  // A ras de suelo, el primer clic solo captura el ratón.
  if (is3d() && !document.pointerLockElement) {
    holdMouse();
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
  if (event.button === 1 || stageAt) mouse.middle = false;
  if (event.button === 2) mouse.right = false;
});
window.addEventListener('mousemove', (event) => {
  if (mouse.middle && !is3d()) iso.rotateBy(event.movementX, event.movementY);
  mouse.x = event.clientX;
  mouse.y = event.clientY;
  decorating.point(event.clientX, event.clientY);
  wheel.point(mouse.x - window.innerWidth / 2, mouse.y - window.innerHeight / 2);
  if (is3d() && document.pointerLockElement) view.look(event.movementX, event.movementY);
});
renderer.domElement.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('blur', () => {
  releaseInput();
  escapeHeld = false;
  wheel.close();
});
window.addEventListener('wheel', (event) => {
  if (wheel.open) wheel.next(Math.sign(event.deltaY));
  if (decorating.open && event.target === renderer.domElement) iso.zoomBy(event.deltaY);
  if (dialogOpen() || phone.root.contains(event.target as Node)) return;
  if (is3d()) view.zoomBy(event.deltaY);
  else iso.zoomBy(event.deltaY);
}, { passive: true });

// --------------------------------------------------------------- modo creativo

/** Dos cortas y dos largas de la armería, con licencia, cargadas y con toda la munición que cabe. */
function armUp(): void {
  for (const weapon of SHOP_WEAPONS.filter((w) => w.id !== 'bat')) {
    if (inventory.canAdd(weapon)) inventory.add(weapon, 1, { serial: registry.register(weapon).serial, legal: true });
    const ammo = ammoById(weapon.ammoId);
    if (ammo) inventory.add(ammo, inventory.room(ammo));
    if (inventory.count(weapon.id) > 0) arsenal.load(inventory, weapon);
  }
  refreshHudNow();
}

/** Donde no se puede estar de pie en la calle. */
const noRoom = (x: number, z: number): boolean => {
  return !inReach(world.zone, x, z, 1) || world.contains(x, z) || strollWorld.collide(x, z, PLAYER.radius, 0);
};

function placePlayer(x: number, z: number, floor = 0): void {
  homes.drop();
  creative.altitude = null;
  player.aloft = false;
  const y = world.groundAt(x, z) + (floor > 0 ? floor * FLOOR_M + 0.04 : 0);
  player.reset(x, z, y);
  player.floor = floor;
  iso.snapTo(new THREE.Vector3(x, y + 1, z));
}

/** Aparece en un punto del mapa: allí mismo o, si cae en un edificio, en la calle que lleva a él. */
function appear(target: { x: number; z: number }): boolean {
  if (downFor >= 0) return false;
  cancelRide();
  homes.drop();
  if (myBus) leaveBus();
  if (vehicle.occupied) {
    vehicle.occupied = false;
    vehicle.speed = 0;
  }
  const { x, z } = player.position;
  world.updateChunks(target.x, target.z);
  const street = noRoom(target.x, target.z) ? wayfinder.nearestWalk(target) : target;
  const spot = freeSpot(street.x, street.z, noRoom);
  if (!spot) {
    world.updateChunks(x, z);
    return false;
  }
  placePlayer(spot.x, spot.z);
  return true;
}

/** Destino al que se va a aparecer: antes se monta el barrio poco a poco, para no parar la imagen. */
let journey: { x: number; z: number; name: string; left: number } | null = null;
function updateJourney(dt: number): void {
  if (arrivalFor >= 0) {
    arrivalFor += dt;
    const set = arrivalFor > 0.35 && world.settled && !survey && crowd.gathered && npcView.queued === 0;
    if (set || arrivalFor > 5) arrivalFor = -1;
  } else if (!journey) arrivalDark = Math.max(0, arrivalDark - dt / 0.45);
  if (!journey) return;
  arrivalDark = Math.min(1, arrivalDark + dt / 0.3);
  if (arrivalDark < 1) return;
  journey.left -= dt;
  if (!(world.prefetch(journey.x, journey.z, 13, 2) && world.outskirts(journey.x, journey.z, 13)) && journey.left > 0) return;
  const { name } = journey;
  const at = appear(journey);
  journey = null;
  pace.forget();
  if (at) arrivalFor = 0;
  notify(at ? `${name}.` : 'Ahí no hay sitio donde ponerse de pie.', 2200);
}

function takeOff(): void {
  if (!creative.on || vehicle.occupied || ride || carrier() || player.tied || downFor >= 0) return;
  if (creative.flying) land();
  else {
    stopPicking();
    creative.altitude = player.position.y + 2.5;
    player.aloft = true;
  }
}

/** Baja a la calle más cercana a la que esté debajo. */
function land(): void {
  if (!player.aloft) return;
  const { x, z } = player.position;
  const spot = freeSpot(x, z, noRoom) ?? SPAWN;
  creative.altitude = null;
  player.aloft = false;
  if (spot.x !== x || spot.z !== z) placePlayer(spot.x, spot.z);
}

function bringCar(): boolean {
  if (vehicle.occupied || ride || carrier() || creative.flying || world.contains(player.position.x, player.position.z)) return false;
  const at = freeSpot(player.position.x + 3, player.position.z, (x, z) => noRoom(x, z) || strollWorld.collide(x, z, 2.3, 0), 25);
  const own = ownCars[0];
  if (!at || !own) return false;
  if (own.car.wrecked || own.car.fuse >= 0) newCar(own);
  own.car.x = at.x;
  own.car.z = at.z;
  own.car.speed = 0;
  own.car.settle(world);
  return true;
}

/** El aire: sin paredes y con el suelo a la altura de vuelo. */
const skyWorld: CollisionWorld = {
  collide: (x, z) => !inReach(world.zone, x, z),
  stairHeightAt: () => null, contains: () => false, maxFloorAt: () => 0,
  groundAt: () => creative.altitude ?? 0,
};

function resetPlayer(): void {
  homes.drop();
  creative.altitude = null;
  player.aloft = false;
  const y = world.groundAt(SPAWN.x, SPAWN.z);
  player.reset(SPAWN.x, SPAWN.z, y);
  iso.snapTo(new THREE.Vector3(SPAWN.x, y + 1, SPAWN.z));
  attackDelay = 0;
}

const cameraTarget = new THREE.Vector3();

// ------------------------------------------------------------------- bucle

// --------------------------------------------------------- partida guardada

const { estate } = keyring;
const parts: Parts = { inventory, slots, arsenal, registry, wallet, ledger, inbox, crime, hunt, story, swag, rummaged, orders, weather, clock: cycle, closet, crowd, cargo, taken: pickedPickups, ground, played, empire: premises.empire, estate, armoury, flats: homes.flats };
/** Ajenos que se conservan: el robado que usaba, el primero, y los que guardan algo suyo. */
const keptAbroad = (): Vehicle[] => fleet
  .filter((car) => car.kind !== 'bus' && car !== job?.car && car !== trial?.car && !car.wrecked && car.fuse < 0 && !ownCars.some((o) => o.car === car) && ((car === vehicle && careOf(car).stolen) || cargo.of(car)))
  .sort((a, b) => Number(b === vehicle) - Number(a === vehicle));
function savedNow(): Now | null {
  // También a medio viaje: se cambia de sitio de golpe, así que siempre se está en uno bueno. Cerrar entonces perdía lo último.
  if (inTestZone || creative.on) return null;
  const arrested = custody?.stage === 'out' ? custody : null;
  return {
    place: { ...(homes.doorstep ?? { x: player.position.x, z: player.position.z }), state: arrested ? 'custody' : downFor >= 0 ? 'down' : 'up' },
    health, driven: arrested ? arrested.car : vehicle.occupied ? vehicle : null, own: ownCars, others: keptAbroad(), tagOf: (car) => tagOf(car),
    coming: onTheWay.map((sale) => sale.id), towing: [...towing], doctor: doctorComing, plates: claimed,
    owed: trial && trial.car.health < 97 ? repairPrice(trial.car.health, trial.car.flat.filter(Boolean).length) : 0,
  };
}
const armsCarried = (): number => inventory.items().reduce((n, s) => n + (s.item.category === 'weapon' ? s.qty : 0), 0);
const savedNote = new SavedNote();
const creativeNote = new CreativeNote();
ui.append(savedNote.root, creativeNote.root);
const saving = new Saving({
  capture() {
    const now = savedNow();
    return now && capture(parts, now, Date.now());
  },
  marks: (): Marks => ({
    money: wallet.balance, guns: armsCarried(), cargo: cargo.turns + armoury.turns, cars: ownCars.length + onTheWay.length, estate: `${estate.deeds.length} ${estate.domicile?.id} ${ownCars.filter((o) => o.lockup).length}`, clothes: closet.outfit, story: `${story.ending}-${story.step}`,
    corners: crowd.corners.sites.reduce((n, s) => n + Number(s.known), 0), stars: crime.wantedLevel, out: downFor >= 0 || custody !== null, homes: homes.flats.turns,
  }),
  tell: {
    saved: () => savedNote.show(),
    warn: (text) => notify(text, 7000),
    lost: () => hud.banner('Partida abierta en otro sitio', 'Aquí ya no se guarda. Recarga la página para seguir desde lo último.', false),
  },
});

/** Un coche guardado que no es el primero. */
function rebuild(saved: SavedCar): Vehicle {
  const car = createVehicle(saved, kindOf(saved));
  car.tuning = tuningOf(saved);
  if (!saved.own) dressAbroad(car, saved.paint);
  else if (carModels.has(car.kind)) car.attachModel(carModels.get(car.kind)!, car.tuning!.paint);
  scene.add(car.root);
  return car;
}
/** Como los de prueba, fuera de los números de las plazas. */
const ABROAD_INDEX = -91_000;

/** Sigue una partida guardada. El barrio ya tiene que estar montado. */
function resumeGame(save: SaveGame, wake?: string): void {
  const { own, others, driven } = resume(save, {
    parts, home: homeCar, make: rebuild, bays: (lockup) => keyring.bays(lockup), tagOf: (car, mine) => tagOf(car, mine),
    bayNear: (at) => world.zone.parking.map((bay) => ({ bay, far: Math.hypot(bay.x - at.x, bay.z - at.z) })).sort((a, b) => a.far - b.far).slice(0, 200)
      .find(({ bay, far }) => far < 150 && !parked.holds(bay) && !fleet.some((c) => Math.hypot(c.x - bay.x, c.z - bay.z) < 4.6) && !save.cars.some((c) => Math.hypot(c.x - bay.x, c.z - bay.z) < 4.6))?.bay ?? null,
  });
  if (own.length > 0) ownCars = own;
  strangers = [...strangers, ...others.map((car, i) => ({ car, at: { x: car.x, z: car.z, heading: car.heading, index: ABROAD_INDEX - i, kind: car.kind, paint: car.colour } }))];
  // Ya eran robados: volver a subirse no es otro delito.
  for (const car of others) careOf(car).stolen = true;
  vehicle = driven ?? others[0] ?? homeCar;
  countFleet();
  for (const car of [...own.map((o) => o.car), ...others]) car.settle(world);
  for (const one of own) if (one.car.wrecked) newCar(one);
  claimed = save.deals.plates;
  for (const id of save.deals.coming) {
    const sale = CARS_ON_SALE.find((s) => s.id === id);
    if (sale) orderCar(sale);
  }
  for (const index of save.deals.towing) if (own[index]) tow(own[index]);
  if (save.deals.doctor) callDoctor();
  closet.show(closet.outfit);
  // Quien ya le dio su número no se vuelve a presentar.
  for (const { who } of crowd.acquaintances()) if (inbox.of(fullName(who))) numbers.add(who);
  syncPickups();
  premises.dress();
  keyring.dress();
  cycle.update(0);

  const { state } = save.place;
  // Recargar no libra de nada: quien caía acaba en el hospital; quien iba detenido, en comisaría, y quien huía sigue huyendo.
  // Si iba en coche, a pie junto a él.
  const home = state === 'up' && crime.wantedLevel === 0 ? (wake === undefined ? wakingIn(save.flats) : listingOf(wake) ?? null) : null;
  const at = home ? home.door : state === 'up' && driven ? { x: driven.x, z: driven.z } : save.place;
  player.position.set(at.x, 0, at.z);
  const indoors = wake === undefined ? null : keyring.hall(wake);
  if (indoors) placePlayer(indoors.x, indoors.z, indoors.floor);
  else if (!appear(at)) resetPlayer();
  if (state === 'down') {
    health = 0;
    downFor = 3.4;
  } else if (state === 'custody') {
    arrestPlayer();
    custody!.car = driven;
  } else {
    health = Math.max(1, save.health);
    if (home) homes.arrive(home);
    if (crime.wantedLevel > 0) {
      if (!hunt.description) hunt.describe(guise());
      force.tip(at.x, at.z);
      hunt.spot(at, crime.wantedLevel);
    }
  }
  shade.refresh();
}

const clock = { last: performance.now() };
let frames = 0;
let fps = 0;
let cuts = 0;
let hudAt = performance.now();
let viewW = window.innerWidth;
let viewH = window.innerHeight;
let drive: { x: number; z: number; run: boolean } | null = null;
const shadowAt = new THREE.Vector3();
let lastCuts = -1;
let lastGhosts = -1;

iso.snapTo(new THREE.Vector3(player.position.x, player.position.y + 1, player.position.z));

const profiler = new Profiler(renderer);
/** Milisegundos de procesador que se reparten los trabajos que pueden esperar, y lo gastado en este fotograma. */
const FRAME_WORK = 10;
let frameStart = 0;
let drawing = 0;
/** Lo que puede gastar ahora un trabajo aplazable: mucho si el fotograma va sobrado, `least` si va justo. */
const spare = (most: number, least = 0.5): number => Math.max(least, Math.min(most, FRAME_WORK - drawing - (performance.now() - frameStart)));
/** Punto alrededor del que se está montando la ciudad. */
const onwardAt = new THREE.Vector2();
/** Último sitio en el que se estaba de pie y sin estorbos, y segundos empujando sin poder salir de donde se está. */
const firm = { ...SPAWN };
let wedged = 0;
const wedgedAt = { x: 0, z: 0 };

/** Devuelve al jugador a la calle, venga de donde venga. */
function rescue(): void {
  cancelRide();
  if (vehicle.occupied) {
    vehicle.occupied = false;
    vehicle.speed = 0;
  }
  for (const own of ownCars) if (![own.car.x, own.car.z, own.car.y, own.car.heading].every(Number.isFinite)) newCar(own);
  closeDialog();
  const spot = freeSpot(firm.x, firm.z, noRoom) ?? SPAWN;
  placePlayer(spot.x, spot.z);
}

/** Red de seguridad: ni posiciones imposibles ni encajado en un muro o entre dos coches. */
function keepSafe(dt: number, pushing: boolean): void {
  const { x, y, z } = player.position;
  if (![x, y, z].every(Number.isFinite)) {
    rescue();
    return;
  }
  if (!pushing || player.floor > 0 || player.aloft || player.fallen || player.tied || vehicle.occupied || ride || carrier()) {
    wedged = 0;
    return;
  }
  if (Math.hypot(x - wedgedAt.x, z - wedgedAt.z) > 0.25) {
    Object.assign(wedgedAt, { x, z });
    wedged = 0;
    if (!noRoom(x, z)) Object.assign(firm, { x, z });
    return;
  }
  // Empujar contra una pared es normal; hacerlo desde dentro de ella, no.
  wedged += dt;
  if (wedged < 1.5) return;
  wedged = 0;
  if (!strollWorld.collide(x, z, PLAYER.radius * 0.8, 0, y)) return;
  const spot = freeSpot(x, z, (a, b) => strollWorld.collide(a, b, PLAYER.radius, 0), 12);
  if (spot) player.reset(spot.x, spot.z, from(y, () => world.groundAt(spot.x, spot.z)));
}

const loop = new SteadyLoop(rescue);
/** La gráfica se ha reiniciado: hasta que vuelva no se dibuja ni corre el tiempo. */
let blind = false;
renderer.domElement.addEventListener('webglcontextlost', () => {
  blind = true;
  releaseInput();
  notify('La tarjeta gráfica se ha reiniciado. Recuperando la imagen…', 6000);
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  blind = false;
  // Lo que se pintó dentro de la gráfica se ha perdido: hay que volver a pintarlo.
  clouds.forget();
  skyReflection = mirrorSky();
  scene.environment = skyReflection;
  applySharpness();
  shade.refresh();
});

function frame(): void {
  // Lo primero, pedir el siguiente: pase lo que pase en este, la imagen no se queda parada.
  requestAnimationFrame(frame);
  const now = performance.now();
  const took = now - clock.last;
  const dt = Math.min(took / 1000, 0.05);
  clock.last = now;
  frameStart = now;
  // Fuera del dibujo: con el mapa abierto no se dibuja la calle, y el ratón se quedaba capturado.
  tendMouse();
  // En pausa se para todo; con la rueda abierta, el tiempo va despacio.
  if (blind) return;
  if (menu.open || mapScreen.pausing) sound.hush();
  loop.run(() => {
    profiler.frame(() => { if (!menu.open && !mapScreen.pausing) step(wheel.open ? dt * 0.2 : dt, now); }, mapScreen.pausing ? () => {} : draw);
    if (!menu.open && !mapScreen.pausing) keepPace(took, performance.now() - now, now);
  });
}

/** Las luces puntuales, en el orden en que las lee Three.js. Se ponen todas al arrancar: añadir una después obligaría a compilarlo todo otra vez. */
const pointLights: THREE.PointLight[] = [];
scene.traverse((o) => { if (o instanceof THREE.PointLight) pointLights.push(o); });

function draw(): void {
  const since = performance.now();
  renderer.info.reset();
  world.cull(activeCamera(), player.position.x, player.position.z);
  countLamps(pointLights);
  // El menú de pausa tapa la calle entera: se sigue preparando el fotograma, pero no se pinta. Al cerrarlo se dibuja antes de que se vea.
  finish.veil = homeLife.bare ? player.outline : null;
  if (!menu.open) finish.render(scene, activeCamera());
  shade.restore();
  if (!menu.open) drawFinder();
  drawing = Math.min(performance.now() - since, 6);
}

const eyesAt = new THREE.Vector3();
/** Cámara a ras de suelo; va antes que lo que depende de dónde se mira. */
function updateGroundView(dt: number, inside: boolean, aiming: boolean): void {
  const ground = is3d();
  sky.visible = ground;
  // Desde arriba no se ve el cielo: las nubes esperan. La primera vuelta se pinta siempre, para tenerla lista.
  if (ground || !clouds.ready) clouds.update(renderer, ground ? dt : 0, weather.cloud, cycle.orb);
  // Desde arriba el autobús va sin techo; a ras de suelo, con él.
  const bus = myBus ?? (vehicle.occupied ? buses.running.find((b) => b === vehicle) : undefined);
  if (bus) bus.parts.roof.visible = ground;
  if (ground) {
    const ridden = vehicle.occupied ? vehicle : carrier();
    // Al saltar, la mirada sube con los pies.
    from(player.position.y, () => view.update(dt, {
      position: ridden && !ride ? eyesFoot.set(ridden.x, ridden.y, ridden.z) : (homeLife.settled ? eyesFoot.set(homeLife.focus.x, 0, homeLife.focus.z) : eyesFoot.copy(player.position)).setY(player.position.y + player.jumpHeightNow - (view.close ? 0 : player.low * 0.8)),
      eyes: ridden && !ride ? ridden.overWheel(player.eyes(eyesAt)) : player.eyes(eyesAt),
      floor: player.floor,
      indoors: inside,
      aiming,
      down: player.fallen || custody !== null || away !== null,
      carriage: ridden && !ride ? { heading: ridden.heading, slope: ridden.pitch, nose: ridden.bulk.nose, speed: ridden.speed, bike: ridden.model.bike !== undefined } : null,
    }, viewWorld));
  } else view.close = false;
  player.through = view.close && !ride;
  player.gaze = ground ? view.pitch : 0;
  if (view.close) {
    // El arma va pegada a la mirada, no al vaivén de la cabeza.
    const { x, y, z } = view.camera.position;
    player.eyeRise.y = y - player.position.y - player.jumpHeightNow;
    player.eyeRise.x = (z - player.position.z) * player.facingX - (x - player.position.x) * player.facingZ;
    player.eyeRise.z = -((x - player.position.x) * player.facingX + (z - player.position.z) * player.facingZ);
  }
  player.behead(view.close && !cabinLens);
  // Con la espalda contra la pared, la cámara se le metería en la nuca.
  // Hecho un ovillo, desde sus ojos solo se vería él por dentro.
  player.root.visible = !ground || (view.close && !player.tumbling) || view.pinned !== null || (!view.close && view.boom > 0.45) || vehicle.occupied || cabinLens !== null;
}
const eyesFoot = new THREE.Vector3();
const viewWorld = {
  blocks: (x: number, z: number, radius: number, floor: number, y: number): boolean => world.blocksLens(x, z, radius, floor, y) || world.doorBlocks(x, z, radius, floor),
  groundAt: (x: number, z: number): number => world.groundAt(x, z),
  // La cota de los pies, no la de la mirada: agachado o saltando, el techo es el mismo.
  shelterAt: (x: number, z: number) => world.shelterAt(x, z, player.position.y, vehicle.occupied || carrier() !== null),
};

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

  accidents.tick(dt);
  updateJourney(dt);
  attackDelay = Math.max(0, attackDelay - dt);
  updateReload(dt);
  updateSwing(dt);
  syncEquippedWeapon();

  if (creative.on) {
    if (creative.calm) {
      crime.clear();
      hunt.clear();
    }
    for (const ammo of AMMO_CATALOG) if (inventory.count(ammo.id) < 60) inventory.add(ammo, inventory.room(ammo));
  }
  saving.update(dt);
  countFleet();
  const onFoot = !vehicle.occupied && !carrier();
  const able = downFor < 0;
  updateSlings();
  updatePhone(dt, able);
  updateCustody(dt);
  updateAway(dt);
  homes.update(dt);
  decorating.update(dt, { x: (pressed('right') ? 1 : 0) - (pressed('left') ? 1 : 0), z: (pressed('forward') ? 1 : 0) - (pressed('back') ? 1 : 0) });
  if (handsUp && (crime.wantedLevel < 1 || vehicle.occupied || ride || player.fallen || !able || mouse.left || ['forward', 'back', 'left', 'right'].some((a) => pressed(a as Action)))) handsUp = false;
  const aiming = onFoot && able && !ride && !homeLife.busy && !player.tied && !player.handling && mouse.right && !dialogOpen();
  const aim = onFoot ? aimDirection() : null;
  if (aim) player.setAim(aim.dx, aim.dz, aiming);
  limp = able ? Math.max(0, limp - dt) : 0;
  steady = steadied(steady, dt, aiming, suspect.speed);
  tipsy.update(dt, (dt * 24) / (DAY_MINUTES * 60));
  glass.update(dt);
  player.reel = tipsy.level;
  const input = drive ?? (cabDark > 0 || custody || away || homes.busy || homes.dark > 0 || decorating.open ? { x: 0, z: 0, run: false } : {
    x: (pressed('right') ? 1 : 0) - (pressed('left') ? 1 : 0),
    z: (pressed('forward') ? 1 : 0) - (pressed('back') ? 1 : 0),
    run: pressed('run') && !player.haul && !phone.open,
    speedScale: tipsy.pace * (aiming ? 0.62 : 1) * (limp > 0 ? 0.72 : 1) * (player.floor === 0 ? 1 - Math.min(0.5, world.waterAt(player.position.x, player.position.z, player.position.y) * 1.5) : 1),
  });
  if (!drive) tipsy.stagger(input);
  if (onFoot && !homeLife.busy && !ride && !creative.flying) homeLife.idle(dt, player.jumpHeightNow > 0.05 || player.tied);
  soaked.update(dt, homeLife.drenched && !bather.on);
  if (bather.on && !inYard(player.position.x, player.position.z)) bather.wear(false);
  if (vehicle.occupied) {
    wadeCar(vehicle, dt);
    const hits = vehicle.update(dt, !able ? { throttle: 0, steer: 0, brake: true } : {
      throttle: (pressed('forward') ? 1 : 0) - (pressed('back') ? 1 : 0),
      steer: tipsy.steer((pressed('right') ? 1 : 0) - (pressed('left') ? 1 : 0), dt),
      brake: pressed('jump'),
    }, traffic.around(vehicle), npcs.agents);
    runOver(hits);
    if (vehicle.crash > 1.5) crashCar(vehicle, true);
    rubSide(dt);
    if (vehicle.landed > 0) landCar(vehicle);
    // Del golpe puede haber salido despedido de la moto.
    if (vehicle.occupied) {
      player.position.set(vehicle.x, vehicle.y, vehicle.z);
      player.sit(vehicle, vehicle.steerAngle);
    }
  } else if (ride) updateRide(dt);
  else if (homeLife.busy) updateHome(dt);
  else if (nook) updateNook(dt);
  else if (cargoOpen?.trunk && downFor < 0) updateRummage(cargoOpen, dt);
  else if (!myBus) {
    if (creative.on && creative.flying) {
      const { x, z } = player.position;
      if (creative.climb(dt, (pressed('jump') ? 1 : 0) - (pressed('crouch') ? 1 : 0), input.run, world.groundAt(x, z))) land();
    }
    if (creative.flying) player.update(dt, { ...input, speedScale: input.run ? FLY.fast / PLAYER.run : FLY.speed / PLAYER.walk }, is3d() ? view : iso.basis, skyWorld);
    else if (!shedHelmet(dt, able && !player.tied && !aiming && !mouse.left && input.x === 0 && input.z === 0 && player.pace < 0.1 && player.jumpHeightNow === 0 && player.floor === 0 && crime.wantedLevel < 1)) player.update(dt, input, is3d() ? view : iso.basis, strollWorld);
    keepSafe(dt, input.x !== 0 || input.z !== 0);
    // Mantener pulsado el click izquierdo repite el ataque/disparo según la cadencia.
    if (mouse.left && !dialogOpen()) tryAttack(true);
  }

  updateReticle(aiming, aim);

  for (const car of fleet) if (car instanceof Bike && car.fallen) car.skid(dt, traffic.around(car));
  returnHelmets();
  for (const { car } of ownCars) if (!car.occupied) car.rest(dt);
  // Los aparcados también mueven sus puertas, sus intermitentes y sus ruedas pinchadas.
  for (const { car } of strangers) if (!car.occupied) car.rest(dt);
  if (job && !job.car.occupied) job.car.rest(dt);
  const armed = onFoot && able && arsenal.equipped(inventory)?.weapon.ammoId ? aimDirection() : null;
  sinceCopCar = Math.max(0, sinceCopCar - dt);
  if (trafficOn) patrols.update(dt, crime.wantedLevel, suspect, force.hunch, force.besieging(suspect) ? Math.min(5, force.unseen) : force.unseen, force.arrived);
  gunfire.left -= dt;
  shooting -= dt;
  if (trafficOn) medics.update(dt);
  updateDischarges(dt);
  spikes.update(patrols.strips, vehicle.occupied ? vehicle : null, (wheel) => {
    vehicle.shot('tyre', 0, 0, wheel);
    sound.play('hitGlass', vehicle, { gain: 0.6 });
  });
  watchDriving(dt);
  updateSirens(dt);
  if (trafficOn) traffic.update(dt, cycle.hour, npcs.agents, {
    x: player.position.x, y: player.position.y, z: player.position.z, onFoot: onFoot && able && !creative.flying && player.floor === 0 && !world.contains(player.position.x, player.position.z),
    aiming: armed !== null && player.isAiming, dirX: armed?.dx ?? 0, dirZ: armed?.dz ?? 1,
  });
  if (farTraffic) {
    farTraffic.root.visible = trafficOn;
    if (trafficOn) farTraffic.update(dt, player.position.x, player.position.z, trafficAt(cycle.hour, 10) / 10, cycle.night, (route) => traffic.adopt(route, cycle.hour));
  }
  if (train) {
    const here = player.position;
    train.update(dt, here, creative.flying ? fleet : [...fleet, here]);
    world.rolling = train.solids;
  }
  signals.advance(dt);
  signalLamps.update(cycle.night);
  if (trafficOn) {
    buses.update(dt, cycle.hour, npcs.agents, { x: player.position.x, z: player.position.z, onFoot: onFoot && able && !creative.flying && player.floor === 0 && !world.contains(player.position.x, player.position.z), aiming: false, dirX: 0, dirZ: 1 });
  }
  updateBusRide(dt);
  updateCargo(dt);
  countFleet();
  updateTrial(dt);
  updateParked(player.position.x, player.position.z);
  updateWards(player.position.x, player.position.z);
  for (const car of fleet) updateCarState(car, dt);
  // El coche propio se queda donde se dejó, pero de lejos no se dibuja.
  for (const car of displays) car.root.visible = Math.hypot(car.x - player.position.x, car.z - player.position.z) < OWN_CAR_M;
  for (const { car } of ownCars) car.root.visible = car.occupied || Math.hypot(car.x - player.position.x, car.z - player.position.z) < OWN_CAR_M;

  const px = player.position.x;
  const pz = player.position.z;
  if (dt > 0) lookOnward(dt);
  world.view = is3d() && world.zone.urban ? MIDDLE_RADIUS : 2;
  world.updateChunks(px + onward.x * 0.7, pz + onward.z * 0.7);
  distance.update(px, pz, world.regrouped, (x, z) => world.detailed(x, z));
  world.regrouped = false;
  distance.shine(cycle.night, (finish.height / 2) * activeCamera().projectionMatrix.elements[5]!);
  for (const at of world.fresh.splice(0)) paths.forget(...at);
  // Tumbado, se va montando el sitio donde se va a levantar.
  if (downFor >= 0) world.prefetch(SPAWN.x, SPAWN.z, 5);
  else if (!journey) {
    // Conduciendo se prepara lo que va a estar delante dentro de un par de segundos.
    const ahead = vehicle.occupied ? vehicle.speed * 2.2 : 0;
    onwardAt.set(px + Math.sin(vehicle.heading) * ahead, pz + Math.cos(vehicle.heading) * ahead);
    // De pasajero, lo mismo hacia donde se va: si no, los trozos de al lado había que montarlos de golpe al llegar.
    const borne = !vehicle.occupied && Math.hypot(passed.vx, passed.vz) > 8;
    if (borne) onwardAt.set(px + passed.vx * 2.2, pz + passed.vz * 2.2);
    // Si ya falta alguno alrededor, más deprisa y según lo que dure el fotograma, que en un equipo lento son menos por
    // segundo: el que no llegue a tiempo se monta entero de una vez.
    // En pleno tiroteo, a pie, solo lo de alrededor: el fondo de la ciudad se sigue montando cuando se callen las armas.
    if (world.settled) world.prefetch(onwardAt.x, onwardAt.y, spare(vehicle.occupied || borne || carrier() ? 5 : 3, 1), undefined, !(onFoot && shooting > 0));
    else world.prefetch(onwardAt.x, onwardAt.y, spare(6, Math.min(12, dt * 200)));
  }
  distance.grow(performance.now() + spare(1, 0.3));
  paths.work(spare(1.5));
  moveLamps(px, pz);
  paths.obstacles = fleet.filter(carStopped);
  const moving = fleet.filter((car) => !carStopped(car));
  npcs.syncPopulation(world.npcSpawns);
  syncPickups();
  suspect.x = px;
  suspect.z = pz;
  suspect.floor = homes.here ? ALOFT : player.floor;
  suspect.inCar = vehicle.occupied || carrier() !== null;
  suspect.afloat = homeLife.swimming;
  suspect.speed = suspect.afloat ? homeLife.pace : vehicle.occupied ? Math.abs(vehicle.speed) : carrier() ? Math.abs(carrier()!.speed) : player.pace;
  suspect.armed = onFoot && arsenal.equippedId !== null;
  suspect.alive = able && !custody && !away;
  suspect.down = player.fallen;
  suspect.yields = handsUp;
  suspect.crouched = player.low > 0.25;
  suspect.aims = player.isAiming && suspect.armed && arsenal.equipped(inventory)?.weapon.ammoId ? { dx: player.facingX, dz: player.facingZ } : undefined;
  // De noche se ve menos, y a quien va cambiado hay que tenerlo delante.
  suspect.sight = (hunt.recognised(guise()) ? 24 : 7) * (1 - 0.3 * cycle.night);
  const watch = force.update(dt, crime.wantedLevel, suspect);
  const held = onFoot ? arsenal.equipped(inventory)?.weapon : undefined;
  presence.x = px;
  presence.z = pz;
  presence.floor = homes.here ? ALOFT : player.floor;
  presence.speed = suspect.speed;
  presence.weapon = !held ? 'none' : held.ammoId ? 'gun' : 'melee';
  presence.slung = onFoot && !held && openCarry.shown;
  presence.aiming = player.isAiming;
  const facing = aimDirection();
  presence.dirX = facing.dx;
  presence.dirZ = facing.dz;
  // Metiéndose en el coche ya cuenta como dentro: nadie se pega con quien está a medio sentar.
  presence.inCar = vehicle.occupied || carrier() !== null || ride?.stage === 'haul' || ride?.stage === 'in';
  presence.alive = able;
  presence.hour = cycle.hour;
  presence.wanted = crime.wantedLevel;
  presence.cars = moving;
  presence.look = playerLook();
  presence.ahead = onward.x || onward.z ? { x: px + onward.x, z: pz + onward.z } : undefined;
  updatePlaces(px, pz);
  crowd.populate(world.zone.population - crews.size, presence, dt);
  crowd.update(dt, presence);
  player.express(dt, { mood: playerMood(), text: crowd.playerSay?.text });
  updateHeist(dt);
  updateCorners(dt);
  updateBreakIn(dt);
  gatherView.update([...crowd.parties, { balls: crowd.scenes.fruit }]);
  npcs.update(dt, crowdWorld, px, pz, moving);
  if (onFoot && able && !ride && !homeLife.settled && !homeLife.riding && !player.tied) {
    const body = { x: player.position.x, z: player.position.z, floor: player.floor };
    npcs.partFrom(body, dt, crowdWorld, strollWorld);
    let touching = false;
    if (player.jumpHeightNow < OVER_M) for (const a of npcs.agents) {
      // Los cuerpos estorban: se rodean o se saltan.
      if (!a.active || (a.alive && a.down <= 0) || a.fling || a.seat || a.litter || a.floor !== player.floor || Math.abs(a.x - body.x) > 2 || Math.abs(a.z - body.z) > 2 || Math.abs(a.y - player.position.y) > 1.2) continue;
      const lie = npcView.lie(a.id);
      if (lie && stepOver.over) touching = touches(body, lie) || touching;
      else if (lie) touching = roundBody(body, lie, dt, (x, z) => !strollWorld.collide(x, z, 0.24, body.floor) && Math.abs(strollWorld.groundAt(x, z) - strollWorld.groundAt(body.x, body.z)) < 0.4) || touching;
    }
    stepOver.update(body, dt, touching, input.x !== 0 || input.z !== 0);
    player.position.x = body.x;
    player.position.z = body.z;
    // Ante un maletero manda el gesto: se arrima y se echa atrás.
    if (!cargoOpen?.trunk) {
      player.root.position.x = body.x;
      player.root.position.z = body.z;
    }
  }
  updateHalls(dt);
  world.updateGates(dt, { x: px, z: pz, floor: player.floor, car: vehicle.occupied }, crime.wantedLevel > 0 ? force.officers : NOBODY, (gate, open) => sound.play(open ? 'doorOpen' : 'doorShut', gate.def, { gain: gate.def.kind === 'car' ? 0.6 : 0.4 }));
  premises.update(dt);
  shopMarks.update(dt);
  saleMarks.update(dt);
  haulage.update(dt);
  keyring.update(dt);
  gunRack.update(px, pz);
  lifts.update(dt, player.position, homeLife.riding, force.officers, force.besieging(suspect)?.id);
  meetings.update(dt, presence);
  visits.update(dt, presence);
  tasks.update(dt, presence);
  raids.update(dt, presence, crime.wantedLevel < 1);
  crews.update(dt, presence);
  updateDoorman();
  world.updateDoors(dt, vehicle.occupied || carrier() ? null : { x: px, z: pz, floor: player.floor }, npcs.agents, (at, open) => {
    sound.play(open ? 'doorOpen' : 'doorShut', at, { gain: 0.4, ...(open ? {} : { delay: 0.28 }) });
  }, cycle.hour);
  settleFallen();
  if (watch.arrest) arrestPlayer();
  else if (watch.fine) ticketPlayer();
  updateHealth(dt);

  updateOpenCarry(dt, onFoot);

  updateStretcher(dt);
  updateStopScreen(dt, player.position.x, player.position.z);
  const everyone = [...npcs.agents, ...traffic.drivers, ...buses.people, ...cargo.people];
  shopLife.update(dt, () => world.localRooms(), { x: px, z: pz }, cycle.hour, cycle.night, spare(2), npcs.agents);
  if (paths.lazy) npcView.patience = arrivalFor >= 0 ? 14 : spare(3, 0);
  npcView.sync([...everyone, ...shopLife.people], dt, activeCamera().quaternion, (a) => inShot(a) && !(a.seat && !a.aboard && a.seat.kind !== 'bus' && !a.seat.dressed) && !clubAt(a.x, a.z)?.ghosted, upAbove);
  dogs.update(npcs.agents, { x: px, z: pz }, dt);
  const me: Speaker = { id: -1, active: onFoot, x: px, z: pz, floor: player.floor, say: crowd.playerSay };
  // Lo que se dice en una discoteca no se oye desde la calle, ni al revés.
  if (player.dancing && !canDance()) player.dancing = null;
  const clubHere = clubAt(px, pz);
  const heard = everyone.filter((a) => !a.say || !a.active || clubAt(a.x, a.z) === clubHere);
  bubbles.sync([...heard, me], px, pz, player.floor, (id) => {
    if (id < 0) headAt.copy(player.position).setY(player.position.y + 2);
    else if (!npcView.headPoint(id, headAt)) return null;
    headAt.project(activeCamera());
    if (Math.abs(headAt.x) > 1 || Math.abs(headAt.y) > 1 || headAt.z > 1) return null;
    return [(headAt.x * 0.5 + 0.5) * window.innerWidth, (0.5 - headAt.y * 0.5) * window.innerHeight];
  });
  // Mientras te ven no se olvidan de ti.
  if (hunt.update(dt, crime.wantedLevel, watch.seen, player.position, guise(), !force.arrived)) {
    crime.heat = 0;
    notify(hunt.warrant > 0 ? 'Los has perdido, pero queda una orden de busca: cámbiate de ropa.' : 'Los has perdido.', 3600);
  }
  checkWarrant(dt);
  updateOverheard(dt);

  const inside = !vehicle.occupied && !creative.flying && (homes.here ? homes.roofed(px, pz) : world.contains(px, pz) && !world.openAir(px, pz));
  sound.listen(px, pz, is3d() ? view.right : iso.basis.right, inside);
  sound.drive({
    running: vehicle.occupied,
    x: vehicle.x,
    z: vehicle.z,
    speed: vehicle.speed,
    throttle: vehicle.occupied ? vehicle.throttle : 0,
    slip: vehicle.occupied ? vehicle.slip : 0,
    pitch: vehicle.model.bike ? (vehicle.kind === 'cruiser' ? 0.85 : vehicle.kind === 'scooter' ? 1.9 : 1.5) : 1,
    cobbles: world.surfaceAt(vehicle.x, vehicle.z) === 'setts' || world.stepsAt(vehicle.x, vehicle.z),
  }, dt);
  updateDayNight(dt, inside, decorating.at ?? player.position);
  // Con poca luz o lloviendo, quien conduce lleva las luces puestas.
  const dusk = Math.max(cycle.night > 0.25 ? Math.min(1, cycle.night * 1.3) : 0, weather.rain * 0.22);
  const lit = fleet.filter((car) => {
    car.shine(dt, dusk > 0.05 && (car.occupied || car.kind === 'bus' || traffic.driverOf(car) !== null));
    return car.lit;
  });
  if (dusk > 0.02) stops.update(lit, dt, lightStop);
  const rises = new Map(dusk > 0.02 ? lit.map((car) => [car, from(car.y, () => riseAhead(car, (x, z) => world.groundAt(x, z)))] as const) : []);
  shineOn(lit, cameraTarget, dusk, stops, (car) => rises.get(car) ?? [0, 0, 0, 0]);
  beams.update(lit.map((car) => ({ root: car.root, nose: car.bulk.nose, single: car.model.bike !== undefined, stop: stops.of(car).at, rise: rises.get(car) })), dusk);
  rain.update(dt, cameraTarget, inside ? 0 : weather.rain, SKY);
  leaves.update(dt, wind.value, player.position, weather.wet);
  leaves.mesh.visible = cabinLens === null;
  wind.value += dt;
  if (is3d()) {
    world.showSolid(player.position);
    cuts = 0;
  } else {
    // Bajo un puente se pisa la calle, no el tablero.
    cuts = from(vehicle?.occupied ? vehicle.y : player.position.y, () => world.updateCutaway(px, pz, player.floor, iso.camera.position, creative.altitude));
    if (train) train.reveal(cameraTarget, iso.camera.position);
  }
  if (homes.view(is3d(), iso.camera.position, decorating.at ?? player.position)) shade.refresh();
  player.setSilhouette(!is3d() && !vehicle.occupied && !ride && !carrier());

  shake.multiplyScalar(Math.exp(-14 * dt));
  if (stageAt) cameraTarget.copy(stageAt);
  else cameraTarget.set(px, player.position.y + 1.0, pz).add(shake);
  updateGroundView(dt, inside, aiming);
  // Dentro de un edificio ya se abren los muros; fuera, la cámara se asoma si
  // un talud o un muro de contención tapa al jugador.
  iso.follow(cameraTarget, dt, inside ? undefined : (from) => world.terrainHides(cameraTarget, from));
  const lens = activeCamera() as THREE.PerspectiveCamera;
  if (settings.sway && tipsy.level > 0) {
    const { roll, yaw, pitch } = tipsy.sway();
    lens.rotateZ(roll);
    lens.rotateY(yaw);
    lens.rotateX(pitch);
    lens.updateMatrixWorld();
  }
  burnRubber(dt);
  fallenParts.update(dt, (x, z, y) => world.restAt(x, z, y), (x, z, y) => world.collide(x, z, 0.3, 0, y));
  fx.update(dt, (finish.height / 2) * lens.projectionMatrix.elements[5]!, 1 - cycle.night);
  const eye = is3d() ? 6 : iso.camera.position.distanceTo(cameraTarget);
  mistUniforms.uMistFocus.value.set(px, player.position.y, pz, eye);
  mistUniforms.uMistAir.value.z = wind.value;

  shadowAt.set(px, player.position.y, pz);
  // A ras de suelo interesa lo que se tiene delante.
  if (is3d()) shadowAt.addScaledVector(view.forward, SPAN * 0.55);
  const shifted = shade.follow(shadowAt, cycle.sunOffset);
  const npcInShadow = npcs.agents.some(
    (a) => a.active && Math.abs(a.x - shadowAt.x) <= SPAN + 2 && Math.abs(a.z - shadowAt.z) <= SPAN + 2,
  );

  if (cuts !== lastCuts || world.ghostIds.length !== lastGhosts) {
    lastCuts = cuts;
    lastGhosts = world.ghostIds.length;
    shade.refresh();
  } else if (npcInShadow || moving.length > 0 || shifted) shade.stir();

  spotted = watch.seen;
  const chart = mapNow();
  if (guide.update(dt, chart.me, vehicle.occupied, chart.facing)) notify('Has llegado a tu destino.', 2600);
  minimap.draw(chart, dt);
  frames += 1;
  if (now - hudAt > 120) {
    fps += (frames / ((now - hudAt) / 1000) - fps) * (fps === 0 ? 1 : 0.3);
    hudAt = now;
    frames = 0;
    updateHud(inside);
  }
}

const dogNameOf = (a: NpcAgent): string => lifeOf(a.who ?? a.id).dog ?? 'su perro';

/** Qué se puede hacer aquí y con qué tecla. */
function promptsAt(px: number, pz: number): Prompt[] {
  const key = (action: Action, text: string, bad = false): Prompt => ({ key: bindings.name(action), text, ...(bad ? { crime: true } : {}) });
  if (!settings.hints || downFor >= 0 || dialogOpen() || ride || player.tied || crowd.corners.card) return [];
  if (homeLife.busy) {
    const { use, grab: other, move } = homeLife.doing();
    return [...(use ? [key('use', use)] : []), ...(other ? [key('grab', other)] : []), ...(move ? [key('back', move)] : [])];
  }
  if (creative.flying) return [key('jump', 'Subir'), key('crouch', 'Bajar'), key('run', 'Rápido'), key('fly', 'Dejar de volar')];
  if (vehicle.occupied) {
    if (vehicle.fuse >= 0) return [key('use', '¡Sal, que arde!', true)];
    return Math.abs(vehicle.speed) > 0.35 ? [] : [key('use', keyring.seated(vehicle) ?? 'Bajar'), key('greet', 'Bocina'), key('view', 'Cámara'), ...(garageAt(px, pz) ? [key('ask', 'Hablar con el mecánico')] : []), ...(official(vehicle.kind) ? [key('provoke', 'Sirena')] : []), ...(vehicle instanceof Bus ? [key('provoke', vehicle.ajar ? 'Cerrar puertas' : 'Abrir puertas')] : [])];
  }
  if (myBus) {
    const next = buses.nextStop(myBus);
    if (seatIn && !seatIn.sit) return [];
    if (myBus.stage === 'dwell') return [key('use', 'Bajar aquí')];
    return [key('use', `${alighting ? 'Parada solicitada' : 'Pedir parada'}${next ? `: ${next.name}` : ' al final de la línea'}`)];
  }
  if (nook && nook.car.fuse >= 0) return nook.p < 1 ? [] : [key('use', '¡Sal, que arde!', true)];
  if (nook) return nook.p < 1 ? [] : [...(Math.abs(nook.car.speed) > 3 ? [] : [key('use', 'Salir')]), key('grab', 'Ver la carga')];
  if (picking) return [key('use', 'Fijar el perno', true)];
  if (searching) return [];
  if (homes.here) {
    const use = visits.prompt(presence) ?? homes.promptIn({ x: px, z: pz });
    return [...(use ? [key('use', use)] : []), ...(homes.mine ? [key('grab', 'Decorar')] : [])];
  }
  if (crowd.nabbable(presence)) return [key('rob', 'Agarrar al ladrón')];
  const van = vanAtHand(px, pz);
  if (crowd.held) return [...(van ? [key('use', 'Meter detrás', true)] : []), key('grab', 'Soltar')];
  if (van && !busAtHand(px, pz) && !crowd.mark(presence, true) && !crowd.seizable(presence)) return [key('use', 'Subir detrás'), key('grab', 'Abrir la carga')];
  const list: Prompt[] = [];
  if (canDance()) list.push(key('provoke', player.dancing ? 'Cambiar de paso' : 'Bailar'));
  const bus = busAtHand(px, pz);
  const car = carAtHand(px, pz);
  const shop = world.shopAt(px, pz, player.floor);
  const garage = garageAt(px, pz);
  if (crowd.mark(presence, true)) list.push(key('use', 'Quitarle el dinero', true));
  if (crowd.seizable(presence)) list.push(key('grab', 'Secuestrar', true));
  else if (player.floor === 0 && keyring.prompt({ x: px, z: pz }, world.lockedAt(px, pz, 0)?.def.id)) return [key('use', keyring.prompt({ x: px, z: pz }, world.lockedAt(px, pz, 0)?.def.id)!)];
  else if (world.lockedAt(px, pz, player.floor)) {
    const { club } = world.lockedAt(px, pz, player.floor)!.def.fit ?? {};
    list.push(club ? key('use', `Cerrado hasta las ${clockText(club.hours[0])}`) : key('use', 'Forzar la cerradura', true));
  }
  else if (stashNear()) list.push(key('use', STASHES[stashNear()!.stash.kind].prompt, true));
  else if (tasks.prompt(presence)) return [key('use', tasks.prompt(presence)!)];
  else if (homeLife.prompt(presence)) return [key('use', homeLife.prompt(presence)!)];
  else if (meetings.prompt(presence)) return [key('use', meetings.prompt(presence)!)];
  else if (premises.prompt(px, pz)) return [key('use', premises.prompt(px, pz)!)];
  else if (homes.prompt({ x: px, z: pz })) return [key('use', homes.prompt({ x: px, z: pz })!)];
  else if (garage) list.push(key('use', garage.car ? `Arreglar o tunear ${garage.car.model.bike ? 'la moto' : 'el coche'}` : 'Hablar con el mecánico'));
  else if (bus) return [key('use', `Subir a la línea ${bus.line.ref} (${FARE} €)`), key('rob', 'Robar el autobús', true)];
  else if (trunkAtHand(px, pz)) list.push(key('use', 'Abrir el maletero'));
  else if (car) {
    const taken = traffic.driverOf(car) !== null || (!careOf(car).stolen && (traffic.owned(car) || isStranger(car) || official(car.kind)));
    list.push(key('use', taken ? `Robar ${CAR_MODELS[car.kind].name}` : `Subir: ${CAR_MODELS[car.kind].name}`, taken));
  } else if (droppedNear()) list.push(key('use', `Coger ${droppedNear()!.slot.item.name.toLowerCase()}`));
  else if (dealerAt(px, pz)) list.push(key('use', 'Ver lo que hay en venta'));
  else if (shop && glass.prompt) list.push(key('use', glass.prompt));
  else if (shop) list.push(key('use', { gunshop: 'Ver el escaparate', clothes: 'Probarte ropa', barber: 'Arreglarte el pelo', store: 'Pedir algo', bar: 'Pedir algo' }[shop.def.kind as ShopKind]));
  else if (pickupNear()) list.push(key('use', 'Recoger el arma', true));
  else if (crowd.corners.prompt(presence)) return [...list, key('use', crowd.corners.prompt(presence)!), ...(crowd.mark(presence) ? [key('rob', 'Atracar', true)] : [])];
  else if (player.floor === 0 && dogs.within(px, pz, 1.7)) list.push(key('use', `Acariciar a ${dogNameOf(dogs.within(px, pz, 1.7)!)}`));
  else if (glass.prompt) list.push(key('use', glass.prompt));
  const clerk = crowd.clerkAt(presence);
  if (clerk && crowd.tillLeft(clerk) < 1) list.push(key('rob', 'Atracar la caja', true));
  else if (!shop && crowd.mark(presence)) list.push(key('rob', 'Atracar', true));
  if (list.length > 1) return list;
  const near = crowd.approach(presence);
  if (!near) return list;
  const name = crowd.nameOf(near);
  if (loot?.owner === near && loot.who === near.who) list.push(key('greet', `Devolver ${loot.cash} €`));
  else {
    const doing = crowd.doing(near);
    list.push(key('greet', `${name ? `Hablar con ${name}` : 'Saludar'}${doing ? ` · ${doing}` : ''}`), key('ask', 'Preguntar'));
  }
  if (crowd.pocket(presence)?.behind) list.push(key('rob', 'Meter mano al bolsillo', true));
  return list;
}

/** Lo que se sabe de la búsqueda cuando no lo ven. */
function huntNote(): { text: string; left: number; safe: boolean } | null {
  const { zone } = hunt;
  if (crime.wantedLevel < 1 || spotted || !zone) return null;
  const unknown = !hunt.recognised(guise());
  const out = Math.hypot(player.position.x - zone.x, player.position.z - zone.z) > zone.r;
  return { text: unknown ? 'Así no te reconocen' : out ? 'Fuera de la zona' : `Buscan ${hunt.wantedFor}`, left: hunt.left, safe: unknown || out };
}

function updateHud(inside: boolean): void {
  minimap.label(mapNow());
  const px = player.position.x;
  const pz = player.position.z;
  const owned = arsenal.equipped(inventory);
  const ammo = owned ? ammoById(owned.weapon.ammoId) : null;
  hud.update({
    health, money: wallet.balance, stars: crime.wantedLevel, spotted, hunt: huntNote(), hour: cycle.label,
    weapon: owned && !vehicle.occupied ? {
      name: owned.weapon.name.replace(' (sin registrar)', ''), note: owned.legal ? `Licencia ${owned.serial}` : 'Sin licencia', image: thumbs.get(owned.weapon.id), illegal: !owned.legal,
      clip: ammo ? arsenal.loaded(owned.weapon.id) : null, reserve: ammo ? inventory.count(ammo.id) : 0, reloading: reload !== null,
    } : null,
    car: vehicle.occupied ? { name: CAR_MODELS[vehicle.kind].name, kmh: Math.abs(vehicle.speed) * 3.6, health: vehicle.health } : null,
    prompts: promptsAt(px, pz),
  });
  if (debugPanel.hidden) return;
  const { calls, triangles } = renderer.info.render;
  debugPanel.textContent = `${fps.toFixed(0)} FPS   ${calls} llamadas   ${Math.round(triangles / 1000)} k triángulos\n`
    + `x ${px.toFixed(1)}  z ${pz.toFixed(1)}  y ${player.position.y.toFixed(2)}   ${inside ? `edificio ${world.buildingAt(px, pz)?.def.id} planta ${player.floor + 1} corte ${cuts}` : 'calle'}`;
}

/** La primera vez, un recordatorio breve de lo imprescindible. */
function firstSteps(): void {
  if (store.getItem('cta-visto') === '1') return;
  store.setItem('cta-visto', '1');
  const line = (actions: readonly Action[], text: string): HTMLElement => h('div', {}, ...actions.map((a) => keycap(bindings.name(a))), h('span', {}, text));
  const card = h('div.hint', {}, h('h2', {}, 'Lo imprescindible'), line(['forward', 'left', 'back', 'right'], 'moverse'), line(['run'], 'correr'),
    line(['use'], 'usar lo que tengas delante'), line(['wheel'], 'armas'), line(['view'], 'cambiar de cámara'), h('div', {}, keycap('Esc'), h('span', {}, 'controles y ayuda')));
  ui.append(card);
  window.setTimeout(() => card.classList.add('gone'), 14000);
  window.setTimeout(() => card.remove(), 14600);
}

// --------------------------------------------------------------- redimension

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  iso.resize(window.innerWidth, window.innerHeight);
});

// --------------------------------------------------------------- API de prueba

interface CtaApi {
  ready: boolean;
  /** De golpe y sin preparar el sitio: solo para pruebas. */
  teleport(x: number, z: number, floor?: number): void;
  /** Como desde el mapa del modo creativo: funde a negro mientras monta el destino. */
  travel(x: number, z: number): void;
  /** Sigue en marcha un viaje, o la pantalla aún no se ha aclarado. */
  travelling(): boolean;
  project(x: number, y: number, z: number): [number, number];
  /** Coloca a un vecino con un gesto y un carácter; `faceDeg` 0 mira a +Z. */
  stage(id: number, x: number, z: number, faceDeg: number, gesture?: NpcAgent['gesture'], traits?: Partial<Traits>, seconds?: number): void;
  /** El vecino tal cual, para retocarlo a mano en las pruebas. */
  agent(id: number): NpcAgent | undefined;
  /** Los cuatro pilares de un vecino: su día, cómo está, lo que recuerda y con quién anda. */
  psyche(id: number): object | null;
  bench(frames?: number): number;
  /** Mide fotogramas reales: lógica, dibujo y gráfica por separado. */
  profile(frames?: number): Promise<Profile>;
  readonly scene: THREE.Scene;
  readonly map: MapScreen;
  readonly wetness: typeof wetness;
  readonly phone: Phone;
  readonly apps: PhoneApps;
  readonly guide: Guide;
  readonly renderer: THREE.WebGLRenderer;
  readonly finish: Finish;
  /** Las viviendas, para las pruebas. */
  readonly homes: HomeDesk;
  advance(steps?: number, dtMs?: number): void;
  /** Llama al tren y dice por dónde va. */
  train(): { stage: string; nose: number; speed: number } | null;
  /** Qué hay en un punto: cota y, si algo estorba, la planta del obstáculo. */
  probe(x: number, z: number, radius?: number): { y: number; hit: boolean; solids: (readonly { x: number; z: number }[])[] };
  drive(x: number, z: number, steps?: number): void;
  /** Giro e inclinación en grados y distancia en metros. */
  look(yawDeg: number, pitchDeg: number, distance: number): void;
  /** Pasa a la cámara siguiente. */
  /** Para mirarlo por todos lados al comprobar una postura. */
  readonly player: Player;
  readonly lens: THREE.PerspectiveCamera;
  cycleView(): void;
  /** Pone una de las tres cámaras. */
  view(mode: ViewMode): void;
  /** Hacia dónde mira la cámara a ras de suelo, en grados. */
  gaze(yawDeg: number, pitchDeg: number): void;
  /** Botón del ratón, sin ratón. */
  hold(button: 'left' | 'right', on: boolean): void;
  /** Cámara clavada a la altura de una persona; `compass`, en grados desde el norte, como en los mapas. */
  eye(x: number, z: number, compass: number, pitch?: number, height?: number): void;
  setHour(hour: number): void;
  /** Quita o devuelve el tráfico, para comparar el rendimiento. */
  traffic(on: boolean): void;
  /** Coloca el coche parado; rumbo en grados. */
  park(x: number, z: number, headingDeg: number): void;
  /** ¿Es calzada fuera de un paso? Para contar a quien cruza por donde no toca. */
  jaywalk(x: number, z: number): boolean;
  /** Lleva a otro sitio el coche en el que va el jugador, con él dentro. */
  ferry(x: number, z: number, headingDeg: number): void;
  readonly story: Story;
  /** Le quita salud al coche del jugador: con 999 empieza a arder. */
  premises: PremisesDesk;
  tasks: Tasks;
  raids: Raids;
  crews: Crews;
  keyring: Keys;
  lifts: Lifts;
  meetings: Meetings;
  visits: Visits;
  harm(amount: number): void;
  /** Fija el cielo de golpe; sin nada, vuelve a cambiar solo. */
  sky(kind: Sky | null): void;
  /** Deja ahí, como propio, uno de los que hay en venta. */
  give(id: string, x: number, z: number, headingDeg: number): void;
  /** Volumen de salida y cuántas veces ha sonado cada cosa. */
  sound(): { state: string; peak: number; rms: number; sirens: number; played: Record<string, number> };
  /** Dinero en el bolsillo. */
  money(value: number): void;
  /** Vehículos con cosas guardadas, y abrir o cerrar de golpe todos los maleteros para mirarlos. */
  trunks(): { kind: string; x: number; z: number; holds: string[] }[];
  boot(open: boolean): void;
  /** Prepara el coche propio de ese modelo sin pasar por el taller. */
  tune(kind: CarKind, tuning: Partial<Tuning>): void;
  /** Monta al momento el grupo número `index`. */
  party(index: number): void;
  /** Va a un rincón y, si se dice, empieza uno de sus incidentes. */
  corner(id: string, incident?: string): string[];
  /** Empieza ya un suceso de los de día o de noche. */
  event(kind: SceneKind): boolean;
  /** La misma cara para todos, para compararlas; sin nada, la suya. */
  mood(name?: Mood): void;
  /** Un vecino le da el tirón a otro o, sin víctima, al jugador. */
  heist(thief: number, victim?: number): void;
  /** Pone delante un coche patrulla parado, para verlo de cerca; con luces o sin ellas. */
  unit(index: number, x: number, z: number, headingDeg: number, lit: boolean): void;
  /** Pone en fila agentes a pie, de la Ronda Local o de la Policía Central, y devuelve quiénes son. */
  squad(x: number, z: number, count: number, national: boolean, first?: number): number[];
  /** Fija el nivel de alerta (0–100). */
  heat(value: number): void;
  /** Copas ya en la sangre. */
  drunk(units: number): void;
  arm(weaponId: string): void;
  pick(sx: number, sy: number): Array<Record<string, unknown>>;
  state(): {
    /** Suceso en marcha. */
    event: { kind: string; step: string; cast: number[] } | null;
    x: number;
    z: number;
    y: number;
    floor: number;
    cuts: number;
    fps: number;
    camera: { yaw: number; pitch: number; distance: number };
    draws: number;
    triangles: number;
    ride: string | null;
    corners: { crew: number; card: unknown; goal: unknown; incident: string | null };
    fallen: boolean;
    picking: { at: number; centre: number; width: number; pin: number; slips: number } | null;
    locked: number[];
    building: number | null;
    ghosts: number[];
    cam: [number, number, number];
    vehicle: { x: number; y: number; z: number; pitch: number; heading: number; speed: number; occupied: boolean; health: number; flat: boolean[]; fuse: number; wrecked: boolean };
    traffic: { out: boolean; driver: number | null; x: number; z: number; speed: number; wait: number; panic: number; health: number; wrecked: boolean; occupied: boolean; kind: string; stage: string; owner: number | null; siren: boolean; halt: boolean; chasing: string | null }[];
    health: number;
    police: { id: number; x: number; z: number; aiming: boolean; shots: number; say: string | null; down: number; alive: boolean; seat: boolean; national: boolean }[];
    money: number;
    heat: number;
    wanted: number;
    /** Búsqueda en curso, lo que se le imputa y las tiras de pinchos puestas. */
    hunt: { left: number; warrant: number; r: number | null; seen: boolean; unseen: number; charges: string[]; strips: Vec2[]; custody: boolean; hands: boolean };
    dialog: 'map' | 'closed' | 'shop' | 'menu' | 'wheel';
    parties: { kind: string; members: number[]; landed: number; balls: number }[];
    fugitive: number | null;
    pickups: string[];
    /** Lo que lleva encima y lo que ha dejado en el suelo. */
    carried: string[];
    dropped: { id: string; x: number; z: number; rounds: number }[];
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
  homes,
  map: mapScreen,
  wetness,
  phone,
  apps,
  guide,
  ready: true,
  scene,
  renderer,
  finish,
  mood(name) { npcView.posed = name; },
  profile: (count) => profiler.measure(count),
  teleport(x: number, z: number, floor = 0): void {
    cancelRide();
    const y = world.groundAt(x, z);
    player.reset(x, z, y);
    if (floor > 0) {
      player.position.y = y + floor * FLOOR_M + 0.04;
      player.floor = floor;
    }
    iso.snapTo(new THREE.Vector3(x, y + 1 + floor * FLOOR_M, z));
  },
  travel(x, z) { journey = { x, z, name: 'el destino', left: 4 }; },
  travelling: () => journey !== null || arrivalFor >= 0 || arrivalDark > 0,
  stage(id, x, z, faceDeg, gesture, traits, seconds) {
    const agent = npcs.agents.find((a) => a.id === id);
    if (agent) crowd.stage(agent, x, z, THREE.MathUtils.degToRad(faceDeg), gesture, traits, seconds);
  },
  agent: (id) => npcs.agents.find((a) => a.id === id),
  psyche(id) {
    const agent = npcs.agents.find((a) => a.id === id);
    const m = agent && crowd.minds.get(agent);
    if (!m) return null;
    const { person, traits, emotion, phase, act, plan, deeds, fear, grudge, party, friend, life } = m;
    return { name: person.name, job: person.job, nature: life.nature, traits, emotion, phase, act, plan: plan?.id ?? null, deeds, fear, grudge, party: party?.def.kind ?? null, friend: friend?.person.name ?? null, day: dayOf(agent.who ?? agent.id, traits.owl) };
  },
  player,
  lens: view.camera,
  project(x: number, y: number, z: number): [number, number] {
    const v = new THREE.Vector3(x, y, z).project(iso.camera);
    return [(v.x * 0.5 + 0.5) * window.innerWidth, (-v.y * 0.5 + 0.5) * window.innerHeight];
  },
  bench(count = 8): number {
    const start = performance.now();
    for (let i = 0; i < count; i += 1) draw();
    return (performance.now() - start) / count;
  },
  train() {
    train?.call();
    return train && { stage: train.stage, nose: +train.nose.toFixed(1), speed: +train.speed.toFixed(1) };
  },
  probe: (x, z, radius = 0.9) => ({ y: +world.groundAt(x, z).toFixed(2), hit: world.touches(x, z, radius, 0), solids: world.solidsAt(x, z, radius) }),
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
  eye(x: number, z: number, compass: number, pitch = 4, height = 1.65): void {
    // El jugador, a la espalda: si no, se vería el mundo desde dentro de su cabeza.
    const back = THREE.MathUtils.degToRad(compass);
    api.teleport(x - Math.sin(back) * 1.6, z + Math.cos(back) * 1.6);
    view.pinned = new THREE.Vector3(x, world.groundAt(x, z) + height, z);
    view.yaw = Math.PI - THREE.MathUtils.degToRad(compass);
    view.pitch = THREE.MathUtils.degToRad(pitch);
    if (!is3d()) view.mode = 'third';
    applyDaylight();
    shade.refresh();
  },
  view: (mode) => setView(mode),
  gaze: (yawDeg, pitchDeg) => { view.yaw = THREE.MathUtils.degToRad(yawDeg); view.pitch = THREE.MathUtils.degToRad(pitchDeg); },
  hold(button, on) { mouse[button] = on; if (button === 'left' && on) tryAttack(); },
  traffic(on: boolean): void {
    trafficOn = on;
    for (const t of traffic.cars) t.car.root.visible = on && t.out;
  },
  tune(kind: CarKind, tuning: Partial<Tuning>): void {
    const own = ownCars.find((o) => o.car.kind === kind)?.car;
    if (!own) return;
    own.tune({ ...own.tuning!, ...tuning });
    careOf(own).wear?.remember();
  },
  park(x: number, z: number, headingDeg: number): void {
    newCar();
    cancelRide();
    if (vehicle.occupied) vehicle.occupied = false;
    vehicle = homeCar;
    vehicle.x = x;
    vehicle.z = z;
    vehicle.heading = THREE.MathUtils.degToRad(headingDeg);
    vehicle.settle(world);
  },
  jaywalk: (x, z) => paths.toll?.(x, z) ?? false,
  ferry(x, z, headingDeg) {
    if (!vehicle.occupied) return;
    Object.assign(vehicle, { x, z, heading: THREE.MathUtils.degToRad(headingDeg), speed: 0 });
    vehicle.settle(world);
  },
  story,
  premises,
  tasks,
  raids,
  crews,
  keyring,
  lifts,
  meetings,
  visits,
  harm(amount) { vehicle.hurt(amount); },
  sky(kind) { weather.hold(kind, true); },
  give(id, x, z, headingDeg) {
    // También cualquier modelo que no se venda, para mirarlo.
    const kind = CAR_KINDS.find((k) => k === id);
    const sale = CARS_ON_SALE.find((s) => s.id === id) ?? (kind ? { ...CARS_ON_SALE[0]!, id, kind } : undefined);
    if (!sale) return;
    deliver(sale, { x, z, heading: THREE.MathUtils.degToRad(headingDeg) });
    if (!carModels.has(sale.kind)) void loadCar(fileOf(sale.kind));
  },
  sound() {
    return { ...sound.level(), sirens: sound.sirensOn, played: Object.fromEntries(sound.played) };
  },
  money(value: number): void {
    wallet.balance = value;
  },
  trunks: () => cargo.holding().map((car) => ({ kind: car.kind, x: car.x, z: car.z, holds: cargo.of(car)!.slots.map((s) => `${s.item.id}:${s.qty}`) })),
  boot(open) {
    for (const car of fleet) if (car.trunk) {
      car.loadTrunk(['shotgun', 'smg', 'pistol'], 2);
      if (open) car.openBack(60);
      else car.shutBack();
    }
  },
  party(index: number): void {
    const party = crowd.parties[index];
    if (party) crowd.convene(party);
  },
  corner(id, incident) {
    const site = crowd.corners.sites.find((s) => s.def.id === id);
    if (!site) return crowd.corners.sites.map((s) => s.def.id);
    const what = site.def.incidents.find((k) => k.id === incident);
    if (!site.here) crowd.corners.summon(site);
    if (what) crowd.corners.begin(site, what);
    return site.def.incidents.map((k) => k.id);
  },
  event(kind: SceneKind): boolean {
    return crowd.scenes.begin(kind, presence);
  },
  heist(thief: number, victim?: number): void {
    const find = (id: number): NpcAgent | null => npcs.agents.find((a) => a.id === id) ?? null;
    const who = find(thief);
    if (who) crowd.incite(who, victim === undefined ? null : find(victim));
  },
  squad(x, z, count, national, first = 7000) {
    return Array.from({ length: count }, (_, i) => {
      const at = { x: x + i * 0.9, z };
      const agent = npcs.spawn(first + i, [at], 0, 1.6, 'police');
      Object.assign(agent, { national, resident: true });
      return agent.id;
    });
  },
  unit(index, x, z, headingDeg, lit) {
    const { car } = patrols.units[index]!.t;
    car.renew({ x, z, heading: THREE.MathUtils.degToRad(headingDeg) });
    patrols.units[index]!.t.out = false;
    car.settle(world);
    car.beacons = lit;
    car.root.visible = true;
  },
  drunk(units) {
    tipsy.sober();
    tipsy.blood = units;
  },
  heat(value: number): void {
    crime.heat = value;
    if (value > 0) raise(player.position);
    else hunt.clear();
  },
  arm(weaponId: string): void {
    const weapon = weaponById(weaponId);
    if (!weapon) return;
    // Si no hay hueco, deja la primera de su tamaño.
    const [old] = rivals(inventory, arsenal, weapon);
    if (old) dropWeapon(old.weapon.id);
    if (inventory.canAdd(weapon)) inventory.add(weapon, 1, { serial: registry.register(weapon).serial, legal: true });
    const ammo = ammoById(weapon.ammoId);
    if (ammo) inventory.add(ammo, Math.min(60, inventory.room(ammo)));
    arsenal.load(inventory, weapon);
    arsenal.equip(inventory, weaponId);
    syncEquippedWeapon();
  },
  setHour(hour: number): void {
    cycle.hour = hour;
    cycle.update(0);
    shade.refresh();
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
      event: crowd.scenes.current && { kind: crowd.scenes.current.kind, step: crowd.scenes.current.step, cast: crowd.scenes.current.cast.map((m) => m.self.id) },
      corners: { crew: crowd.corners.crew, card: crowd.corners.card, goal: crowd.corners.goal, incident: crowd.corners.sites.find((s) => s.incident)?.incident?.def.id ?? null },
      ride: ride?.stage ?? null,
      fallen: player.fallen,
      picking: picking && { at: picking.lock.at, centre: picking.lock.centre, width: picking.lock.width, pin: picking.lock.pin, slips: picking.lock.slips },
      locked: world.buildings.filter((b) => b.locked).map((b) => b.def.id),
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
        out: t.out, red: t.red, driver: t.driver?.id ?? null, x: +t.car.x.toFixed(2), z: +t.car.z.toFixed(2), speed: +t.car.speed.toFixed(2), wait: +t.wait.toFixed(1), panic: +t.panic.toFixed(1),
        health: Math.round(t.car.health), wrecked: t.car.wrecked, occupied: t.car.occupied, kind: t.car.kind, stage: t.stage, owner: t.owner?.id ?? null, siren: t.siren, halt: t.halt, chasing: t.prey === null ? null : t.prey.haste === undefined ? 'him' : 'trail',
      })),
      buses: buses.running.map((b) => ({ line: b.line.ref, x: +b.x.toFixed(2), z: +b.z.toFixed(2), speed: +b.speed.toFixed(2), stage: b.stage, next: buses.nextStop(b)?.name ?? null, s: +b.s.toFixed(1), jam: +b.jam.toFixed(1), riders: b.riders.length, open: b.open })),
      riding: myBus?.line.ref ?? null,
      waiting: [...crowd.minds.values()].filter((m) => m.spot?.kind === 'stop').length,
      lights: signalPlan.stops.map((s) => signals.light(s)).join(' '),
      health,
      police: force.officers.map((a) => ({ id: a.id, x: a.x, z: a.z, aiming: a.gun?.aiming ?? false, shots: a.gun?.shots ?? 0, say: a.say?.text ?? null, down: a.down, alive: a.alive, seat: a.seat !== undefined && a.seat !== null, national: a.national === true })),
      money: wallet.balance,
      own: ownCars.map(({ car, name, lockup }) => ({ name, lockup: lockup ?? null, x: car.x, z: car.z, kind: car.kind, tuning: car.tuning, health: car.health })),
      heat: crime.heat,
      wanted: crime.wantedLevel,
      hunt: { left: hunt.left, warrant: hunt.warrant, r: hunt.zone?.r ?? null, seen: spotted, unseen: force.unseen, charges: [...crime.charges], strips: patrols.strips.map(({ x, z }) => ({ x, z })), custody: custody !== null, hands: handsUp },
      dialog: mapScreen.pausing ? 'map' : shopUi.open ? 'shop' : menu.open ? 'menu' : wheel.open ? 'wheel' : 'closed',
      parties: crowd.parties.map((q) => ({ kind: q.def.kind, members: q.members.flatMap((m) => (m ? [m.self.id] : [])), landed: q.members.filter((m) => m?.landed).length, balls: q.balls.length })),
      fugitive: crowd.fugitive?.id ?? null,
      pickups: world.weaponPickups.filter((p) => !pickedPickups.has(p.id)).map((p) => p.id),
      carried: inventory.items().map(({ item, qty }) => `${item.id}:${qty}`),
      dropped: ground.list.map((o) => ({ id: o.slot.item.id, x: o.x, z: o.z, rounds: (o.slot.meta?.rounds as number | undefined) ?? 0 })),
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
          service: crowd.minds.get(agent)?.person.service ?? null,
          spot: crowd.minds.get(agent)?.spot?.kind ?? null,
          gesture: agent.gesture ?? agent.base ?? null,
          say: agent.say?.text ?? null,
        })),
    };
  },
};
(window as unknown as { __cta: CtaApi }).__cta = api;

/** Lo prepara todo con la pantalla de carga puesta y, cuando ya se ve la calle, la quita. */
async function start(): Promise<void> {
  // Con la pestaña detrás de otra no hay fotogramas: que cargue igual.
  const breathe = (): Promise<unknown> => new Promise((resolve) => { requestAnimationFrame(resolve); setTimeout(resolve, 50); });
  // Entre tanda y tanda se cede el paso sin esperar a la pantalla: era un tercio del montaje parado.
  const pass = new MessageChannel();
  const yielded = (): Promise<unknown> => new Promise((resolve) => { pass.port1.onmessage = resolve; pass.port2.postMessage(0); });
  // Los sombreadores se compilan aparte: la gráfica empieza ya con los del barrio, mientras llegan los modelos y se montan las calles.
  const compile = (): Promise<unknown>[] => {
    world.leaf();
    return [renderer.compileAsync(scene, activeCamera()), ...shadowDoubles(scene).map((double) => compileShadow(renderer, double, activeCamera(), scene))];
  };
  const ready = [...compile(), finish.compile()];
  // Con la conexión atascada se empieza igual: los modelos entran cuando lleguen.
  await Promise.race([modelsReady, new Promise((resolve) => { setTimeout(resolve, 30000); })]);
  loading.show('Montando las calles…', 0.75);
  while (!world.prefetch(player.position.x, player.position.z, 40)) await yielded();
  while (!world.outskirts(player.position.x, player.position.z, 40)) await yielded();
  loading.show('Encendiendo las luces…', 0.88);
  await breathe();
  frameStart = performance.now();
  step(1 / 60, performance.now());
  // Lo que ha llegado después. Si la gráfica se eterniza, se sigue sin esperarla.
  ready.push(...compile());
  const car = rehearsalCar();
  if (car) ready.push(renderer.compileAsync(car, activeCamera(), scene));
  const lit = Promise.race([Promise.all(ready), new Promise((resolve) => { setTimeout(resolve, 12000); })]);
  // Mientras la gráfica compila, el procesador está libre: se deja montada la ciudad hasta el horizonte.
  while (!world.survey(player.position.x, player.position.z, 40)) await yielded();
  await lit;
  loading.show('Listo', 1);
  loading.set();
  const who = await entered;
  const save = who.as === 'account' ? who.save : null;
  // Otra partida, u otro barrio que el que se había adelantado: se monta con la pantalla todavía puesta.
  if (save || FIRST !== SPAWN) {
    const wake = who.as === 'account' ? who.wake : undefined;
    loading.show(wake !== undefined ? 'Volviendo a casa…' : save ? 'Volviendo a donde lo dejaste…' : 'Montando las calles…', 1);
    const at = (wake === undefined ? save && save.place.state === 'up' && wakingIn(save.flats)?.door : keyring.door(wake) ?? listingOf(wake)?.door) || (save?.place ?? SPAWN);
    const files = [...new Set([...(save?.cars ?? []).map((car) => fileOf(kindOf(car))), ...[...parked.kinds(at.x, at.z)].map(fileOf)])].filter((file) => !firstCars.has(file));
    for (const file of files) firstCars.add(file);
    await Promise.race([Promise.all(files.map(loadCar)), new Promise((resolve) => { setTimeout(resolve, 15000); })]);
    while (!world.prefetch(at.x, at.z, 40)) await yielded();
    while (!world.outskirts(at.x, at.z, 40)) await yielded();
    world.updateChunks(at.x, at.z);
    if (save) resumeGame(save, wake);
    else resetPlayer();
    step(1 / 60, performance.now());
    await Promise.race([Promise.all(compile()), new Promise((resolve) => { setTimeout(resolve, 12000); })]);
    while (!world.survey(player.position.x, player.position.z, 40)) await yielded();
  }
  saving.begin(who);
  await breathe();
  draw();
  await breathe();
  clock.last = performance.now();
  // A partir de aquí, nada de trabajos largos de una vez.
  paths.lazy = true;
  for (const breed of BREEDS) new DogFigure(breed, world.mats.solid(0xffffff)).dispose();
  requestAnimationFrame(frame);
  loading.done();
  const kept = VIEW_MODES.find((mode) => mode === store.getItem(VIEW_KEY));
  if (kept && kept !== 'iso') {
    setView(kept);
    notify('Haz clic para mirar con el ratón.', 4000);
  }
  firstSteps();
  // Con la red atascada no se espera para siempre a los últimos modelos.
  pacing.from = performance.now() + 30000;
  void catchUp().finally(() => { pacing.from = Math.min(pacing.from, performance.now() + 1000); });
}
export const started = start();
