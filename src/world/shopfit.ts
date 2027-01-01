import * as THREE from 'three';
import type { Materials } from '../render/materials';
import { signPanel, type ArtSpot } from '../render/signs';
import type { AbRect, BuildingDef } from './building';
import { box, buildArmchair, buildBookshelf, buildDesk, buildMannequin, buildPlant, buildRug, cushion, lathe } from './kit';
import { buildPiece, counterFront, houseColors } from './shopPieces';
import { HEADING, PIECES, spotsOf, type ShopFit } from './shopPlan';
import { COUNTER_DEPTH, planOf, shopWindows, type ShopKind } from './shops';

/** Coloca un mueble de `w` × `d` centrado en (cx, cz); `false` si no cabe. */
export type Commit = (
  cx: number, cz: number, w: number, d: number, solid: boolean, build: (root: THREE.Group) => void, bounds: AbRect,
) => boolean;

export interface ShopContext {
  def: BuildingDef;
  room: AbRect;
  commit: Commit;
  hang: Commit;
  /** Lo que no ha cabido: una prueba comprueba que quede vacío. */
  missed: string[];
}

type Build = (g: THREE.Group) => void;

/**
 * Amueblado de los locales. La planta baja sigue la distribución de cada negocio
 * (`SHOP_PLAN`); arriba, la oficina y el almacén.
 */
export function furnishShop(floor: number, kind: ShopKind, mats: Materials, ctx: ShopContext): void {
  const { def, room } = ctx;
  const W = def.x0;
  const E = def.x0 + def.w;
  const N = def.z0;
  const S = def.z0 + def.d;
  const put = (name: string, x: number, z: number, w: number, d: number, build: Build, solid = true, turn = 0): void => {
    if (!ctx.commit(x, z, w, d, solid, (g) => { g.rotation.y = turn; build(g); }, room)) ctx.missed.push(name);
  };
  /** Plano pegado a un muro que corre de norte a sur; mira a +X, o a −X si `east`. */
  const hang = (name: string, x: number, z: number, length: number, east: boolean, build: Build): void => {
    if (!ctx.hang(x, z, 0.05, length, false, (g) => { g.name = name; if (east) g.rotation.y = Math.PI; build(g); }, room)) ctx.missed.push(name);
  };
  const westWall = W + 0.16;
  const eastWall = E - 0.16;
  const poster = (spot: ArtSpot, w: number, h: number, y = 1.5): Build => (g) => buildPoster(g, mats, kind, spot, w, h, y);

  if (floor > 0) {
    stockroom(mats, ctx);
    return;
  }

  if (def.fit) {
    furnishFit(def.fit, kind, mats, ctx);
    return;
  }

  const plan = planOf(def).counter;
  const sideways = Math.abs(Math.sin(plan.turn)) > 0.5;
  const counter = (build: Build): void => put('mostrador', W + plan.x, N + plan.z, sideways ? COUNTER_DEPTH : plan.w, sideways ? plan.w : COUNTER_DEPTH, build, true, plan.turn);
  // Tarimas de los escaparates, pegadas a las lunas.
  const windows = shopWindows(def).map(({ a, b }) => ({ x: W + (a + b) / 2, w: b - a + 0.2 }));
  const show = (build: (g: THREE.Group, w: number) => void): void => { for (const { x, w } of windows) put('escaparate', x, S - 0.42, w, 0.54, (g) => build(g, w)); };
  /** De espaldas al muro del fondo, mirando a la calle (lo que de por sí mira a +X). */
  const SOUTH = -Math.PI / 2;

  if (kind === 'store') {
    hang('Cartel', westWall, N + 5.35, 0.62, false, poster('posterA', 0.58, 0.75));
    hang('Cartel', eastWall, N + 5.85, 0.6, true, poster('posterB', 0.54, 0.7));
    counter((g) => buildCounter(g, mats, false, plan.w));
    put('quesos', W + 2.05, N + 0.48, 1.2, 0.62, (g) => buildDeli(g, mats, 1.2));
    put('estantería', W + 3.95, N + 0.32, 2.2, 0.36, (g) => buildShelves(g, mats, 2.2, 2, 4), true, SOUTH);
    put('frutería', W + 1.76, N + 2.2, 0.72, 2.3, (g) => buildGreengrocer(g, mats, 2.3));
    put('góndola', W + 3.55, N + 2.45, 0.66, 1.9, (g) => buildGondola(g, mats, 1.9));
    put('nevera', E - 0.42, N + 1.35, 0.56, 1.1, (g) => buildDrinks(g, mats, 1.1), true, Math.PI);
    put('arcón', E - 0.46, N + 3.05, 0.62, 1.7, (g) => buildFreezer(g, mats, 1.7));
    put('sacos', E - 0.4, N + 4.46, 0.5, 0.9, (g) => buildSacks(g, mats));
    show((g, w) => buildGroceryWindow(g, mats, w));
  } else if (kind === 'bar') {
    hang('Televisión', eastWall - 0.06, N + 2.1, 0.8, true, (g) => buildTv(g, mats));
    hang('Cartel', westWall, N + 5.45, 0.72, false, poster('posterA', 0.7, 0.9));
    hang('Cartel', eastWall, N + 4.75, 0.62, true, poster('posterB', 0.6, 0.77));
    counter((g) => { buildCounter(g, mats, true, plan.w); buildHamRail(g, mats, 1.5, -0.95, 1.98, 5); });
    put('botellero', W + 0.29, N + 3.1, 0.3, 3.2, (g) => buildBottles(g, mats, 3.2), true, Math.PI / 2);
    for (const z of [1.85, 2.5, 3.6, 4.25]) put('taburete', W + 2.12, N + z, 0.34, 0.34, (g) => buildStool(g, mats));
    for (const [x, z] of [[3.6, 2.65], [3.6, 3.95], [5.55, 2.95], [5.55, 4.15]] as const) put('velador', W + x, N + z, 1.42, 0.66, (g) => buildCafeTable(g, mats));
    put('tragaperras', W + 3.2, N + 1.62, 0.6, 0.46, (g) => buildSlotMachine(g, mats), true, SOUTH);
    put('barril', W + 4.4, N + 1.68, 0.56, 0.56, (g) => buildBarrel(g, mats, true));
    put('futbolín', W + 5.45, N + 5.3, 1.4, 0.8, (g) => buildFoosball(g, mats));
    for (const x of [W + 0.5, E - 0.45]) put('maceta', x, S - 0.37, 0.42, 0.42, (g) => buildPlant(g, mats));
  } else if (kind === 'clothes') {
    hang('Mirror', eastWall, N + 5.14, 0.8, true, (g) => buildMirror(g, mats));
    hang('Cartel', westWall, N + 5.45, 0.72, false, poster('posterA', 0.68, 0.88));
    hang('Cartel', eastWall, N + 5.93, 0.6, true, poster('posterB', 0.54, 0.7));
    counter((g) => buildClothesCounter(g, mats, plan.w));
    put('zapatos', W + 3.55, N + 0.31, 2.4, 0.34, (g) => buildCubbies(g, mats, 2.4), true, SOUTH);
    for (const x of [0.62, 1.68]) put('probador', W + x, N + 0.65, 0.96, 0.98, (g) => buildFittingRoom(g, mats), true, Math.PI / 2);
    put('puf', W + 0.42, N + 1.75, 0.5, 0.5, (g) => buildPouf(g, mats));
    put('alfombra', W + 3.45, N + 3.75, 1.7, 2.3, (g) => buildRug(g, mats, 1.7, 2.3, 0x6b5a78), false);
    put('perchero', W + 0.42, N + 3.65, 0.5, 2.2, (g) => buildRail(g, mats, 2.2, 0));
    put('redondo', W + 1.85, N + 3.7, 0.96, 0.96, (g) => buildRoundRack(g, mats));
    put('mesa', W + 4.95, N + 2.95, 1.12, 0.82, (g) => buildFoldedTable(g, mats));
    put('redondo', W + 4.98, N + 4.55, 0.96, 0.96, (g) => buildRoundRack(g, mats));
    show((g, w) => buildFashionWindow(g, mats, w));
  } else if (kind === 'barber') {
    hang('Cartel', westWall, N + 5.2, 0.62, false, poster('posterA', 0.6, 0.77));
    hang('Cartel', eastWall, N + 5.3, 0.6, true, poster('posterB', 0.56, 0.72));
    counter((g) => buildBarberDesk(g, mats, plan.w));
    for (const x of [0.5, 1.27, 2.04]) put('lavabo', W + x, N + 0.92, 0.66, 1.5, (g) => buildWashUnit(g, mats));
    for (const z of [2.65, 4.05]) {
      put('tocador', W + 0.38, N + z, 0.42, 1.25, (g) => buildBarberStation(g, mats), true, Math.PI);
      put('sillón', W + 1.32, N + z, 0.86, 0.72, (g) => buildBarberChair(g, mats), true, Math.PI);
    }
    put('productos', E - 0.33, N + 4.4, 0.34, 0.98, (g) => buildShelves(g, mats, 0.98, 5, 4), true, Math.PI);
    put('perchero', W + 3.05, N + 1.62, 0.4, 0.4, (g) => buildCoatStand(g, mats));
    put('banco', W + 1.2, S - 0.42, 1.7, 0.44, (g) => buildWaitingBench(g, mats), true, Math.PI / 2);
    put('revistero', W + 1.2, S - 1.0, 0.66, 0.4, (g) => buildMagazines(g, mats), true, Math.PI / 2);
    for (const x of [2.55, 3.36]) put('secador', W + x, S - 0.62, 0.68, 0.72, (g) => buildDryer(g, mats));
    put('planta', E - 0.36, S - 0.36, 0.42, 0.42, (g) => buildPlant(g, mats));
  } else {
    hang('Armero', E - 0.18, N + 3.4, 2.3, true, (g) => buildGunRack(g, mats));
    hang('Cuerna', westWall, N + 2.6, 0.6, false, (g) => buildAntlers(g, mats));
    hang('Cartel', westWall, N + 5.55, 0.6, false, poster('posterA', 0.54, 0.7));
    hang('Cartel', eastWall, N + 5.35, 0.6, true, poster('posterB', 0.54, 0.7));
    counter((g) => buildGunCounter(g, mats, plan.w, COUNTER_DEPTH));
    put('munición', W + 2.45, N + 1.6, 1.9, 0.36, (g) => buildAmmoShelves(g, mats, 1.9), true, SOUTH);
    put('vitrina', W + 2.35, N + 3.45, 0.7, 1.5, (g) => buildVitrine(g, mats));
    put('ropa de caza', W + 0.42, N + 4.1, 0.5, 1.1, (g) => buildHuntingRail(g, mats, 1.1));
    put('banco de trabajo', W + 4.55, N + 0.46, 1.6, 0.64, (g) => buildWorkbench(g, mats, 1.6), true, SOUTH);
    put('caja fuerte', E - 0.44, N + 1.7, 0.55, 0.55, (g) => buildSafe(g, mats), true, Math.PI);
    put('cajones', E - 0.38, N + 5.15, 0.5, 0.7, (g) => buildCrate(g, mats, 0.5, 0.5, 0.7, 0x6e4b30));
    show((g, w) => buildCountryWindow(g, mats, w));
  }
}

/** Hacia dónde mira de por sí cada mueble corriente; los de `shopPieces.ts`, a +Z. */
const EAST_FACED: ReadonlySet<string> = new Set(['fruta', 'estantes', 'góndola', 'nevera', 'arcón', 'sacos', 'tele', 'cartel', 'cuerna', 'espejo', 'zapatos', 'perchero', 'espera', 'productos', 'munición', 'vitrina', 'caza', 'banco', 'cajón', 'puf', 'revistas', 'tragaperras']);
const WEST_FACED: ReadonlySet<string> = new Set(['tocador', 'sillón', 'probador']);

