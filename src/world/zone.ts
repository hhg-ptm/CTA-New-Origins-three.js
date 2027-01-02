import type { PremisesKind } from '../empire/catalog';
import type { LockupKind } from '../estate/catalog';
import type { FenceDef } from './fences';
import type { Ward } from './zones/caceres-hospitales';
import type { StatueKind } from './statues';
import type { FixtureDef } from './fixtures';
import type { CornerDef } from '../game/corners';
import type { Rect } from './reach';
import type { BullringDef } from './bullring';
import type { Vec2 } from '../core/geom';
import type { RoadNet } from '../core/roads';
import type { BuildingDef } from './building';
import type { MallDef } from './mallPlan';
import type { GateDef } from './gates';
import type { YardDef } from './estates/yard';
import type { Plot, StepsDef, TerrainGrid } from './terrain';

/**
 * Datos de una zona jugable, sin nada de Three.js. El prototipo y, más adelante,
 * el mapa real de Cáceres (OSM + IGN) usan este mismo formato.
 */
export interface ZoneDef {
  id: string;
  /** Límite por el que se puede mover el jugador. */
  bounds: Rect;
  /** Si la zona no es un rectángulo, los que la forman, montados unos sobre otros. */
  reach?: readonly Rect[];
  /** Las partes habitadas: de ahí es la gente. Lo demás es campo. */
  settled?: readonly Rect[];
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
  /** Terrazas de fábrica: suelo llano a su propia cota, con el lienzo hasta el terreno. */
  terraces?: readonly Plot[];
  /** Pavimentos: gana el último que contenga el punto. */
  surfaces: readonly SurfaceDef[];
  buildings: readonly BuildingDef[];
  /** Casas de lujo, cada una en su finca. */
  villas?: readonly BuildingDef[];
  blocks: readonly BlockDef[];
  arcades: readonly ArcadeDef[];
  walls: readonly WallDef[];
  /** Contenedores, buzones, fuentes y badenes. */
  fixtures?: readonly FixtureDef[];
  /** Tapias, verjas y cancelas de los patios. */
  fences?: readonly FenceDef[];
  /** Cancelas y muebles de jardín de las casas de lujo. */
  gates?: readonly GateDef[];
  /** Fincas cerradas, con el punto de la acera por el que se llega: dentro no pasea ni se para nadie. */
  estates?: readonly { poly: readonly Vec2[]; door: Vec2 }[];
  yards?: readonly YardDef[];
  lamps: readonly LampDef[];
  /** `iron`: banco de fundición oscura, como los del paseo de Cánovas. */
  benches: readonly (Vec2 & { angle: number; iron?: boolean })[];
  trees: readonly TreeDef[];
  shrubs?: readonly ShrubDef[];
  hedges?: readonly HedgeDef[];
  /** Puestos fijos: policía de ronda y dependientes. */
  npcs: readonly NpcSpawn[];
  /** Vecinos que hay a la vez alrededor del jugador, vivan donde vivan. */
  population: number;
  /** Sitios con algo que mirar: la gente se para ahí un rato. */
  views: readonly (Vec2 & { angle: number })[];
  /** Sitios donde se junta la gente. */
  gatherings: readonly GatheringDef[];
  works?: readonly WorksDef[];
  /** Gente propia de cada sitio. */
  corners?: readonly CornerDef[];
  /** Semáforos para los coches; los de los pasos van en `zebras`. */
  signals?: readonly Vec2[];
  buses?: BusNetwork;
  /** Bocacalles por las que llegan los refuerzos de la policía. */
  policeEntries: readonly Vec2[];
  pickups: readonly PickupSpawn[];
  /** Naves de los talleres y concesionarios. */
  halls?: readonly HallDef[];
  /** Centro comercial en el que se entra, con su aparcamiento debajo. */
  mall?: MallDef;
  garages: readonly GarageDef[];
  dealers: readonly DealerDef[];
  /** Hospitales con urgencias. */
  wards?: readonly Ward[];
  /** En ciudad: césped cuidado, casas hasta el horizonte y no campo. */
  urban?: boolean;
  zebras?: readonly ZebraDef[];
  /** Isletas entre carriles, con bordillo: `paved`, de losa; si no, ajardinadas. `bars`, pintado a franjas rojas y blancas. */
  islets?: readonly { poly: readonly Vec2[]; paved?: boolean; bars?: boolean }[];
  /** Triángulos cebreados en el asfalto. */
  hatches?: readonly (readonly Vec2[])[];
  /** Rayas de las plazas de un aparcamiento y de los bordes de las carreteras: x, z de una punta y de la otra. */
  stripes?: readonly (readonly [number, number, number, number])[];
  courts?: readonly CourtDef[];
  pools?: readonly PoolDef[];
  streams?: readonly StreamDef[];
  decks?: readonly DeckDef[];
  railway?: RailwayDef;
  canopies?: readonly CanopyDef[];
  /** Trazos de separación de carriles: x, z y rumbo. */
  marks?: readonly (readonly [number, number, number])[];
  /** Placas con el nombre de las calles, y tótems del campus. */
  plates?: readonly PlateDef[];
  totems?: readonly TotemDef[];
  monuments?: readonly MonumentDef[];
  /** Autobuses aparcados en las cocheras. */
  coaches?: readonly Bay[];
  bullring?: BullringDef;
  /** Lo que solo sirve para el mapa del jugador. */
  chart?: ChartDef;
}

