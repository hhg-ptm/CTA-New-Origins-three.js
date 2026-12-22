import type { Vec2 } from '../core/geom';
import type { RoadNet } from '../core/roads';
import type { BuildingDef } from './building';
import type { StepsDef, TerrainGrid } from './terrain';

/**
 * Datos de una zona jugable, sin nada de Three.js. El prototipo y, más adelante,
 * el mapa real de Cáceres (OSM + IGN) usan este mismo formato.
 */
export interface ZoneDef {
  id: string;
  /** Límite por el que se puede mover el jugador. */
  bounds: { x0: number; z0: number; x1: number; z1: number };
  spawn: Vec2;
  car: Vec2 & { heading: number };
  /** Calles por las que circulan coches, y cuántos hay de día. */
  roads: RoadNet;
  traffic: number;
  /** Plazas de aparcamiento en línea, paralelas a la calle y mirando en su sentido. */
  parking: readonly (Vec2 & { heading: number })[];
  /** Vecinos que tienen coche propio. */
  owners: number;
  terrain: TerrainGrid;
  steps: readonly StepsDef[];
  /** Pavimentos: gana el último que contenga el punto. */
  surfaces: readonly SurfaceDef[];
  buildings: readonly BuildingDef[];
  blocks: readonly BlockDef[];
  arcades: readonly ArcadeDef[];
  walls: readonly WallDef[];
  lamps: readonly Vec2[];
  benches: readonly (Vec2 & { angle: number })[];
  trees: readonly TreeDef[];
  /** Puestos fijos: policía de ronda y dependientes. */
  npcs: readonly NpcSpawn[];
  /** Vecinos que hay a la vez alrededor del jugador, vivan donde vivan. */
  population: number;
  /** Sitios con algo que mirar: la gente se para ahí un rato. */
  views: readonly (Vec2 & { angle: number })[];
  /** Sitios donde se junta la gente. */
  gatherings: readonly GatheringDef[];
  /** Bocacalles por las que llegan los refuerzos de la policía. */
  policeEntries: readonly Vec2[];
  pickups: readonly PickupSpawn[];
  /** Talleres y concesionarios al aire libre. */
  garages: readonly GarageDef[];
  dealers: readonly DealerDef[];
}

export type Bay = Vec2 & { heading: number };

/** Taller: el coche se deja en `bay` y `clerk` es el mecánico. */
export interface GarageDef {
  bay: Bay;
  clerk: number;
}

/** Campa de venta: coches expuestos, mesa del vendedor y plazas donde entrega los comprados. */
export interface DealerDef {
  spots: readonly Bay[];
  desk: Vec2;
  clerk: number;
  deliveries: readonly Bay[];
  /** Tiras de banderines. */
  flags: readonly { a: Vec2; b: Vec2 }[];
}

export interface SurfaceDef {
  poly: readonly Vec2[];
  kind: SurfaceKind;
}

/** `soil` es lo que hay donde no llega ningún pavimento; `sand`, tierra pisada sin hierba. */
export type SurfaceKind = 'slabs' | 'paving' | 'setts' | 'soil' | 'sand';

/** Lo que reúne a varias personas en un sitio. */
export type GatheringKind = 'terraza' | 'partida' | 'musico' | 'clase' | 'petanca' | 'pachanga' | 'visita';

/** `angle` es el rumbo al que mira quien lleva la voz cantante. */
export interface GatheringDef extends Vec2 {
  kind: GatheringKind;
  angle: number;
}

export interface TreeDef {
  id: number;
  kind: 'orange' | 'cypress' | 'plane';
  x: number;
  z: number;
  /** Escala respecto a un ejemplar normal. */
  size: number;
}

/** Edificio macizo con cualquier huella: las casas en las que no se entra. */
export interface BlockDef {
  id: number;
  poly: readonly Vec2[];
  /** Cota inferior (enterrada) y superior de los muros. */
  y0: number;
  y1: number;
  tint: number;
  /** Fachada de negocio en uno de los lados (`edge` empieza en el vértice con ese índice). */
  front?: { edge: number; kind: 'garage' | 'dealer'; name: string };
}

/** Soportal: pilares y arcos con cubierta. El frente mira a +Z local. */
export interface ArcadeDef {
  id: number;
  x: number;
  z: number;
  y: number;
  angle: number;
  length: number;
  depth: number;
  height: number;
  bays: number;
  tint: number;
}

/** Muro de contención o pretil; la coronación puede ir inclinada de `a` a `b`. */
export interface WallDef {
  a: Vec2;
  b: Vec2;
  thick: number;
  y0: number;
  topA: number;
  topB: number;
}

export interface NpcSpawn {
  id: number;
  role: 'civilian' | 'police' | 'clerk';
  waypoints: Vec2[];
  speed: number;
  floor?: number;
  /** Oficio del dependiente: cambia su ropa. */
  trade?: Trade;
}

export type Trade = 'tailor' | 'barber' | 'mechanic' | 'sales';

/** Arma sin registrar que yace en el mundo y se coge con `F`. */
export interface PickupSpawn {
  id: string;
  weaponId: string;
  x: number;
  z: number;
  floor: number;
}