/** Amuebla un comercio con planta propia, teñido con los colores de la casa. */
function furnishFit(fit: ShopFit, kind: ShopKind, plain: Materials, ctx: ShopContext): void {
  const { def, room } = ctx;
  const mats = houseColors(plain, fit.wood, fit.tone);
  const table = fit.table ?? { top: 0xf2f0ea, chair: fit.tone, food: 'coffee' };
  const S = def.z0 + def.d;
  const { counter } = planOf(def);
  const across = Math.abs(Math.sin(counter.turn)) > 0.5;
  const put = (name: string, x: number, z: number, long: number, deep: number, turn: number, build: Build, solid = true): void => {
    const sideways = Math.abs(Math.sin(turn)) > 0.5;
    if (!ctx.commit(def.x0 + x, def.z0 + z, sideways ? deep : long, sideways ? long : deep, solid, build, room)) ctx.missed.push(name);
  };
  if (!ctx.commit(def.x0 + counter.x, def.z0 + counter.z, across ? COUNTER_DEPTH : counter.w, across ? counter.w : COUNTER_DEPTH, true, (g) => {
    g.rotation.y = counter.turn;
    const { w } = counter;
    if (kind === 'gunshop') buildGunCounter(g, mats, w, COUNTER_DEPTH);
    else if (kind === 'clothes') buildClothesCounter(g, mats, w);
    else if (kind === 'barber') buildBarberDesk(g, mats, w);
    else buildCounter(g, mats, kind === 'bar', w, fit.club !== undefined);
    if (kind !== 'gunshop') counterFront(g, mats, fit.clad, w, COUNTER_DEPTH / 2 - 0.015);
    if (fit.hams) buildHamRail(g, mats, 1.5, -w / 2 + 0.85, 1.98, 5);
  }, room)) ctx.missed.push('mostrador');

  for (const [i, { piece, x, z, faces, long }] of spotsOf(fit, def.w, def.d).entries()) {
    const { deep, hung, flat } = PIECES[piece]!;
    const turn = HEADING[faces] - (EAST_FACED.has(piece) ? Math.PI / 2 : WEST_FACED.has(piece) ? -Math.PI / 2 : piece === 'caja' ? Math.PI : 0);
    const seed = def.id * 3 + i;
    if (hung) {
      const done = ctx.hang(def.x0 + x, def.z0 + z, deep, long, false, (g) => {
        g.name = piece;
        g.rotation.y = turn;
        // Pegado al paramento, que queda algo más allá del borde útil de la sala.
        if (piece === 'cuadros' || piece === 'toro') g.position.x += faces === 'e' ? -0.05 : 0.05;
        if (!buildPiece(g, mats, piece, long, seed, table)) buildCommon(g, mats, kind, piece, long, seed);
      }, room);
      if (!done) ctx.missed.push(piece);
      continue;
    }
    put(piece, x, z, long, deep, HEADING[faces], (g) => {
      g.rotation.y = turn;
      if (!buildPiece(g, mats, piece, long, seed, table)) buildCommon(g, mats, kind, piece, long, seed);
    }, !flat);
  }

  if (fit.show === 'none') return;
  for (const { a, b } of shopWindows(def)) {
    const w = b - a + 0.1;
    if (!ctx.commit(def.x0 + (a + b) / 2, S - 0.42, w, 0.54, true, (g) => {
      if (fit.show === 'country') buildCountryWindow(g, mats, w);
      else if (fit.show === 'grocery') buildGroceryWindow(g, mats, w);
      else if (fit.show === 'fashion') buildFashionWindow(g, mats, w);
      else if (fit.show === 'wine') buildWineWindow(g, mats, w);
      else for (let x = -w / 2 + 0.3; x < w / 2 - 0.2; x += 0.62) {
        const pot = new THREE.Group();
        pot.position.x = x;
        buildPlant(pot, mats);
        g.add(pot);
      }
    }, room)) ctx.missed.push('escaparate');
  }
}

/** Los muebles corrientes, por su nombre en la planta. */
function buildCommon(g: THREE.Group, mats: Materials, kind: ShopKind, piece: string, long: number, seed: number): void {
  switch (piece) {
    case 'fruta': buildGreengrocer(g, mats, long); break;
    case 'estantes': buildShelves(g, mats, long, seed, 5); break;
    case 'góndola': buildGondola(g, mats, long); break;
    case 'arcón': buildFreezer(g, mats, long); break;
    case 'nevera': buildDrinks(g, mats, long); break;
    case 'quesos': buildDeli(g, mats, long); break;
    case 'sacos': buildSacks(g, mats); break;
    case 'taburete': buildStool(g, mats); break;
    case 'velador': buildCafeTable(g, mats); break;
    case 'barril': buildBarrel(g, mats, true); break;
    case 'botellero': buildBottles(g, mats, long); break;
    case 'tragaperras': buildSlotMachine(g, mats); break;
    case 'tele': buildTv(g, mats); break;
    case 'cartel': buildPoster(g, mats, kind, seed % 2 ? 'posterA' : 'posterB', 0.56, 0.72, 1.55); break;
    case 'cuerna': buildAntlers(g, mats); break;
    case 'espejo': buildMirror(g, mats); break;
    case 'zapatos': buildCubbies(g, mats, long); break;
    case 'probador': buildFittingRoom(g, mats); break;
    case 'perchero': buildRail(g, mats, long, seed); break;
    case 'redondo': buildRoundRack(g, mats); break;
    case 'mesa ropa': buildFoldedTable(g, mats); break;
    case 'puf': buildPouf(g, mats); break;
    case 'alfombra': buildRug(g, mats, long, 1.5, 0x6b5a78); break;
    case 'lavabo': buildWashUnit(g, mats); break;
    case 'tocador': buildBarberStation(g, mats); break;
    case 'sillón': buildBarberChair(g, mats); break;
    case 'secador': buildDryer(g, mats); break;
    case 'espera': buildWaitingBench(g, mats); break;
    case 'revistas': buildMagazines(g, mats); break;
    case 'productos': buildShelves(g, mats, long, seed, 4); break;
    case 'munición': buildAmmoShelves(g, mats, long); break;
    case 'vitrina': buildVitrine(g, mats); break;
    case 'caza': buildHuntingRail(g, mats, long); break;
    case 'banco': buildWorkbench(g, mats, long); break;
    case 'caja': buildSafe(g, mats); break;
    case 'cajón': buildCrate(g, mats, 0.5, 0.5, 0.7, 0x6e4b30); break;
    case 'planta': buildPlant(g, mats); break;
    case 'percha': buildCoatStand(g, mats); break;
    default: throw new Error(`Mueble desconocido: ${piece}`);
  }
}

/** Escaparate de vinos: cajas, botellas de pie y un queso. */
function buildWineWindow(g: THREE.Group, mats: Materials, w: number): void {
  platform(g, mats, w, 0x5e3a24);
  for (let x = -w / 2 + 0.3, i = 0; x < w / 2 - 0.2; x += 0.42, i += 1) {
    if (i % 3 === 1) {
      box(g, 0.36, 0.2, 0.34, x, 0.56, 0, mats.timber(0xb89260));
      lathe(g, mats.solid(0xd9b45e, 0.7), [[0, 0], [0.13, 0], [0.14, 0.05], [0.13, 0.1], [0, 0.1]], x, 0.66, 0);
    } else for (let k = 0; k < 5; k += 1) bottle(g, mats, [0x24301f, 0x3a1720, 0x6b5a24][(i + k) % 3]!, x - 0.12 + (k % 3) * 0.12, 0.46, k < 3 ? -0.1 : 0.08, 1.15);
  }
}

/** Planta alta de un local: mesa de despacho junto a la ventana y el almacén al otro lado. */
function stockroom(mats: Materials, { room, commit, missed }: ShopContext): void {
  const put = (name: string, x: number, z: number, w: number, d: number, build: Build, turn = 0): void => {
    if (!commit(x, z, w, d, true, (g) => { g.rotation.y = turn; build(g); }, room)) missed.push(name);
  };
  const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = room;
  put('mesa', X0 + 0.42, Z1 - 0.72, 0.68, 1.25, (g) => buildDesk(g, mats, 0x7c593c, 0x4c5d6b));
  put('butaca', X0 + 1.55, Z1 - 0.52, 0.75, 0.75, (g) => buildArmchair(g, mats, 0x6b4e43, 0x6e4b30));
  put('archivo', X0 + 0.23, Z0 + 0.55, 0.36, 1.05, (g) => buildBookshelf(g, mats, 0x6e4b30));
  put('estantes', X1 - 0.24, Z1 - 1.5, 0.42, 2.6, (g) => buildStockShelves(g, mats, 2.6), Math.PI);
  put('palé', X1 - 1.0, Z1 - 0.62, 0.8, 1, (g) => buildBoxes(g, mats, 1));
}

// ------------------------------------------------------------------- piezas

const GOODS = [0xa8584a, 0xcfae6a, 0x6f8760, 0x5f7688, 0xe6dcc4, 0x8f6656, 0xc08a5c] as const;
const FABRICS = [0x9a4a3c, 0x34495c, 0xe2ddd0, 0x5b7a4e, 0xc9a13f, 0x5d5474, 0x2f3138, 0x8c3f45, 0x6f8a8c] as const;

const chrome = (mats: Materials): THREE.Material => mats.solid(0xb4b8ba, 0.28, 0.85);
const iron = (mats: Materials): THREE.Material => mats.solid(0x2a2c2f, 0.5, 0.5);

function ball(g: THREE.Group, mat: THREE.Material, r: number, x: number, y: number, z: number, squash = 1): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 6), mat);
  mesh.position.set(x, y, z);
  mesh.scale.y = squash;
  g.add(mesh);
  return mesh;
}

/** Botella con su cuello; la base en `y`. */
function bottle(g: THREE.Group, mats: Materials, color: number, x: number, y: number, z: number, k = 1): void {
  lathe(g, mats.solid(color, 0.22), [[0, 0], [0.036 * k, 0], [0.038 * k, 0.16 * k], [0.013 * k, 0.21 * k], [0.013 * k, 0.28 * k], [0, 0.28 * k]], x, y, z);
}

/** Lámina enmarcada; mira a +X. */
function buildPoster(g: THREE.Group, mats: Materials, kind: ShopKind, spot: ArtSpot, w: number, h: number, y: number): void {
  // Pegada al paramento, que queda algo más allá del borde útil de la sala.
  g.position.x -= Math.cos(g.rotation.y) * 0.05;
  box(g, 0.03, h + 0.06, w + 0.06, 0, y, 0, mats.timber(0x3c2a1c));
  const art = signPanel(kind, spot, w, h);
  if (!art) return;
  art.rotation.y = Math.PI / 2;
  art.position.set(0.018, y, 0);
  g.add(art);
}

// --------------------------------------------------------------- ultramarinos

/** Puesto de fruta en dos alturas con cajas inclinadas; el frente mira a +X. */
export function buildGreengrocer(g: THREE.Group, mats: Materials, length: number): void {
  const wood = mats.timber(0x9a7443);
  const slat = mats.timber(0xb89260);
  box(g, 0.3, 0.78, length, -0.2, 0.39, 0, wood);
  box(g, 0.36, 0.46, length, 0.16, 0.23, 0, wood);
  for (let z = -length / 2 + 0.12; z < length / 2; z += 0.23) box(g, 0.02, 0.38, 0.18, 0.345, 0.23, z, slat);
  const crops = [[0xe08a24, 0.05], [0xb9382b, 0.046], [0x6f9a3a, 0.068], [0xe3c23a, 0.043], [0x4b2c4f, 0.055], [0x9fb84a, 0.048], [0xc9793c, 0.05], [0x8a5a34, 0.052], [0xd8553a, 0.045], [0x3f7a38, 0.066]] as const;
  const count = Math.floor(length / 0.46);
  const wide = length / count;
  for (let i = 0; i < count * 2; i += 1) {
    const upper = i < count;
    const tray = new THREE.Group();
    tray.position.set(upper ? -0.19 : 0.17, upper ? 0.82 : 0.51, -length / 2 + ((i % count) + 0.5) * wide);
    tray.rotation.z = -0.24;
    const [color, r] = crops[(i * 3 + 1) % crops.length]!;
    box(tray, 0.34, 0.02, wide - 0.05, 0, 0, 0, slat);
    for (const s of [-1, 1]) {
      box(tray, 0.34, 0.1, 0.02, 0, 0.04, s * (wide / 2 - 0.03), slat);
      box(tray, 0.02, 0.1, wide - 0.05, s * 0.17, 0.04, 0, slat);
    }
    const skin = mats.solid(color, 0.5);
    const across = Math.floor((wide - 0.1) / (r * 2));
    const deep = Math.floor(0.31 / (r * 2));
    for (let a = 0; a < across; a += 1) {
      for (let b = 0; b < deep; b += 1) ball(tray, skin, r, (b - (deep - 1) / 2) * r * 2, 0.045 + ((a * 5 + b * 3 + i) % 3) * 0.012, (a - (across - 1) / 2) * r * 2, 0.92);
    }
    // Etiqueta con el precio.
    box(tray, 0.012, 0.07, 0.1, 0.185, 0.07, 0, mats.solid(0xf2ead2, 0.9));
    g.add(tray);
  }
}