/** Nombres de calles y plazas, sitios señalados y caminos a pie. Las líneas van en listas planas x, z. */
export interface ChartDef {
  streets: readonly { name: string; main: boolean; lines: readonly (readonly number[])[] }[];
  squares: readonly (Vec2 & { name: string; r: number })[];
  sights: readonly (Vec2 & { name: string; kind: string })[];
  foot: { nodes: readonly number[]; links: readonly number[] };
  around?: AroundDef;
}

/** Lo que rodea a la zona y solo se ve en el plano: líneas y recintos en listas planas x, z. */
export interface AroundDef {
  bounds: { x0: number; z0: number; x1: number; z1: number };
  main: readonly (readonly number[])[];
  lane: readonly (readonly number[])[];
  trail: readonly (readonly number[])[];
  rail: readonly (readonly number[])[];
  river: readonly (readonly number[])[];
  water: readonly (readonly number[])[];
  town: readonly (readonly number[])[];
  block: readonly (readonly number[])[];
  places: readonly (Vec2 & { name: string; r: number })[];
}

export type Bay = Vec2 & { heading: number };

/** Taller: el coche se deja en `bay` y `clerk` es el mecánico. */
export interface GarageDef {
  bay: Bay;
  clerk: number;
  style?: { name: string; greet: string; frame: number; cart: number; drum: number; mirror?: boolean };
}

/** Nave con interior. `x`, `z` es el centro de la fachada, `y`, su suelo y `angle`, hacia dónde mira. */
export interface HallDef extends Vec2 {
  id: number;
  kind: 'garage' | 'showroom' | 'station' | 'congress' | 'premises' | 'lockup';
  /** Local que se puede comprar: cuál es y a qué se dedica. */
  site?: { id: string; kind: PremisesKind };
  /** Garaje que se puede comprar. */
  lockup?: { id: string; kind: LockupKind };
  /** El garaje de una casa de lujo: va con ella. */
  annex?: { id: string; kind: 'anejo' };
  name: string;
  angle: number;
  y: number;
  w: number;
  d: number;
  h: number;
  /** Centro de la puerta respecto al de la fachada; y, en un taller, ancho del portón. */
  door?: number;
  gate?: number;
  /** Colores del rótulo grande de dentro. */
  logo?: { board: number; ink: string };
  look: {
    clad: 'plaster' | 'metal' | 'panel';
    wall: number;
    trim: number;
    frame: number;
    roof: number;
    gate?: number;
    board: number;
    ink: string;
    font: 'heavy' | 'narrow' | 'serif' | 'hand';
  };
}

/** Concesionario: coches expuestos, mesa del vendedor y plazas donde entrega los comprados. */
export interface DealerDef {
  /** Plazas de exposición; las `small`, de moto. */
  spots: readonly (Bay & { small?: boolean })[];
  desk: Vec2 & { angle?: number };
  clerk: number;
  deliveries: readonly Bay[];
  /** Tiras de banderines. */
  flags: readonly { a: Vec2; b: Vec2 }[];
  /** Qué vende: un coche en cada plaza. Si falta, de todo. */
  stock?: readonly string[];
  /** Lo que vende sin tenerlo expuesto. */
  order?: readonly string[];
  style?: { name: string; greet: string; pale: number; trim: number };
}

/** Pista de deporte: `w` es el largo, a lo largo de su +X; `angle`, el giro. */
export interface CourtDef extends Vec2 {
  kind: 'futbol' | 'patio' | 'tenis' | 'baloncesto' | 'patines' | 'atletismo';
  /** Color del suelo, si en la foto aérea se distingue. */
  tint?: 'gris' | 'rojo' | 'azul' | 'verde';
  w: number;
  d: number;
  angle: number;
  grass?: boolean;
  /** Pista de atletismo de asfalto, con seis calles y el campo de tierra. */
  dark?: boolean;
  /** Cota de su suelo, si no es la del terreno: pistas metidas entre calles a otra altura. */
  y?: number;
}