/** Género de una balda, en grupos de lo mismo con aire entre uno y otro. Va a lo largo de Z. */
function stock(g: THREE.Group, mats: Materials, x: number, y: number, length: number, seed: number, room: number): void {
  const [step, gap] = [0.135, 0.17];
  let z = -length / 2 + 0.12 + (seed % 3) * 0.06;
  for (let run = seed; z < length / 2 - 0.1; run += 1) {
    const color = GOODS[(seed * 3 + (run % 2) * 4) % GOODS.length]!;
    const kind = run % 3;
    const h = Math.min(room, 0.15 + (run % 3) * 0.035);
    for (let i = 0; i < 2 + ((run * 2 + seed) % 3) && z < length / 2 - 0.1; i += 1, z += step) {
      if (kind === 0) {
        lathe(g, mats.solid(color, 0.4), [[0, 0], [0.05, 0], [0.05, h], [0, h]], x, y, z);
        lathe(g, mats.solid(0xefe7d2, 0.7), [[0.0515, h * 0.28], [0.0515, h * 0.7]], x, y, z);
      } else if (kind === 1) box(g, 0.15, Math.min(room, h + 0.07), 0.115, x, y + Math.min(room, h + 0.07) / 2, z, mats.solid(color, 0.8));
      else bottle(g, mats, color, x, y, z, Math.min(1, room / 0.29));
    }
    z += gap;
  }
}

/** Estantería de género; el frente mira a +X. */
export function buildShelves(g: THREE.Group, mats: Materials, length: number, seed: number, rows: number): void {
  const wood = mats.timber(0x8a6a45);
  const top = 0.12 + rows * 0.36;
  // Una balda menos de las que cabrían: se ve la pared del fondo entre ellas.
  const tiers = Math.max(2, rows - 1);
  const step = (top - 0.12) / tiers;
  box(g, 0.03, top, length, -0.16, top / 2, 0, wood);
  for (const z of [-length / 2 + 0.015, length / 2 - 0.015]) box(g, 0.34, top, 0.03, 0, top / 2, z, wood);
  box(g, 0.36, 0.04, length, 0, top, 0, wood);
  for (let row = 0; row < tiers; row += 1) {
    const y = 0.12 + row * step;
    box(g, 0.34, 0.03, length - 0.04, 0, y, 0, wood);
    box(g, 0.012, 0.045, length - 0.06, 0.172, y, 0, mats.solid(0xe9dfc4, 0.8));
    stock(g, mats, 0.03, y + 0.015, length - 0.08, seed + row * 2, 0.29);
  }
  // Encima, alguna caja de reserva.
  for (let i = 0; i < Math.floor(length / 1.4); i += 1) box(g, 0.26, 0.17 + (i % 2) * 0.05, 0.36, -0.01, top + 0.11 + (i % 2) * 0.025, -length / 2 + 0.3 + i * 0.52, mats.solid([0xb98f5e, 0xa87d4c, 0xc49d6c][i % 3]!, 0.92));
}

/** Góndola baja de dos caras, para el centro de la sala. */
export function buildGondola(g: THREE.Group, mats: Materials, length: number): void {
  const wood = mats.timber(0x9a7443);
  box(g, 0.04, 1.24, length, 0, 0.62, 0, wood);
  box(g, 0.64, 0.1, length, 0, 0.05, 0, mats.solid(0x33463a, 0.7));
  for (const z of [-length / 2 + 0.02, length / 2 - 0.02]) box(g, 0.5, 1.24, 0.04, 0, 0.62, z, wood);
  box(g, 0.12, 0.04, length + 0.02, 0, 1.25, 0, wood);
  for (const s of [-1, 1]) {
    for (let row = 0; row < 2; row += 1) {
      const y = 0.16 + row * 0.54;
      box(g, 0.29, 0.03, length - 0.06, s * 0.17, y, 0, wood);
      stock(g, mats, s * 0.2, y + 0.015, length - 0.1, row * 2 + (s > 0 ? 1 : 4), 0.3);
    }
  }
}

/** Arcón congelador con tapas de cristal; va a lo largo de Z. */
function buildFreezer(g: THREE.Group, mats: Materials, length: number): void {
  const white = mats.solid(0xe9ebe8, 0.35);
  box(g, 0.62, 0.76, length, 0, 0.42, 0, white);
  box(g, 0.63, 0.14, length + 0.01, 0, 0.5, 0, mats.solid(0x3b78a8, 0.4));
  box(g, 0.5, 0.02, length - 0.12, 0, 0.81, 0, mats.solid(0xbfd2da, 0.5));
  for (let i = 0; i < 16; i += 1) {
    if (i % 5 === 3) continue;
    const pack = box(g, 0.2, 0.06, 0.15, i % 2 ? 0.12 : -0.12, 0.83, -length / 2 + 0.17 + Math.floor(i / 2) * ((length - 0.34) / 7), mats.solid([0xc7453a, 0xf0d25a, 0x4a8f5a, 0x7a4a2e, 0xe88aa0][i % 5]!, 0.6));
    pack.rotation.y = ((i * 7) % 5) * 0.12 - 0.24;
  }
  const rim = chrome(mats);
  for (const s of [-1, 1]) {
    box(g, 0.05, 0.12, length, s * 0.285, 0.85, 0, white);
    box(g, 0.62, 0.12, 0.05, 0, 0.85, s * (length / 2 - 0.025), white);
    box(g, 0.52, 0.012, length / 2 - 0.05, 0, 0.9 + (s > 0 ? 0.012 : 0), s * (length / 4 - 0.02), mats.glass);
    box(g, 0.52, 0.02, 0.025, 0, 0.915, s * 0.06, rim);
  }
}

/** Armario de bebidas con puertas de cristal; el frente mira a +X. */
export function buildDrinks(g: THREE.Group, mats: Materials, length: number): void {
  const body = mats.solid(0x2b3238, 0.4);
  const inside = mats.solid(0xdfe9ec, 0.5);
  box(g, 0.04, 1.7, length, -0.25, 0.95, 0, inside);
  for (const s of [-1, 1]) box(g, 0.52, 1.8, 0.05, 0, 0.92, s * (length / 2 - 0.025), body);
  box(g, 0.52, 0.16, length, 0, 0.08, 0, body);
  box(g, 0.54, 0.2, length, 0, 1.86, 0, mats.solid(0xb5302a, 0.45));
  for (let row = 0; row < 4; row += 1) {
    const y = 0.2 + row * 0.4;
    box(g, 0.44, 0.02, length - 0.1, -0.02, y, 0, chrome(mats));
    for (let i = 0; i < 6; i += 1) {
      const color = [0xa84a42, 0x5c8560, 0xcf9450, 0x567a9c, 0xcdbb74][(Math.floor(i / 3) + row * 2) % 5]!;
      const z = -length / 2 + 0.16 + i * ((length - 0.32) / 5);
      if (row % 2) lathe(g, mats.solid(color, 0.3, 0.3), [[0, 0], [0.034, 0], [0.034, 0.13], [0, 0.13]], 0.13, y + 0.01, z);
      else bottle(g, mats, color, 0.13, y + 0.01, z, 1.05);
    }
  }
  for (const s of [-1, 1]) {
    box(g, 0.012, 1.55, length / 2 - 0.05, 0.25, 0.97, s * (length / 4), mats.glass);
    box(g, 0.03, 0.5, 0.025, 0.275, 1, s * 0.06, chrome(mats));
  }
}

/** Vitrina de quesos y embutido, con jamones colgados detrás. El frente mira a +Z. */
export function buildDeli(g: THREE.Group, mats: Materials, w: number): void {
  const white = mats.solid(0xefe9da, 0.4);
  box(g, w, 0.72, 0.6, 0, 0.38, 0, white);
  box(g, w + 0.01, 0.1, 0.61, 0, 0.62, 0, mats.solid(0x23563c, 0.5));
  box(g, w - 0.06, 0.03, 0.5, 0, 0.76, 0.02, mats.surface('granite'));
  const count = Math.max(3, Math.floor(w / 0.36));
  for (let i = 0; i < count; i += 1) {
    const x = -w / 2 + 0.15 + i * ((w - 0.3) / (count - 1));
    if (i % 3 === 2) for (const z of [-0.06, 0.04, 0.14]) box(g, 0.055, 0.055, 0.16, x + z * 0.3, 0.8, z, mats.solid(0x8c2f24, 0.6));
    else {
      const rind = [0xb07a35, 0xd9b45e, 0x6d4a2c][i % 3]!;
      lathe(g, mats.solid(rind, 0.7), [[0, 0], [0.09, 0], [0.098, 0.04], [0.09, 0.08], [0, 0.08]], x, 0.775, 0.1);
      lathe(g, mats.solid(0xf0dfae, 0.7), [[0, 0], [0.07, 0], [0.07, 0.07], [0, 0.07]], x, 0.775, -0.1);
    }
  }
  const pane = box(g, w - 0.02, 0.42, 0.012, 0, 0.97, 0.2, mats.glass);
  pane.rotation.x = -0.28;
  box(g, w, 0.025, 0.3, 0, 1.17, 0, chrome(mats));
  for (const s of [-1, 1]) box(g, 0.025, 0.42, 0.42, s * (w / 2 - 0.013), 0.97, 0, mats.glass);
  buildHamRail(g, mats, w, 0, 1.9, Math.max(2, Math.floor(w / 0.5)), -0.18);
}

/** Jamones colgados de una barra sobre dos postes. */
function buildHamRail(g: THREE.Group, mats: Materials, length: number, x: number, y: number, count: number, z = -0.2): void {
  const metal = iron(mats);
  for (const s of [-1, 1]) box(g, 0.03, y - 0.95, 0.03, x + s * (length / 2 - 0.03), (y + 0.95) / 2, z, metal);
  box(g, length, 0.035, 0.035, x, y, z, metal);
  for (let i = 0; i < count; i += 1) {
    const ham = new THREE.Group();
    ham.position.set(x - length / 2 + 0.16 + i * ((length - 0.32) / Math.max(1, count - 1)), y - 0.56, z);
    ham.rotation.set(0.08, (i % 2) * 0.7, (i % 3) * 0.05 - 0.05);
    const meat = lathe(ham, mats.solid(i % 2 ? 0x8a4526 : 0x9c5530, 0.55), [[0, 0], [0.06, 0.02], [0.1, 0.1], [0.105, 0.18], [0.07, 0.3], [0.032, 0.4], [0.026, 0.5], [0, 0.52]], 0, 0, 0);
    meat.scale.z = 0.62;
    box(ham, 0.05, 0.07, 0.035, 0, 0.51, 0, mats.solid(0x241c18, 0.7));
    g.add(ham);
  }
}

function buildSacks(g: THREE.Group, mats: Materials): void {
  const jute = mats.cloth(0xb79a68);
  for (const [i, z] of [-0.24, 0.22].entries()) {
    lathe(g, jute, [[0, 0], [0.17, 0], [0.21, 0.14], [0.19, 0.36], [0.2, 0.44], [0.17, 0.44], [0.16, 0.38], [0, 0.38]], 0, 0, z);
    const grain = mats.solid([0x8a4a2a, 0xe2d2a4][i]!, 0.9);
    for (let k = 0; k < 9; k += 1) ball(g, grain, 0.045, Math.cos(k * 2.4) * 0.1 * (k > 0 ? 1 : 0), 0.385, z + Math.sin(k * 2.4) * 0.1 * (k > 0 ? 1 : 0), 0.6);
  }
}

/** Tarima del escaparate, de `w` metros; el cristal queda en +Z. */
function platform(g: THREE.Group, mats: Materials, w: number, color: number): void {
  box(g, w, 0.42, 0.54, 0, 0.21, 0, mats.timber(color));
  box(g, w + 0.02, 0.04, 0.56, 0, 0.44, 0, mats.timber(color));
}

export function buildGroceryWindow(g: THREE.Group, mats: Materials, w: number): void {
  platform(g, mats, w, 0x9a7443);
  // Pirámide de latas de pimentón.
  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i < 4 - row; i += 1) {
      const x = -w / 2 + 0.42 + (i - (3 - row) / 2) * 0.15;
      lathe(g, mats.solid(0xb5302a, 0.35, 0.2), [[0, 0], [0.066, 0], [0.066, 0.15], [0, 0.15]], x, 0.46 + row * 0.152, 0);
      lathe(g, mats.solid(0xe9cf7a, 0.5), [[0.068, 0.045], [0.068, 0.1]], x, 0.46 + row * 0.152, 0);
    }
  }
  const crate = mats.timber(0xb89260);
  for (const [i, x] of [0.08, 0.72].entries()) {
    const at = x * (w / 2.45);
    box(g, 0.5, 0.18, 0.4, at, 0.55, 0, crate);
    for (let k = 0; k < 12; k += 1) ball(g, mats.solid(i ? 0xe3c23a : 0xe08a24, 0.5), 0.056, at - 0.18 + (k % 4) * 0.12, 0.66, -0.12 + Math.floor(k / 4) * 0.12);
  }
  for (let i = 0; i < 3; i += 1) bottle(g, mats, [0x6b7a2a, 0xb98a2a, 0x3b5a2c][i]!, w / 2 - 0.12 - i * 0.12, 0.46, 0.1, 1.3);
}

// ------------------------------------------------------------------------ bar

function buildStool(g: THREE.Group, mats: Materials): void {
  const metal = chrome(mats);
  lathe(g, metal, [[0, 0], [0.16, 0], [0.16, 0.02], [0.03, 0.05], [0.025, 0.68], [0, 0.68]], 0, 0, 0);
  lathe(g, metal, [[0.12, 0.26], [0.135, 0.27], [0.12, 0.28]], 0, 0, 0);
  lathe(g, mats.solid(0x8c2f28, 0.45), [[0, 0], [0.16, 0], [0.175, 0.04], [0.16, 0.08], [0, 0.085]], 0, 0.67, 0);
}

/** Velador de mármol con dos sillas de madera y la consumición puesta. */
function buildCafeTable(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x5e3a24);
  lathe(g, iron(mats), [[0, 0], [0.2, 0], [0.18, 0.03], [0.035, 0.06], [0.03, 0.7], [0.12, 0.72], [0, 0.72]], 0, 0, 0);
  lathe(g, mats.solid(0xe9e6de, 0.25), [[0, 0], [0.3, 0], [0.315, 0.015], [0.3, 0.03], [0, 0.03]], 0, 0.72, 0);
  lathe(g, mats.solid(0xf4f1ea, 0.3), [[0, 0], [0.05, 0], [0.09, 0.018], [0, 0.012]], -0.1, 0.75, 0.08);
  ball(g, mats.solid(0x5b7a2f, 0.4), 0.018, -0.12, 0.775, 0.07);
  ball(g, mats.solid(0x4b6a2f, 0.4), 0.018, -0.08, 0.775, 0.1);
  lathe(g, mats.solid(0xe0a232, 0.25), [[0, 0], [0.028, 0], [0.034, 0.1], [0, 0.1]], 0.1, 0.75, -0.06);
  lathe(g, mats.solid(0xfdf7ea, 0.7), [[0.034, 0], [0.036, 0.022], [0, 0.026]], 0.1, 0.85, -0.06);
  box(g, 0.08, 0.09, 0.1, 0.02, 0.795, -0.17, chrome(mats));
  for (const s of [-1, 1]) {
    const x = s * 0.5;
    lathe(g, wood, [[0, 0], [0.18, 0], [0.185, 0.02], [0.17, 0.035], [0, 0.03]], x, 0.44, 0);
    for (const dx of [-0.12, 0.12]) for (const z of [-0.12, 0.12]) box(g, 0.03, 0.44, 0.03, x + dx, 0.22, z, wood);
    for (const z of [-0.13, 0.13]) box(g, 0.028, 0.44, 0.028, x + s * 0.15, 0.68, z, wood);
    for (const y of [0.72, 0.87]) box(g, 0.022, 0.06, 0.3, x + s * 0.155, y, 0, wood);
  }
}

export function buildBarrel(g: THREE.Group, mats: Materials, table: boolean): void {
  lathe(g, mats.timber(0x7a4d2c), [[0, 0], [0.21, 0], [0.25, 0.2], [0.265, 0.42], [0.25, 0.64], [0.21, 0.84], [0, 0.84]], 0, 0, 0);
  for (const [r, y] of [[0.232, 0.1], [0.262, 0.3], [0.262, 0.52], [0.232, 0.72]] as const) lathe(g, iron(mats), [[r, 0], [r + 0.012, 0], [r + 0.012, 0.04], [r, 0.04]], 0, y, 0);
  if (!table) return;
  lathe(g, mats.timber(0x8a5a34), [[0, 0], [0.27, 0], [0.28, 0.02], [0.27, 0.035], [0, 0.035]], 0, 0.84, 0);
  bottle(g, mats, 0x2c3b22, 0.02, 0.875, -0.08, 1.15);
  for (const [x, z] of [[0.12, 0.08], [-0.1, 0.1]] as const) lathe(g, mats.solid(0x7a1f2a, 0.25), [[0, 0], [0.024, 0], [0.03, 0.07], [0, 0.07]], x, 0.875, z);
}

/** Tragaperras; la pantalla mira a +X. */
function buildSlotMachine(g: THREE.Group, mats: Materials): void {
  const body = mats.solid(0x7b1f52, 0.35);
  const gold = mats.solid(0xe0b040, 0.35, 0.5);
  box(g, 0.42, 1.55, 0.58, 0, 0.78, 0, body);
  box(g, 0.44, 0.2, 0.6, 0, 1.64, 0, mats.solid(0xf0c63a, 0.4));
  box(g, 0.03, 0.42, 0.48, 0.21, 1.24, 0, mats.solid(0x10131a, 0.2));
  for (let i = 0; i < 9; i += 1) {
    const mat = mats.solid([0xf4f0e2, 0xe33a2c, 0xf2c02c, 0x35a05a, 0x3a86d8][(i * 2) % 5]!, 0.4);
    box(g, 0.02, 0.1, 0.12, 0.226, 1.36 - Math.floor(i / 3) * 0.12, -0.15 + (i % 3) * 0.15, mat);
  }
  box(g, 0.14, 0.05, 0.54, 0.24, 0.94, 0, gold);
  for (let i = 0; i < 4; i += 1) box(g, 0.05, 0.025, 0.07, 0.25, 0.975, -0.18 + i * 0.12, mats.solid([0xe33a2c, 0xf4f0e2, 0x35a05a, 0xf2c02c][i]!, 0.4));
  box(g, 0.03, 0.36, 0.46, 0.21, 0.6, 0, mats.solid(0x2c5f9a, 0.35));
  box(g, 0.08, 0.08, 0.3, 0.23, 0.3, 0, chrome(mats));
}

/** Futbolín a lo largo de X. */
function buildFoosball(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x6e4326);
  box(g, 1.3, 0.05, 0.66, 0, 0.72, 0, mats.solid(0x3f8a43, 0.7));
  for (const s of [-1, 1]) {
    box(g, 1.38, 0.28, 0.05, 0, 0.78, s * 0.35, wood);
    box(g, 0.05, 0.28, 0.7, s * 0.67, 0.78, 0, wood);
    box(g, 0.02, 0.004, 0.24, s * 0.52, 0.748, 0, mats.solid(0xf0eee2, 0.7));
    for (const z of [-0.28, 0.28]) box(g, 0.08, 0.66, 0.08, s * 0.58, 0.33, z, wood);
  }
  box(g, 0.012, 0.004, 0.62, 0, 0.748, 0, mats.solid(0xf0eee2, 0.7));
  const rod = chrome(mats);
  const teams = [mats.solid(0xc7342b, 0.5), mats.solid(0x2f5fa8, 0.5)];
  const rows = [[2, 0], [3, 0], [3, 1], [5, 0], [5, 1], [3, 0], [3, 1], [2, 1]] as const;
  for (const [i, [men, team]] of rows.entries()) {
    const x = -0.56 + i * 0.16;
    box(g, 0.016, 0.016, 0.98, x, 0.87, team ? 0.06 : -0.06, rod);
    box(g, 0.035, 0.035, 0.1, x, 0.87, (team ? 1 : -1) * 0.54, mats.solid(0x1c1c1e, 0.6));
    for (let k = 0; k < men; k += 1) {
      const z = ((k + 0.5) / men - 0.5) * 0.6;
      box(g, 0.035, 0.12, 0.04, x, 0.835, z, teams[team]!);
      ball(g, mats.solid(0xe2b48c, 0.6), 0.02, x, 0.91, z);
    }
  }
  ball(g, mats.solid(0xf7f4ea, 0.4), 0.017, 0.08, 0.765, 0.1);
}

/** Botellero de pared con espejo; el frente mira a +Z. */
export function buildBottles(g: THREE.Group, mats: Materials, w: number): void {
  const wood = mats.timber(0x5e3a24);
  box(g, w, 0.86, 0.28, 0, 0.43, 0, wood);
  for (let i = 0; i < 4; i += 1) box(g, w / 4 - 0.05, 0.66, 0.02, -w / 2 + (i + 0.5) * (w / 4), 0.45, 0.145, mats.timber(0x7a4d2e));
  box(g, w + 0.02, 0.04, 0.32, 0, 0.88, 0, mats.surface('granite'));
  box(g, w, 1.1, 0.03, 0, 1.45, -0.125, mats.solid(0x9fb4ba, 0.12, 0.7));
  for (const s of [-1, 1]) box(g, 0.05, 1.14, 0.2, s * (w / 2 - 0.025), 1.46, -0.04, wood);
  box(g, w + 0.06, 0.06, 0.24, 0, 2.04, -0.03, wood);
  const drinks = [0x3b5a2c, 0x7a3a1c, 0xd9a43a, 0x9a2f2a, 0xdfe6e4, 0x2c4a6a, 0xc97a2a] as const;
  for (const [row, y] of [0.9, 1.28, 1.66].entries()) {
    if (row > 0) box(g, w - 0.08, 0.025, 0.16, 0, y - 0.013, -0.05, wood);
    const count = Math.floor((w - 0.2) / 0.145);
    // La balda de abajo la tapa la barra; en las otras, grupos con hueco.
    for (let i = 0; i < count; i += 1) if (row > 0 && (i + row) % 5 < 4) bottle(g, mats, drinks[(Math.floor((i + row) / 5) * 3 + row * 2) % drinks.length]!, -w / 2 + 0.14 + i * 0.145, y, -0.04, 0.92 + ((i * 5 + row) % 3) * 0.08);
  }
}