/** Tramo de tablero: su recinto y las cotas de los dos extremos del eje. */
export interface DeckSlab {
  poly: readonly Vec2[];
  a: Vec2 & { y: number };
  b: Vec2 & { y: number };
}

/** Puente de coches, pasarela o puente del tren: se pasa por encima y por debajo. */
export interface DeckDef {
  name: string;
  kind: 'road' | 'foot' | 'rail';
  slabs: readonly DeckSlab[];
  rails: readonly (readonly [Vec2, Vec2])[];
  /** Donde por debajo no cabe una persona: x, z, ancho y fondo. */
  low: readonly (readonly [number, number, number, number])[];
  /** Calzadas: a cuántos metros del eje va su centro, a la derecha, y su ancho. */
  lanes?: readonly (readonly [number, number])[];
  piers?: readonly Vec2[];
  /** Solo dice por dónde se pisa: lo dibuja otro. */
  hollow?: boolean;
}

/** Vías con sus andenes. Las líneas van en listas planas x, z. */
export interface RailwayDef {
  tracks: readonly { wired: boolean; line: readonly number[] }[];
  platforms: readonly (readonly Vec2[])[];
  /** Tren parado, de punta a punta. */
  train?: { from: readonly [number, number]; to: readonly [number, number] };
  /** Vía por la que llega y se va el regional: de fuera del mapa a la punta del andén. */
  service?: readonly number[];
}

/** Marquesina sobre postes: la de un andén, la de una gasolinera o la que da sombra a un aparcamiento. */
export interface CanopyDef {
  kind: 'andén' | 'gasolinera' | 'aparcamiento' | 'surtidores' | 'galeria';
  high: number;
  poly: readonly Vec2[];
  /** Gasolinera de cenefa negra, con su nombre, y dónde está el poste de precios. */
  name?: string;
  totem?: Vec2;
}

/** Arroyo: ancho del agua y, de tres en tres, x, z y cota. El cauce ya viene hundido en el terreno. */
export interface StreamDef {
  wide: number;
  line: readonly number[];
}

/** Lámina de agua: piscina, fuente con surtidores o estanque. */
export interface PoolDef {
  kind: 'piscina' | 'fuente' | 'estanque';
  /** Con vaso de verdad, para nadar. Ha de ser rectangular y estar en un recuadro de terreno fino. */
  deep?: boolean;
  /** La casa de la que es: solo se baña su dueño. */
  house?: number;
  poly: readonly Vec2[];
}

export interface SurfaceDef {
  poly: readonly Vec2[];
  kind: SurfaceKind;
}

/**
 * `soil` es lo que hay donde no llega ningún pavimento; `sand`, tierra pisada sin
 * hierba, `mosaic`, la solería ondulada roja y blanca
 * del paseo de Cánovas, y `cobble`, el empedrado de las calles por las que solo se anda.
 */
/** `soil` es césped de jardín en ciudad; `field`, campo: hierba seca y tierra. */
export type SurfaceKind = 'slabs' | 'paving' | 'setts' | 'soil' | 'field' | 'sand' | 'asphalt' | 'mosaic' | 'cobble' | 'pavers';

/** Por donde van los coches. */
export const isRoad = (kind: SurfaceKind): boolean => kind === 'setts' || kind === 'asphalt' || kind === 'pavers';

/** Lo que reúne a varias personas en un sitio. */
export type GatheringKind = 'terraza' | 'partida' | 'musico' | 'clase' | 'petanca' | 'pachanga' | 'visita'
  /** Los que se forman solos: gente hablando en círculo y mirones alrededor de algo. */
  | 'corrillo' | 'mirones';

/** `angle` es el rumbo al que mira quien lleva la voz cantante. */
export interface GatheringDef extends Vec2 {
  kind: GatheringKind;
  angle: number;
}

/** Obra en la acera: vallas, conos y un hueco abierto. */
export interface WorksDef extends Vec2 {
  angle: number;
}

/** `mural` va pegado a la fachada; el resto, de pie. `angle`: hacia dónde mira el brazo. */
export interface LampDef extends Vec2 {
  kind?: 'farol' | 'doble' | 'mural' | 'globo' | 'moderna' | 'avenida';
  angle?: number;
}

export type TreeKind = 'orange' | 'cypress' | 'plane' | 'palm' | 'olive' | 'sophora' | 'privet' | 'plum' | 'cedar' | 'pine' | 'holm' | 'fanpalm';

/** Arbustos y flores: bola recortada, mata, adelfa, lavanda, rosal, flores de temporada y retama. */
export type ShrubKind = 'ball' | 'bush' | 'oleander' | 'lavender' | 'roses' | 'flowers' | 'broom' | 'rock';

export interface ShrubDef extends Vec2 {
  kind: ShrubKind;
  size: number;
}

/** Seto recortado: `h` metros de alto a lo largo de la línea. */
export interface HedgeDef {
  h: number;
  line: readonly Vec2[];
}

export interface TreeDef {
  id: number;
  kind: TreeKind;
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
  /** Bloque de pisos: fachadas urbanas y azotea en vez de casa con tejado. */
  flats?: FlatsDef;
  /** Fachada de negocio en uno de los lados (`edge` empieza en el vértice con ese índice). */
  front?: { edge: number; kind: 'garage' | 'dealer'; name: string };
}

/** Local a pie de calle: ocupa de `a` a `b` metros del lado `edge`, medidos como en `edgeFrame`. */
export interface LocalDef {
  edge: number;
  a: number;
  b: number;
  kind: string;
  name: string;
}

/** Edificio universitario con fachada propia. */
/** Poste con placas de calle: sitio y, a pares, el nombre de cada calle y su rumbo. */
export type PlateDef = readonly [x: number, z: number, one: string, turnOne: number, two: string, turnTwo: number];

/** Tótem con el número y el nombre de un edificio del campus. */
export interface TotemDef extends Vec2 {
  angle: number;
  number: string;
  name: string;
}

export interface FacultyDef {
  look: 'letras' | 'biblioteca' | 'profesorado' | 'derecho' | 'politecnica' | 'teleco' | 'investigacion' | 'anexo' | 'enfermeria' | 'veterinaria' | 'hospital' | 'deporte' | 'tecnologico' | 'institutos'
    | 'congresos' | 'auditorio' | 'multiples' | 'hacienda' | 'colegio' | 'norba' | 'ladrillo' | 'teatro' | 'bomberos' | 'salud' | 'policia' | 'pizarra' | 'torre' | 'jefatura' | 'cuartel' | 'justicia' | 'oficial' | 'residencia' | 'pabellon' | 'peru' | 'torreon' | 'encalado' | 'santuario' | 'mamposteria'
    | 'hladrillo' | 'hcrema' | 'hgris' | 'hmontana' | 'hclinica' | 'hblanca';
  /** Rótulo de letras sobre el muro, junto a `sign`; `wide`, su largo. */
  name?: string;
  /** Segunda línea del rótulo, más pequeña. */
  under?: string;
  sign?: Vec2;
  wide?: number;
  /** Piezas propias de un edificio que no se parece a otro. */
  landmark?: 'congresos' | 'peru' | 'cnp' | 'cnptorre' | 'jefatura' | 'cuello' | 'octogono' | 'cuartel' | 'sanjuan'
    | 'htorre' | 'hescalera' | 'hala' | 'hgris' | 'hportico' | 'hurgencias' | 'hmontana' | 'hclinica' | 'hblanca';
  /** Cuál de los cuerpos iguales es: el ala o la torre de la comisaría. */
  rank?: number;
  /** Entrada principal: va en el lado más cercano. */
  gate?: Vec2;
  /** Tejado a cuatro aguas, o en punta si la planta no es un rectángulo. */
  hip?: 'clay' | 'metal';
  /** Cúpula del observatorio o lucernario de la azotea. */
  tops?: readonly (Vec2 & { kind: 'dome' | 'skylight'; r?: number })[];
}