/** Televisión en su brazo de pared; mira a +X. */
function buildTv(g: THREE.Group, mats: Materials): void {
  box(g, 0.14, 0.06, 0.06, -0.06, 1.86, 0, iron(mats));
  box(g, 0.08, 0.5, 0.78, 0.04, 1.86, 0, mats.solid(0x15171a, 0.35));
  const art = signPanel('bar', 'strip', 0.42, 0.7);
  if (!art) return;
  // La lámina está de pie: tumbada, el campo queda a lo ancho.
  const turned = new THREE.Group();
  art.rotation.z = Math.PI / 2;
  turned.add(art);
  turned.rotation.y = Math.PI / 2;
  turned.position.set(0.082, 1.86, 0);
  g.add(turned);
}

// ----------------------------------------------- mostradores, ropa y armas

/** Caja registradora: teclas hacia el dependiente (−Z) y visor hacia el cliente. */
function register(g: THREE.Group, mats: Materials, x: number): void {
  const body = mats.solid(0x2f3338, 0.5);
  box(g, 0.36, 0.1, 0.36, x, 1.04, 0, body);
  box(g, 0.32, 0.12, 0.16, x, 1.14, 0.08, mats.solid(0x3d4248, 0.45));
  box(g, 0.3, 0.02, 0.17, x, 1.1, -0.08, mats.solid(0x565d64, 0.5)).rotation.x = -0.22;
  for (let i = 0; i < 12; i += 1) box(g, 0.035, 0.014, 0.028, x - 0.1 + (i % 4) * 0.066, 1.125 + Math.floor(i / 4) * 0.009, -0.13 + Math.floor(i / 4) * 0.045, mats.solid(i === 11 ? 0xb5402f : 0xe6dcc4, 0.5));
  box(g, 0.2, 0.07, 0.03, x, 1.24, 0.12, mats.solid(0x12161a, 0.25));
  box(g, 0.15, 0.035, 0.01, x, 1.24, 0.137, mats.solid(0x7fd08a, 0.4));
}

export function buildClothesCounter(g: THREE.Group, mats: Materials, w: number): void {
  const d = COUNTER_DEPTH;
  const wood = mats.timber(0xb08a5e);
  box(g, w - 0.04, 0.9, d - 0.06, 0, 0.46, 0, mats.solid(0xe6e0d2, 0.7));
  for (let i = 0; i < Math.floor((w - 0.15) / 0.35); i += 1) box(g, 0.05, 0.8, 0.02, -w / 2 + 0.25 + i * 0.35, 0.46, d / 2 - 0.025, wood);
  box(g, w, 0.06, d + 0.06, 0, 0.96, 0, wood);
  register(g, mats, 0.95);
  for (let i = 0; i < 4; i += 1) box(g, 0.36, 0.05, 0.3, -0.75, 1.02 + i * 0.05, 0, mats.cloth(FABRICS[i * 2]!));
  box(g, 0.2, 0.28, 0.1, 0.1, 1.13, 0, mats.solid(0x9b3f2c, 0.8));
}

/** Barra con prendas colgadas; va a lo largo de Z. */
export function buildRail(g: THREE.Group, mats: Materials, length: number, seed: number): void {
  const metal = mats.solid(0x9ea3a5, 0.3, 0.8);
  for (const z of [-length / 2 + 0.05, length / 2 - 0.05]) {
    box(g, 0.04, 1.6, 0.04, 0, 0.8, z, metal);
    box(g, 0.44, 0.04, 0.06, 0, 0.03, z, metal);
  }
  box(g, 0.035, 0.035, length - 0.08, 0, 1.6, 0, metal);
  const count = Math.floor((length - 0.3) / 0.16);
  for (let i = 0; i < count; i += 1) {
    const z = -length / 2 + 0.2 + i * 0.16;
    const cloth = mats.cloth(FABRICS[(Math.floor(i / 3) * 2 + seed) % FABRICS.length]!);
    const long = i % 7 < 4 ? 0.68 : 0.95;
    box(g, 0.02, 0.09, 0.012, 0, 1.55, z, metal);
    box(g, 0.4, long - 0.08, 0.055, 0, 1.44 - long / 2, z, cloth);
    box(g, 0.28, 0.1, 0.05, 0, 1.46, z, cloth);
  }
}

function buildMirror(g: THREE.Group, mats: Materials): void {
  g.name = 'Mirror';
  box(g, 0.04, 1.8, 0.8, 0, 1, 0, mats.timber(0x6a4a30));
  box(g, 0.02, 1.68, 0.68, 0.02, 1, 0, mats.solid(0xc3d2d8, 0.06, 0.9));
}

function buildFoldedTable(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x9a7443);
  box(g, 1.1, 0.05, 0.8, 0, 0.72, 0, wood);
  for (const x of [-0.48, 0.48]) for (const z of [-0.33, 0.33]) box(g, 0.06, 0.7, 0.06, x, 0.35, z, wood);
  for (let i = 0; i < 6; i += 1) {
    if (i === 1 || i === 3) continue;
    for (let k = 0; k < 2 + (i % 2); k += 1) box(g, 0.28, 0.045, 0.3, -0.35 + (i % 3) * 0.35, 0.77 + k * 0.046, i < 3 ? -0.19 : 0.19, mats.cloth(FABRICS[(i * 2) % FABRICS.length]!));
  }
}

/** Probador: tres tabiques y una cortina a medio correr. */
function buildFittingRoom(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x8a6a45);
  box(g, 0.04, 2.05, 1, 0.45, 1.02, 0, wood);
  for (const z of [-0.48, 0.48]) box(g, 0.94, 2.05, 0.04, 0, 1.02, z, wood);
  box(g, 0.03, 0.03, 0.96, -0.46, 1.98, 0, mats.solid(0xb4b8ba, 0.28, 0.85));
  for (let i = 0; i < 6; i += 1) box(g, 0.05, 1.8, 0.09, -0.46 + (i % 2) * 0.03, 1.05, -0.42 + i * 0.09, mats.cloth(0x7a2f33));
}

function buildWaitingBench(g: THREE.Group, mats: Materials): void {
  const seat = mats.cloth(0x7a3530);
  const metal = mats.solid(0xb4b8ba, 0.28, 0.85);
  for (const z of [-0.55, 0, 0.55]) {
    box(g, 0.42, 0.08, 0.48, 0, 0.44, z, seat);
    box(g, 0.06, 0.42, 0.48, -0.2, 0.74, z, seat);
  }
  for (const z of [-0.78, 0.78]) box(g, 0.36, 0.42, 0.04, 0, 0.21, z, metal);
}

/** Espejo con balda de productos; el frente mira a −X. */
export function buildBarberStation(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x5e4028);
  box(g, 0.04, 1.2, 1.1, 0.19, 1.55, 0, wood);
  box(g, 0.02, 1.08, 0.98, 0.165, 1.55, 0, mats.solid(0xc3d2d8, 0.06, 0.9));
  box(g, 0.4, 0.06, 1.25, 0, 0.88, 0, mats.surface('granite'));
  box(g, 0.34, 0.5, 1.15, 0.03, 0.6, 0, wood);
  for (let i = 0; i < 7; i += 1) lathe(g, mats.solid(GOODS[i]!, 0.3), [[0, 0], [0.03, 0], [0.03, 0.11 + (i % 3) * 0.03], [0.012, 0.15 + (i % 3) * 0.03], [0, 0.16 + (i % 3) * 0.03]], 0.08, 0.91, -0.48 + i * 0.16);
}

/** Sillón de barbero mirando al espejo (+X). */
export function buildBarberChair(g: THREE.Group, mats: Materials): void {
  const leather = mats.solid(0x7a2a26, 0.45);
  const metal = mats.solid(0xc4c8ca, 0.22, 0.9);
  lathe(g, metal, [[0, 0], [0.3, 0], [0.3, 0.03], [0.06, 0.07], [0.05, 0.42], [0, 0.42]], 0, 0, 0);
  box(g, 0.52, 0.12, 0.5, 0, 0.5, 0, leather);
  box(g, 0.12, 0.6, 0.48, -0.27, 0.84, 0, leather).rotation.z = 0.14;
  box(g, 0.1, 0.17, 0.26, -0.35, 1.24, 0, leather).rotation.z = 0.14;
  for (const z of [-0.3, 0.3]) {
    box(g, 0.42, 0.06, 0.08, 0, 0.74, z, leather);
    box(g, 0.04, 0.24, 0.04, 0.1, 0.62, z, metal);
  }
  box(g, 0.2, 0.03, 0.36, 0.42, 0.2, 0, metal);
}

function buildGunCounter(g: THREE.Group, mats: Materials, w: number, d: number): void {
  const cabinet = mats.solid(0x27332f, 0.84);
  const wood = mats.solid(0x4a3423, 0.74);
  const top = mats.solid(0x2c2925, 0.48);
  const steel = mats.solid(0x3b4047, 0.4, 0.6);
  const dark = mats.solid(0x16191d, 0.55);
  const brass = mats.solid(0xd9a441, 0.35, 0.65);
  const velvet = mats.solid(0x5a2024, 0.92);
  const paper = mats.solid(0xe6dcc4, 0.85);

  // Cuerpo, zócalo y tablero del mostrador.
  box(g, w - 0.08, 0.12, d - 0.1, 0, 0.06, 0, dark);
  box(g, w - 0.06, 0.8, d - 0.06, 0, 0.5, 0, cabinet);
  box(g, w, 0.08, d + 0.04, 0, 0.94, 0, top);
  // Molduras del frente (lado +Z, el que ve el cliente).
  box(g, w - 0.28, 0.46, 0.03, 0, 0.5, d / 2 - 0.03, wood);
  box(g, w - 0.4, 0.04, 0.04, 0, 0.76, d / 2 - 0.02, brass);
  box(g, w - 0.4, 0.04, 0.04, 0, 0.25, d / 2 - 0.02, brass);

  // Vitrina de exposición: base de terciopelo, pistolas y tapa de cristal.
  box(g, 1.5, 0.03, 0.4, -0.36, 0.995, 0, velvet);
  buildCounterGun(g, mats, -0.72, 1.02, 0.02, steel, wood);
  buildCounterGun(g, mats, -0.2, 1.02, 0.02, steel, wood);
  // Caja de munición abierta junto a las pistolas.
  box(g, 0.16, 0.07, 0.11, 0.08, 1.045, 0.05, mats.solid(0x4d5b36, 0.85));
  for (let i = 0; i < 4; i += 1) {
    box(g, 0.018, 0.05, 0.018, 0.03 + i * 0.032, 1.1, 0.05, brass);
  }
  const glass = mats.glass;
  const caseW = 1.5;
  const caseD = 0.42;
  const caseH = 0.3;
  for (const [px, pz] of [
    [-0.72, -0.18],
    [0.0, -0.18],
    [-0.72, 0.18],
    [0.0, 0.18],
  ] as const) {
    box(g, 0.025, caseH, 0.025, -0.36 + (px + 0.72), 1.0 + caseH / 2, pz, brass);
  }
  box(g, caseW, 0.025, caseD, -0.36, 1.0 + caseH, 0, glass);
  box(g, 0.025, caseH, caseD, -0.36 - caseW / 2, 1.0 + caseH / 2, 0, glass);
  box(g, 0.025, caseH, caseD, -0.36 + caseW / 2, 1.0 + caseH / 2, 0, glass);

  // Caja registradora.
  box(g, 0.36, 0.2, 0.32, 0.95, 1.08, 0.02, mats.solid(0x2f3338, 0.6));
  box(g, 0.3, 0.12, 0.26, 0.95, 1.24, 0.02, mats.solid(0x3d4248, 0.5));
  box(g, 0.22, 0.09, 0.02, 0.95, 1.29, 0.16, dark);
  box(g, 0.16, 0.03, 0.01, 0.95, 1.29, 0.172, paper);
  // Salvapapeles con formularios de licencia a la derecha.
  box(g, 0.24, 0.02, 0.3, 0.42, 0.99, -0.02, mats.solid(0x3a2c20, 0.8));
  box(g, 0.2, 0.012, 0.26, 0.42, 1.004, -0.02, paper);
}

/** Mostrador de tienda o barra de bar, con su caja. El cliente queda en +Z. */
export function buildCounter(g: THREE.Group, mats: Materials, bar: boolean, w: number, club = false): void {
  const d = COUNTER_DEPTH;
  const wood = mats.timber(bar ? 0x6a3f26 : 0x9a7443);
  const metal = mats.solid(0xb4b8ba, 0.28, 0.85);
  const dark = mats.solid(0x1d1f22, 0.5);
  box(g, w - 0.08, 0.1, d - 0.1, 0, 0.05, 0, dark);
  box(g, w - 0.04, 0.84, d - 0.06, 0, 0.52, 0, wood);
  for (let i = 0; i < Math.floor((w - 0.1) / 0.42); i += 1) box(g, 0.34, 0.6, 0.02, -w / 2 + 0.27 + i * 0.42, 0.52, d / 2 - 0.03, mats.timber(bar ? 0x7d4c2e : 0xb0885a));
  box(g, w, 0.06, d + 0.06, 0, 0.96, 0, bar ? mats.surface('granite') : wood);
  register(g, mats, 0.95);
  if (club) {
    // Grifo, cubitera con botellas, cocteleras, copas y vasos de tubo.
    lathe(g, metal, [[0, 0], [0.06, 0], [0.03, 0.04], [0.025, 0.3], [0.05, 0.34], [0, 0.36]], -0.38, 0.99, 0);
    lathe(g, metal, [[0, 0], [0.13, 0], [0.17, 0.2], [0.16, 0.2], [0.13, 0.12], [0, 0.12]], -0.95, 0.99, 0);
    for (let i = 0; i < 3; i += 1) lathe(g, mats.solid([0x24301f, 0x3a1720, 0xd8e4e8][i]!, 0.2), [[0, 0], [0.036, 0], [0.036, 0.19], [0.013, 0.25], [0.013, 0.32], [0, 0.32]], -1 + i * 0.06, 1.05, (i % 2) * 0.07 - 0.03).rotation.z = 0.25 - i * 0.2;
    for (const x of [0.05, 0.2]) lathe(g, metal, [[0, 0], [0.04, 0], [0.05, 0.13], [0.035, 0.19], [0.018, 0.21], [0, 0.22]], x, 0.99, -0.12);
    for (let i = 0; i < 6; i += 1) lathe(g, mats.solid(i % 3 === 0 ? 0xe0a232 : i % 3 === 1 ? 0xdfeef0 : 0x38c8a8, 0.12), [[0, 0], [0.028, 0], [0.034, 0.15], [0, 0.13]], 0.02 + (i % 3) * 0.1, 0.99, 0.04 + Math.floor(i / 3) * 0.12);
    box(g, 0.34, 0.012, 0.24, w / 2 - 0.35, 0.997, 0.08, dark);
    for (let i = 0; i < 4; i += 1) lathe(g, mats.solid(0xdfeef0, 0.1), [[0, 0], [0.034, 0], [0.006, 0.01], [0.006, 0.08], [0.05, 0.14], [0.042, 0.19], [0, 0.17]], w / 2 - 0.46 + (i % 2) * 0.2, 1, 0.02 + Math.floor(i / 2) * 0.12);
    return;
  }
  if (bar) {
    // Cafetera, grifo de cerveza, expositor de tapas y botellas.
    box(g, 0.6, 0.36, 0.36, -0.9, 1.19, -0.04, metal);
    box(g, 0.56, 0.05, 0.3, -0.9, 1.4, -0.04, mats.solid(0x8c3a30, 0.4));
    for (const x of [-1.02, -0.78]) box(g, 0.05, 0.05, 0.14, x, 1.12, 0.18, dark);
    lathe(g, mats.solid(0xa07c40, 0.3, 0.8), [[0, 0], [0.06, 0], [0.03, 0.04], [0.025, 0.3], [0.05, 0.34], [0, 0.36]], -0.38, 0.99, 0);
    box(g, 0.7, 0.03, 0.34, 0.22, 1.0, 0, metal);
    for (let i = 0; i < 4; i += 1) lathe(g, mats.solid(0xe9e2d2, 0.4), [[0, 0], [0.06, 0], [0.085, 0.025], [0, 0.02]], -0.04 + i * 0.17, 1.02, 0);
    for (let i = 0; i < 4; i += 1) box(g, 0.08, 0.035, 0.07, -0.04 + i * 0.17, 1.05, 0, mats.solid(GOODS[(i * 2) % GOODS.length]!, 0.7));
    box(g, 0.72, 0.012, 0.36, 0.22, 1.2, 0, mats.glass);
    return;
  }
  // Báscula, tarros de caramelos y periódicos.
  box(g, 0.3, 0.07, 0.26, 0.4, 1.03, 0, mats.solid(0xdfe0da, 0.34, 0.1));
  lathe(g, metal, [[0, 0], [0.12, 0], [0.15, 0.03], [0, 0.02]], 0.4, 1.08, 0);
  for (let i = 0; i < 3; i += 1) {
    lathe(g, mats.solid(GOODS[i]!, 0.25), [[0, 0], [0.065, 0], [0.07, 0.14], [0.05, 0.17], [0, 0.17]], -0.3 - i * 0.19, 0.99, 0);
    lathe(g, dark, [[0.055, 0], [0.055, 0.03], [0, 0.035]], -0.3 - i * 0.19, 1.16, 0);
  }
  box(g, 0.3, 0.06, 0.4, -1.08, 1.02, 0, mats.solid(0xd9d5c8, 0.95));
}

/** Pistola low-poly expuesta en el mostrador, con cañón hacia +X. */
function buildCounterGun(
  g: THREE.Group,
  mats: Materials,
  x: number,
  y: number,
  z: number,
  steel: THREE.Material,
  grip: THREE.Material,
): void {
  const gun = new THREE.Group();
  gun.position.set(x, y, z);
  box(gun, 0.24, 0.045, 0.04, 0, 0.035, 0, steel);
  box(gun, 0.05, 0.1, 0.042, -0.085, -0.025, 0, grip);
  box(gun, 0.03, 0.03, 0.02, 0.12, 0.035, 0, mats.solid(0x22262b, 0.4, 0.6));
  g.add(gun);
}

/** Armero de pared con seis escopetas de pie; mira a +X. */
function buildGunRack(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x3c281a);
  const edge = mats.timber(0x6a452b);
  const steel = mats.solid(0x4a5058, 0.32, 0.7);
  box(g, 0.05, 1.72, 2.3, 0, 1.32, 0, mats.cloth(0x7a5a3a));
  for (const s of [-1, 1]) {
    box(g, 0.09, 1.76, 0.07, 0.02, 1.32, s * 1.14, edge);
    box(g, 0.09, 0.07, 2.34, 0.02, 1.32 + s * 0.87, 0, edge);
  }
  // Repisa con rebajes para las culatas y listón de arriba para los cañones.
  box(g, 0.17, 0.05, 2.2, 0.07, 0.56, 0, wood);
  box(g, 0.08, 0.06, 2.2, 0.04, 1.72, 0, wood);
  for (let i = 0; i < 6; i += 1) {
    const gun = new THREE.Group();
    gun.position.set(0.09, 0.59, -0.92 + i * 0.37);
    const stock = mats.timber([0x9a5f34, 0x6e3f22, 0xb07a45][i % 3]!, 0.45);
    // Culata ancha abajo, garganta, báscula, guardamanos y cañón.
    box(gun, 0.045, 0.3, 0.13, 0, 0.15, 0.02, stock);
    box(gun, 0.04, 0.2, 0.075, 0, 0.36, 0, stock).rotation.x = 0.16;
    box(gun, 0.05, 0.17, 0.07, 0, 0.52, -0.015, mats.solid(i % 2 ? 0xa8a294 : 0x3a3f46, 0.3, 0.7));
    box(gun, 0.012, 0.07, 0.05, 0, 0.46, 0.045, steel);
    box(gun, 0.045, 0.26, 0.055, 0, 0.73, -0.015, stock);
    for (const s of i % 2 ? [-1, 1] : [0]) lathe(gun, steel, [[0, 0], [0.013, 0], [0.013, 0.62], [0, 0.62]], 0.012, 0.8, -0.018 + s * 0.013);
    if (i % 3 === 2) lathe(gun, mats.solid(0x1a1c1f, 0.3, 0.4), [[0, 0], [0.024, 0.01], [0.017, 0.05], [0.017, 0.17], [0.026, 0.22], [0, 0.22]], 0.04, 0.56, -0.06);
    g.add(gun);
  }
}

function buildSafe(g: THREE.Group, mats: Materials): void {
  const body = mats.solid(0x2c3238, 0.55, 0.45);
  const door = mats.solid(0x3b434b, 0.45, 0.55);
  const steel = mats.solid(0xb8bec4, 0.3, 0.8);
  const brass = mats.solid(0xd9a441, 0.35, 0.65);

  box(g, 0.55, 0.8, 0.55, 0, 0.4, 0, body);
  // La puerta mira al interior de la tienda (−Z).
  box(g, 0.43, 0.62, 0.03, 0, 0.42, -0.285, door);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 12), steel);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0, 0.52, -0.315);
  g.add(dial);
  box(g, 0.03, 0.03, 0.03, 0, 0.52, -0.335, brass);
  box(g, 0.035, 0.24, 0.035, 0.14, 0.42, -0.31, steel);
  box(g, 0.55, 0.05, 0.55, 0, 0.83, 0, mats.solid(0x22272c, 0.5, 0.4));
}

function buildCrate(
  g: THREE.Group,
  mats: Materials,
  w: number,
  h: number,
  d: number,
  woodColor: number,
): void {
  const wood = mats.solid(woodColor, 0.84);
  const dark = mats.solid(0x3c2a1b, 0.86);
  const metal = mats.surface('metal');
  box(g, w, h, d, 0, h / 2, 0, wood);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(g, 0.05, h + 0.02, 0.05, sx * (w / 2 - 0.03), h / 2, sz * (d / 2 - 0.03), dark);
    }
  }
  box(g, w + 0.02, 0.05, d + 0.02, 0, h * 0.78, 0, dark);
  box(g, w + 0.02, 0.05, d + 0.02, 0, h * 0.22, 0, dark);
  box(g, 0.1, 0.06, 0.02, 0, h * 0.66, d / 2 + 0.01, metal);
  // Rótulo de munición pintado en la tapa.
  box(g, w * 0.42, 0.015, d * 0.3, 0, h + 0.008, 0, mats.solid(0xd9a441, 0.7));
}

/** Perchero redondo con prendas alrededor. */
export function buildRoundRack(g: THREE.Group, mats: Materials): void {
  const metal = chrome(mats);
  lathe(g, metal, [[0, 0], [0.24, 0], [0.24, 0.02], [0.03, 0.04], [0.022, 1.3], [0, 1.3]], 0, 0, 0);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.014, 6, 30), metal);
  hoop.rotation.x = Math.PI / 2;
  hoop.position.y = 1.3;
  g.add(hoop);
  for (const a of [0, Math.PI / 2]) {
    const arm = box(g, 0.68, 0.02, 0.02, 0, 1.3, 0, metal);
    arm.rotation.y = a;
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const garment = new THREE.Group();
    garment.position.set(Math.cos(a) * 0.34, 1.25, Math.sin(a) * 0.34);
    garment.rotation.y = -a;
    const cloth = mats.cloth(FABRICS[Math.floor(i / 3) % FABRICS.length]!);
    box(garment, 0.24, 0.1, 0.045, 0, -0.05, 0, cloth);
    box(garment, 0.2, 0.5 + (i % 4) * 0.05, 0.04, 0, -0.32 - (i % 4) * 0.025, 0, cloth);
    g.add(garment);
  }
}