export interface FlatsDef {
  /** Trozo de la azotea que ocupa un ático: ahí no hay antenas ni tendederos. */
  loft?: readonly Vec2[];
  faculty?: FacultyDef;
  floors: number;
  /** Bloque pintado a franjas: el color de cada forjado y, si lo lleva, el de los bajos. */
  coat?: { band: number; low?: number };
  /** Cota de la acera ante el portal. */
  base: number;
  /** Primera planta a la vista en cada lado; −1 si es medianera. */
  seen: readonly number[];
  /** Edificio público: bandas de oficinas en vez de terrazas. */
  civic?: boolean;
  /** Bajos sin negocio: los de una vivienda unifamiliar o los de una nave. */
  plain?: 'home' | 'shed';
  /** Casco viejo: su propia fachada y tejado de teja, o almenas. */
  style?: OldStyle;
  /** Caserón enfoscado, no de piedra vista. */
  limed?: boolean;
  crown?: Crown;
  /** Cota de la calle ante cada lado, para que las puertas lleguen al suelo aunque haya cuesta. */
  feet?: readonly number[];
  /** Tejados arrimados y más bajos: huella y arranque. Por encima asoman las ventanas de los lados con `seen` mayor que cero. */
  beside?: readonly { poly: readonly Vec2[]; y1: number }[];
  /** Tejado de teja, visto en la ortofoto: 1, vieja; 2, corriente; 3, nueva. Sin él, azotea. */
  clay?: 1 | 2 | 3;
  /** Cortado a media altura para enseñar una vivienda: sin peto ni nada en la azotea. */
  cut?: boolean;
  /** Color de la azotea en la ortofoto, según `FLAT_ROOFS`. */
  top?: number;
  /** En calle comercial: bajos con escaparate. */
  trade?: boolean;
  /** Tramos con comercio según el Catastro: lado, principio y fin de cada uno, medidos como en `edgeFrame`. Sin la lista, comercio en todos los bajos. */
  fronts?: readonly number[];
  /** Negocios con rótulo propio, en su sitio real. */
  locals?: readonly LocalDef[];
  /** Hueco en los bajos para un comercio en el que se entra; `poly` es la planta baja ya recortada. */
  notch?: { edge: number; from: number; to: number; poly: readonly Vec2[]; /** Fondo de un soportal abierto a la calle, en vez de un comercio. */ arcade?: number; /** Entrada de vecinos por la que se pasa. */ portal?: boolean };
}

/** Remate: pináculos, chapitel, cúpula, espadaña, crestería, hiedra, torre redonda o tapial. */
export type Crown = 'finials' | 'spire' | 'dome' | 'gable' | 'crest' | 'ivy' | 'round' | 'adobe' | 'porch' | 'jesuit' | 'martyrs';

/** Casa de vecinos, palacio, casa solar de mampostería, casa encalada, campanario, iglesia, ermita, torre, lienzo de muralla y ayuntamiento. */
export type OldStyle = 'old' | 'palace' | 'manor' | 'white' | 'belfry' | 'church' | 'chapel' | 'tower' | 'rampart' | 'townhall' | 'theatre';

/** Paso de cebra sobre un punto del eje; `angle` es el sentido de la marcha. */
export interface ZebraDef extends Vec2 {
  angle: number;
  left: number;
  right: number;
  /** Con semáforo para quien cruza. */
  lit?: boolean;
}

/** Parada de autobús: el poste está en la acera, a la derecha de la marcha. */
export interface BusStopDef extends Vec2 {
  name: string;
  /** Sentido de la marcha del autobús. */
  angle: number;
  /** Tramo de la red, metros desde su principio y del carril al bordillo. */
  link: number;
  along: number;
  kerb: number;
  shelter: boolean;
  /** Líneas que paran. */
  lines: readonly string[];
}

export interface BusLineDef {
  ref: string;
  name: string;
  color: number;
  /** Recorridos dentro del mapa: tramos seguidos de la red y paradas, por orden. */
  paths: readonly { links: readonly number[]; stops: readonly number[] }[];
}

export interface BusNetwork {
  stops: readonly BusStopDef[];
  lines: readonly BusLineDef[];
  /** Último tramo de la entrada a las cocheras: adonde van los que acaban el servicio. */
  depot?: number;
}

export type MonumentKind = StatueKind | 'luminosa' | 'cisnes' | 'tritones' | 'templete' | 'floristeria' | 'compania' | 'quiosco' | 'arco' | 'letras' | 'pilar' | 'cristo' | 'sagrado' | 'humilladero' | 'portada' | 'cochera' | 'danza' | 'poniente' | 'azules' | 'verdes' | 'memorial' | 'barba' | 'martires';

/** Pieza única modelada a mano. */
export interface MonumentDef extends Vec2 {
  kind: MonumentKind;
  /** Radio que ocupa. */
  r: number;
  angle?: number;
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
  /** Piedra desnuda, sin enredadera. */
  bare?: boolean;
  /** Metros de arriba que van encalados, como pretil. */
  lime?: number;
  /** Pasamanos de hierro sobre el remate. */
  rail?: boolean;
}

export interface NpcSpawn {
  id: number;
  role: 'civilian' | 'police' | 'clerk';
  waypoints: Vec2[];
  speed: number;
  floor?: number;
  /** Oficio del dependiente: cambia su ropa. */
  trade?: Trade;
  /** Color de la casa: con él, el dependiente es una persona propia con ese delantal o chaqueta. */
  uniform?: number;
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