/** Casillero con zapatos abajo y bolsos arriba; el frente mira a +X. */
export function buildCubbies(g: THREE.Group, mats: Materials, length: number): void {
  const wood = mats.solid(0xf0eadd, 0.6);
  const count = Math.round(length / 0.4);
  const wide = length / count;
  box(g, 0.02, 1.5, length, -0.16, 0.75, 0, mats.solid(0xd8c9b4, 0.8));
  for (let i = 0; i <= count; i += 1) box(g, 0.33, 1.5, 0.025, 0, 0.75, -length / 2 + i * wide, wood);
  for (let row = 0; row <= 4; row += 1) box(g, 0.33, 0.025, length, 0, row === 0 ? 0.06 : row * 0.37, 0, wood);
  for (let row = 0; row < 4; row += 1) {
    const y = (row === 0 ? 0.06 : row * 0.37) + 0.013;
    for (let i = 0; i < count; i += 1) {
      const z = -length / 2 + (i + 0.5) * wide;
      if ((i + row * 2) % 3 === 2) continue;
      const color = FABRICS[(i * 2 + row * 3) % FABRICS.length]!;
      if (row < 3) {
        for (const s of [-1, 1]) {
          const shoe = mats.solid(color, 0.45);
          cushion(g, shoe, 0.22, 0.06, 0.08, 0.02, y + 0.035, z + s * 0.065);
          cushion(g, shoe, 0.1, 0.09, 0.075, -0.05, y + 0.07, z + s * 0.065);
        }
      } else {
        cushion(g, mats.solid(color, 0.5), 0.13, 0.2, 0.26, 0, y + 0.1, z);
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 5, 12, Math.PI), mats.solid(0x3a2a20, 0.6));
        strap.rotation.y = Math.PI / 2;
        strap.position.set(0, y + 0.19, z);
        g.add(strap);
      }
    }
  }
  // Sombreros encima.
  for (let i = 0; i < 4; i += 1) lathe(g, mats.cloth([0xcdb58c, 0x4a4038, 0x7a4a42, 0xe2ddd0][i]!), [[0, 0.13], [0.07, 0.12], [0.085, 0.02], [0.16, 0.01], [0.16, 0], [0, 0]], 0, 1.5, -length / 2 + (i + 0.5) * (length / 4));
}

export function buildPouf(g: THREE.Group, mats: Materials): void {
  lathe(g, mats.cloth(0xb0596a), [[0, 0], [0.2, 0], [0.235, 0.06], [0.24, 0.32], [0.2, 0.4], [0, 0.42]], 0, 0, 0);
  ball(g, mats.solid(0xe8d7a0, 0.5), 0.025, 0, 0.42, 0);
}

/** Maniquíes sobre la tarima, vestidos y mirando a la calle. */
export function buildFashionWindow(g: THREE.Group, mats: Materials, w: number): void {
  platform(g, mats, w, 0xd8c3a0);
  const looks = [[0xb0394a, 0x2f3138], [0xe2ddd0, 0x34495c], [0xc9a13f, 0x5d5474], [0x5b7a4e, 0x6b6558]] as const;
  const count = Math.max(2, Math.floor(w / 0.85));
  for (let i = 0; i < count; i += 1) {
    const doll = new THREE.Group();
    doll.position.set(-w / 2 + (i + 0.5) * (w / count), 0.46, 0);
    // El maniquí mira a +X: se gira hacia el cristal, cada uno un poco distinto.
    doll.rotation.y = -Math.PI / 2 + (i - (count - 1) / 2) * 0.25;
    const [top, bottom] = looks[i % looks.length]!;
    buildMannequin(doll, mats, top, bottom);
    if (i % 2) lathe(doll, mats.cloth(0x8c3f45), [[0.07, 0], [0.095, 0.04], [0.06, 0.1]], 0, 1.4, 0);
    g.add(doll);
  }
  for (let i = 0; i < count - 1; i += 1) cushion(g, mats.solid([0x6a3f2a, 0x2f3138, 0xb0596a][i % 3]!, 0.45), 0.24, 0.18, 0.12, -w / 2 + (i + 1) * (w / count), 0.55, 0.1);
}

// ----------------------------------------------------------------- peluquería

/** Recepción: agenda, teléfono, caja y frascos. El cliente queda en +Z. */
function buildBarberDesk(g: THREE.Group, mats: Materials, w: number): void {
  const d = COUNTER_DEPTH;
  box(g, w - 0.08, 0.1, d - 0.1, 0, 0.05, 0, mats.solid(0x1d1f22, 0.5));
  box(g, w - 0.04, 0.84, d - 0.06, 0, 0.52, 0, mats.solid(0xf0eee6, 0.35));
  box(g, w - 0.02, 0.1, d - 0.04, 0, 0.74, 0, mats.solid(0x2b4f8c, 0.4));
  box(g, w - 0.02, 0.05, d - 0.04, 0, 0.64, 0, mats.solid(0xb5302a, 0.4));
  box(g, w, 0.06, d + 0.06, 0, 0.96, 0, mats.solid(0xdfe3e2, 0.2));
  register(g, mats, 0.95);
  // Agenda abierta con su bolígrafo.
  for (const s of [-1, 1]) box(g, 0.17, 0.02, 0.24, 0.32 + s * 0.088, 1.0, 0.02, mats.solid(0xf6f2e6, 0.85)).rotation.z = s * -0.05;
  box(g, 0.012, 0.012, 0.15, 0.42, 1.02, 0.04, mats.solid(0x2b4f8c, 0.4)).rotation.y = 0.5;
  // Teléfono.
  cushion(g, mats.solid(0xb5302a, 0.35), 0.2, 0.08, 0.18, -0.15, 1.03, 0);
  cushion(g, mats.solid(0x8f221d, 0.35), 0.24, 0.045, 0.055, -0.15, 1.09, -0.02);
  for (let i = 0; i < 9; i += 1) bottle(g, mats, [0x2e8b8b, 0xe2a04a, 0xc2486a, 0xf0ece0][i % 4]!, -1.18 + (i % 5) * 0.12, 0.99, i < 5 ? -0.12 : 0.05, 0.75 + (i % 3) * 0.1);
}

function buildMagazines(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x8a6a45);
  box(g, 0.4, 0.04, 0.66, 0, 0.4, 0, wood);
  for (const x of [-0.16, 0.16]) for (const z of [-0.28, 0.28]) box(g, 0.035, 0.38, 0.035, x, 0.19, z, wood);
  for (let i = 0; i < 6; i += 1) box(g, 0.19, 0.012, 0.26, (i % 2) * 0.09 - 0.04, 0.426 + i * 0.012, i < 3 ? -0.15 : 0.14, mats.solid([0xc2486a, 0x2e6b8b, 0xe2b04a, 0xf0ece0, 0x6a8f4a, 0x8a3a2c][i]!, 0.5)).rotation.y = i * 0.35 - 0.7;
}

function buildCoatStand(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x4c3020);
  lathe(g, wood, [[0, 0], [0.18, 0], [0.17, 0.03], [0.03, 0.06], [0.022, 1.7], [0, 1.74]], 0, 0, 0);
  for (let i = 0; i < 4; i += 1) {
    const hook = box(g, 0.2, 0.025, 0.025, Math.cos(i * 1.571) * 0.09, 1.62, Math.sin(i * 1.571) * 0.09, wood);
    hook.rotation.set(0, -i * 1.571, 0.4);
  }
  cushion(g, mats.cloth(0x3f4a5c), 0.12, 0.78, 0.26, 0.14, 1.2, 0);
  lathe(g, mats.cloth(0x4a4038), [[0, 0.12], [0.07, 0.11], [0.085, 0.02], [0.15, 0.01], [0.15, 0], [0, 0]], -0.02, 1.7, 0);
}

/** Lavacabezas al norte y sillón reclinado al sur. */
function buildWashUnit(g: THREE.Group, mats: Materials): void {
  const china = mats.solid(0xf4f2ec, 0.18);
  const leather = mats.solid(0x26292d, 0.4);
  box(g, 0.56, 0.72, 0.4, 0, 0.36, -0.53, mats.solid(0x33383c, 0.5));
  const bowl = lathe(g, china, [[0.1, 0], [0.25, 0.13], [0.28, 0.17], [0.235, 0.17], [0.08, 0.04], [0, 0.04]], 0, 0.72, -0.5);
  bowl.scale.z = 0.8;
  box(g, 0.035, 0.18, 0.035, 0, 0.98, -0.68, chrome(mats));
  box(g, 0.035, 0.03, 0.15, 0, 1.06, -0.62, chrome(mats));
  cushion(g, leather, 0.52, 0.16, 0.6, 0, 0.44, 0.22);
  cushion(g, leather, 0.5, 0.62, 0.15, 0, 0.68, -0.14).rotation.x = -0.42;
  cushion(g, leather, 0.46, 0.12, 0.3, 0, 0.36, 0.58).rotation.x = 0.5;
  for (const s of [-1, 1]) {
    box(g, 0.06, 0.05, 0.42, s * 0.29, 0.66, 0.14, leather);
    box(g, 0.04, 0.6, 0.04, s * 0.29, 0.34, 0.26, chrome(mats));
  }
}

/** Sillón con secador de casco, de espaldas a la calle. */
function buildDryer(g: THREE.Group, mats: Materials): void {
  const leather = mats.solid(0x2e6b7a, 0.45);
  const metal = chrome(mats);
  for (const x of [-0.24, 0.24]) for (const z of [-0.2, 0.22]) box(g, 0.035, 0.36, 0.035, x, 0.18, z, metal);
  cushion(g, leather, 0.58, 0.16, 0.54, 0, 0.42, 0);
  cushion(g, leather, 0.56, 0.6, 0.14, 0, 0.72, 0.25).rotation.x = 0.12;
  for (const s of [-1, 1]) cushion(g, leather, 0.09, 0.1, 0.46, s * 0.29, 0.62, 0);
  box(g, 0.04, 0.72, 0.04, 0, 1.24, 0.33, metal);
  const hood = lathe(g, mats.solid(0xe6e2d6, 0.25), [[0.16, 0], [0.185, 0.02], [0.18, 0.14], [0.12, 0.25], [0, 0.28]], 0, 1.34, 0.1);
  hood.rotation.x = -0.12;
  lathe(g, metal, [[0.187, 0.03], [0.192, 0.045], [0.187, 0.06]], 0, 1.34, 0.1).rotation.x = -0.12;
}

// -------------------------------------------------------------------- armería

/** Isleta acristalada con navajas y cuchillos sobre terciopelo; va a lo largo de Z. */
function buildVitrine(g: THREE.Group, mats: Materials): void {
  const wood = mats.timber(0x4a3020);
  const brass = mats.solid(0xb98f3f, 0.35, 0.65);
  const steel = mats.solid(0xc4c9cc, 0.2, 0.85);
  box(g, 0.68, 0.74, 1.48, 0, 0.4, 0, wood);
  for (const s of [-1, 1]) for (const z of [-0.36, 0.36]) box(g, 0.02, 0.5, 0.6, s * 0.345, 0.42, z, mats.timber(0x5f4029));
  box(g, 0.7, 0.05, 1.5, 0, 0.79, 0, wood);
  box(g, 0.6, 0.02, 1.4, 0, 0.82, 0, mats.cloth(0x6b2226));
  for (let i = 0; i < 9; i += 1) {
    const z = -0.6 + i * 0.15;
    const long = 0.13 + (i % 3) * 0.05;
    box(g, long, 0.01, 0.028, 0.1, 0.84, z, steel).rotation.y = 0.16;
    box(g, 0.11, 0.02, 0.032, 0.1 - long / 2 - 0.055, 0.843, z + 0.02, mats.timber([0x7a4a2a, 0x2a1d16, 0xb08a5a][i % 3]!)).rotation.y = 0.16;
  }
  for (const x of [-0.33, 0.33]) for (const z of [-0.73, 0.73]) box(g, 0.025, 0.28, 0.025, x, 0.95, z, brass);
  for (const s of [-1, 1]) {
    box(g, 0.025, 0.025, 1.48, s * 0.33, 1.09, 0, brass);
    box(g, 0.68, 0.025, 0.025, 0, 1.09, s * 0.73, brass);
    box(g, 0.01, 0.26, 1.44, s * 0.33, 0.95, 0, mats.glass);
  }
  box(g, 0.64, 0.01, 1.44, 0, 1.095, 0, mats.glass);
}

/** Estantes de cajas de munición; el frente mira a +X. */
function buildAmmoShelves(g: THREE.Group, mats: Materials, length: number): void {
  const wood = mats.timber(0x4a3020);
  box(g, 0.03, 1.5, length, -0.16, 0.75, 0, wood);
  for (const z of [-length / 2 + 0.015, length / 2 - 0.015]) box(g, 0.34, 1.5, 0.03, 0, 0.75, z, wood);
  box(g, 0.36, 0.04, length, 0, 1.5, 0, wood);
  const labels = [0x9a5044, 0x4a6246, 0xbf9f62, 0x4a6078, 0xd8cfb4] as const;
  for (let row = 0; row < 3; row += 1) {
    const y = 0.12 + row * 0.48;
    box(g, 0.34, 0.03, length - 0.04, 0, y, 0, wood);
    for (let i = 0; i * 0.17 < length - 0.24; i += 1) {
      if ((i + row) % 4 === 3) continue;
      const color = mats.solid(labels[(Math.floor(i / 2) * 2 + row) % 5]!, 0.7);
      for (let k = 0; k < 1 + ((i * 3 + row) % 3); k += 1) {
        box(g, 0.2, 0.075, 0.14, 0.03, y + 0.054 + k * 0.078, -length / 2 + 0.13 + i * 0.17, color);
        box(g, 0.006, 0.03, 0.1, 0.132, y + 0.054 + k * 0.078, -length / 2 + 0.13 + i * 0.17, mats.solid(0xefe6cd, 0.8));
      }
    }
  }
}

/** Chalecos y chaquetas de campo, con botas debajo. */
function buildHuntingRail(g: THREE.Group, mats: Materials, length: number): void {
  const metal = iron(mats);
  for (const s of [-1, 1]) {
    box(g, 0.035, 1.5, 0.035, 0, 0.75, s * (length / 2 - 0.04), metal);
    box(g, 0.44, 0.035, 0.05, 0, 0.02, s * (length / 2 - 0.04), metal);
  }
  box(g, 0.03, 0.03, length, 0, 1.5, 0, metal);
  for (let i = 0; i < 6; i += 1) {
    const cloth = mats.cloth([0x55613c, 0x6b5a3a, 0xc9682a, 0x4a4a34][Math.floor(i / 2) % 4]!);
    const z = -length / 2 + 0.15 + i * ((length - 0.3) / 5);
    box(g, 0.4, 0.12, 0.05, 0, 1.4, z, cloth);
    box(g, 0.32, 0.56, 0.055, 0, 1.12, z, cloth);
  }
  for (const z of [-0.25, 0.1]) for (const s of [-0.06, 0.06]) {
    cushion(g, mats.solid(0x2f3a26, 0.5), 0.26, 0.1, 0.09, 0.04, 0.06, z + s);
    cushion(g, mats.solid(0x2f3a26, 0.5), 0.11, 0.34, 0.09, -0.04, 0.22, z + s);
  }
}

/** Banco del armero: tornillo, flexo, herramientas y una escopeta a medio montar. Mira a +X. */
function buildWorkbench(g: THREE.Group, mats: Materials, length: number): void {
  const wood = mats.timber(0x7c593c);
  const steel = mats.solid(0x3d434a, 0.4, 0.6);
  box(g, 0.62, 0.07, length, 0, 0.86, 0, wood);
  for (const x of [-0.26, 0.26]) for (const z of [-length / 2 + 0.06, length / 2 - 0.06]) box(g, 0.08, 0.84, 0.08, x, 0.42, z, wood);
  box(g, 0.54, 0.04, length - 0.12, 0, 0.22, 0, wood);
  for (let i = 0; i < 3; i += 1) box(g, 0.34, 0.24, 0.36, 0, 0.37, -length / 2 + 0.36 + i * 0.48, mats.solid([0x55613c, 0x6e4b30, 0x3a4048][i]!, 0.8));
  // Escopeta sobre un paño.
  box(g, 0.34, 0.008, 1, 0.04, 0.9, 0.12, mats.cloth(0x7a8a6a));
  box(g, 0.035, 0.035, 0.62, 0.02, 0.925, 0.32, steel);
  box(g, 0.05, 0.05, 0.2, 0.02, 0.93, -0.08, steel);
  box(g, 0.05, 0.075, 0.28, 0.1, 0.94, -0.24, mats.timber(0x7a4a2a)).rotation.y = 0.3;
  // Tornillo de banco.
  box(g, 0.16, 0.12, 0.1, 0.16, 0.95, -length / 2 + 0.2, mats.solid(0x2f5a7a, 0.45));
  box(g, 0.16, 0.12, 0.04, 0.16, 0.97, -length / 2 + 0.31, mats.solid(0x2f5a7a, 0.45));
  box(g, 0.02, 0.02, 0.16, 0.16, 0.94, -length / 2 + 0.38, chrome(mats));
  // Flexo.
  lathe(g, iron(mats), [[0, 0], [0.07, 0], [0.07, 0.02], [0, 0.03]], -0.2, 0.895, length / 2 - 0.2);
  box(g, 0.018, 0.34, 0.018, -0.16, 1.07, length / 2 - 0.2, iron(mats)).rotation.z = -0.25;
  lathe(g, mats.solid(0xa5342a, 0.4), [[0.09, 0], [0.04, 0.1], [0, 0.11]], -0.06, 1.17, length / 2 - 0.2);
  // Panel de herramientas.
  box(g, 0.02, 0.5, length - 0.1, -0.29, 1.25, 0, mats.timber(0x9a7443));
  for (let i = 0; i < 9; i += 1) {
    const z = -length / 2 + 0.2 + i * ((length - 0.4) / 8);
    box(g, 0.02, 0.2 + (i % 3) * 0.05, 0.03, -0.27, 1.25, z, i % 2 ? steel : chrome(mats));
    box(g, 0.03, 0.1, 0.04, -0.268, 1.42, z, mats.solid([0xa5342a, 0xd8a53a, 0x2f5a7a][i % 3]!, 0.6));
  }
}

/** Cuerna de ciervo en su tablilla; mira a +X. */
function buildAntlers(g: THREE.Group, mats: Materials): void {
  g.position.x -= Math.cos(g.rotation.y) * 0.05;
  const horn = mats.solid(0xcdb48a, 0.6);
  box(g, 0.035, 0.3, 0.22, 0, 1.78, 0, mats.timber(0x4a3020));
  ball(g, mats.solid(0xe6dcc4, 0.7), 0.055, 0.04, 1.8, 0);
  for (const s of [-1, 1]) {
    for (const [y, z, long, lean] of [[1.93, 0.1, 0.24, 0.7], [2.1, 0.2, 0.24, 0.15], [2.0, 0.23, 0.16, 1.2], [1.92, 0.05, 0.13, 0.1]] as const) {
      box(g, 0.026, long, 0.026, 0.07, y, s * z, horn).rotation.x = s * lean;
    }
  }
}

/** Escaparate de campo: cesta, bota de vino, termo, reclamos y sombrero. */
function buildCountryWindow(g: THREE.Group, mats: Materials, w: number): void {
  platform(g, mats, w, 0x4a3020);
  box(g, w - 0.06, 0.012, 0.48, 0, 0.465, 0, mats.cloth(0x55613c));
  // Patos de reclamo.
  for (const [i, x] of [-w / 2 + 0.28, -w / 2 + 0.68].entries()) {
    cushion(g, mats.solid(i ? 0x6b5a3a : 0x7d7a6c, 0.7), 0.3, 0.14, 0.15, x, 0.55, 0.03);
    ball(g, mats.solid(i ? 0x6b4a30 : 0x2f5a3a, 0.4), 0.052, x + 0.12, 0.69, 0.03);
    box(g, 0.08, 0.02, 0.035, x + 0.19, 0.685, 0.03, mats.solid(0xd8a53a, 0.6));
    box(g, 0.03, 0.1, 0.04, x + 0.11, 0.62, 0.03, mats.solid(0xe6dcc4, 0.7));
  }
  // Mochila con manta.
  cushion(g, mats.cloth(0x6b5a3a), 0.34, 0.42, 0.2, w / 2 - 0.72, 0.68, 0);
  cushion(g, mats.cloth(0x55613c), 0.24, 0.17, 0.1, w / 2 - 0.72, 0.6, 0.13);
  const roll = lathe(g, mats.cloth(0xa5342a), [[0, 0], [0.065, 0], [0.065, 0.38], [0, 0.38]], w / 2 - 0.53, 0.94, 0);
  roll.rotation.z = Math.PI / 2;
  lathe(g, mats.solid(0x33502f, 0.35), [[0, 0], [0.045, 0], [0.045, 0.22], [0.035, 0.24], [0.035, 0.3], [0, 0.3]], w / 2 - 0.4, 0.47, 0.08);
  lathe(g, mats.cloth(0x6b5030), [[0, 0.13], [0.08, 0.12], [0.095, 0.02], [0.17, 0.01], [0.17, 0], [0, 0]], w / 2 - 0.2, 0.47, -0.04);
}

// -------------------------------------------------------------------- almacén

/** Cajas de cartón apiladas en un palé. */
function buildBoxes(g: THREE.Group, mats: Materials, seed: number): void {
  const slat = mats.timber(0xb89260);
  for (let i = 0; i < 5; i += 1) box(g, 0.78, 0.025, 0.14, 0, 0.11, -0.42 + i * 0.21, slat);
  for (const x of [-0.32, 0, 0.32]) box(g, 0.08, 0.09, 0.96, x, 0.05, 0, slat);
  const card = [0xb98f5e, 0xa87d4c, 0xc49d6c] as const;
  for (let i = 0; i < 7; i += 1) {
    const layer = Math.floor(i / 4);
    const x = (i % 2 ? 0.19 : -0.19) + layer * 0.02;
    const z = (i % 4 < 2 ? -0.24 : 0.24) - layer * 0.03;
    const y = 0.13 + layer * 0.35;
    box(g, 0.36, 0.33, 0.44, x, y + 0.165, z, mats.solid(card[(i + seed) % 3]!, 0.92));
    box(g, 0.365, 0.006, 0.06, x, y + 0.332, z, mats.solid(0xd9c79a, 0.6));
  }
}

/** Estantería metálica de almacén con cajas; el frente mira a +X. */
function buildStockShelves(g: THREE.Group, mats: Materials, length: number): void {
  const metal = mats.solid(0x5f6a70, 0.45, 0.5);
  for (const x of [-0.18, 0.18]) for (let i = 0; i <= 2; i += 1) box(g, 0.04, 1.7, 0.04, x, 0.85, -length / 2 + 0.03 + i * ((length - 0.06) / 2), metal);
  for (let row = 0; row < 4; row += 1) {
    const y = 0.14 + row * 0.42;
    box(g, 0.4, 0.03, length, 0, y, 0, metal);
    let z = -length / 2 + 0.06;
    for (let i = 0; z < length / 2 - 0.3; i += 1) {
      const wide = 0.24 + ((i * 5 + row * 3) % 4) * 0.05;
      const h = 0.18 + ((i * 3 + row) % 3) * 0.05;
      if ((i + row) % 5 !== 4) box(g, 0.32, h, wide, 0, y + 0.015 + h / 2, z + wide / 2, mats.solid([0xb98f5e, 0xa87d4c, 0x8fa08a, 0xc49d6c, 0x7a5a48][(i * 2 + row) % 5]!, 0.9));
      z += wide + 0.04;
    }
  }
}
