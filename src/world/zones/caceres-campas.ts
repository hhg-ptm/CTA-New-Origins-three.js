import { rotate, type Vec2 } from '../../core/geom';
import type { Bay, DealerDef, GarageDef, HallDef, NpcSpawn } from '../zone';
import { deskOf } from '../hallRooms';
import { HALL_SITES } from './caceres-naves';

/** Concesionarios, talleres y salas públicas, cada uno dentro de su nave. El sitio lo busca `tools/build_ciudad.mjs`. */
type Placed = Vec2 & { angle: number; y: number };
type Trim = Omit<HallDef, 'name' | 'w' | 'd' | keyof Placed>;

/** Mismo orden que `HALL_SITES`. */
const FINISH: readonly Trim[] = [
  // Cánovas arriba: fachada crema, latón y rótulo de toda la vida.
  {
    id: 0, kind: 'showroom', h: 5.4, logo: { board: 0x23303f, ink: '#e9d7a8' },
    look: { clad: 'panel', wall: 0xe9e3d4, trim: 0x23303f, frame: 0xa88445, roof: 0x5a5f64, board: 0x1b2530, ink: '#e9d7a8', font: 'serif' },
  },
  // Barrio nuevo: cubo blanco y verde.
  {
    id: 1, kind: 'showroom', h: 6, door: 5.6, logo: { board: 0x2f8a5a, ink: '#ffffff' },
    look: { clad: 'panel', wall: 0xf0f2ec, trim: 0x2f8a5a, frame: 0x2a2f33, roof: 0x7d858a, board: 0xf0f2ec, ink: '#1f6a42', font: 'narrow' },
  },
  // Chapa gris y portón naranja.
  {
    id: 2, kind: 'garage', h: 5.2, gate: 5.4,
    look: { clad: 'metal', wall: 0x7d858a, trim: 0xc2602a, frame: 0x2c3034, roof: 0x5c6468, gate: 0xc2602a, board: 0x2c3034, ink: '#ff9a4a', font: 'narrow' },
  },
  // Nave encalada con zócalo verde.
  {
    id: 3, kind: 'garage', h: 5, door: 1.4, gate: 5,
    look: { clad: 'plaster', wall: 0xe6dcc6, trim: 0x3f6b4e, frame: 0x2c4a36, roof: 0x9a5a40, gate: 0x4f7d5e, board: 0x2c4a36, ink: '#f4e6cc', font: 'hand' },
  },
  // Ladrillo viejo y azul de taller.
  {
    id: 4, kind: 'garage', h: 4.9, door: 1.9, gate: 4.6,
    look: { clad: 'plaster', wall: 0xa87560, trim: 0x2c5a8a, frame: 0x1c3a5a, roof: 0x6d7175, gate: 0x9fb0bb, board: 0x1c3a5a, ink: '#ffd25a', font: 'heavy' },
  },
  // Blanco y rojo, de polígono, metido en un barrio.
  {
    id: 5, kind: 'garage', h: 4.6, door: 1.2, gate: 4.6,
    look: { clad: 'metal', wall: 0xdfe2e0, trim: 0xa82a26, frame: 0x2e3236, roof: 0x8b9296, gate: 0xa82a26, board: 0x2e3236, ink: '#ffffff', font: 'heavy' },
  },
  // Cal y teja, con portón verde botella: la nave del camino de la Montaña.
  {
    id: 8, kind: 'garage', h: 5.1, door: 1.5, gate: 4.8,
    look: { clad: 'plaster', wall: 0xefe8d8, trim: 0xb5762a, frame: 0x3a3026, roof: 0xa05c42, gate: 0x2f5a48, board: 0x3a3026, ink: '#f0c46a', font: 'hand' },
  },
  // La estación: revoco claro, cantería y rótulo azul.
  {
    id: 6, kind: 'station', h: 6.6,
    look: { clad: 'plaster', wall: 0xe4dac4, trim: 0x2f5f7a, frame: 0x3a4146, roof: 0x8d8578, board: 0x1c3f63, ink: '#ffffff', font: 'narrow' },
  },
  // Palacio de Congresos: travertino, cubierta de chapa morada y butacas granates.
  {
    id: 7, kind: 'congress', h: 7.4,
    look: { clad: 'panel', wall: 0xf2ebdf, trim: 0x7a2630, frame: 0x2a2f33, roof: 0x635c70, board: 0x2b2f34, ink: '#f1ece0', font: 'serif' },
  },
  // La estación de autobuses: chapa blanca y rótulo verde.
  {
    id: 9, kind: 'station', h: 5.6,
    look: { clad: 'panel', wall: 0xe8e6de, trim: 0x2f7a5a, frame: 0x3a4146, roof: 0x9aa0a2, board: 0x1f5a42, ink: '#ffffff', font: 'narrow' },
  },
  // El de Las Capellanías: chapa crema, portón azul de camión y rótulo amarillo.
  {
    id: 10, kind: 'garage', h: 5.8, door: 1.6, gate: 6,
    look: { clad: 'metal', wall: 0xd9d2bd, trim: 0x274a78, frame: 0x23303a, roof: 0x7a8084, gate: 0x274a78, board: 0x274a78, ink: '#ffe27a', font: 'heavy' },
  },
  // El del polígono Mejostilla: chapa gris clara, portón verde lima y rótulo negro.
  {
    id: 11, kind: 'garage', h: 5.6, door: 1.7, gate: 5,
    look: { clad: 'metal', wall: 0xc4cac8, trim: 0x6a8a2a, frame: 0x24282a, roof: 0x868c8e, gate: 0x6a8a2a, board: 0x24282a, ink: '#c8f06a', font: 'narrow' },
  },
];

/** Plazas de la calle en las que se entregan los coches comprados. */
const HANDOVER = 6;

export function premisesOf(places: readonly Placed[], parking: readonly Bay[]): { halls: HallDef[]; dealers: DealerDef[]; garages: GarageDef[]; clerks: NpcSpawn[] } {
  const halls = HALL_SITES.map(({ name, w, d }, i): HallDef => ({ ...places[i]!, ...FINISH[i]!, name, w, d }));
  const [silva, motor, amberes, rosillo, arco, rodeo, ribera, station, congress, coaches, trailer, ptolomeo] = halls as [HallDef, HallDef, HallDef, HallDef, HallDef, HallDef, HallDef, HallDef, HallDef, HallDef, HallDef, HallDef];
  /** Punto en los ejes de la nave: `v` negativa, hacia dentro. */
  const at = ({ x, z, angle }: HallDef, u: number, v: number): Vec2 => {
    const p = rotate(u, v, angle);
    return { x: x + p.x, z: z + p.z };
  };
  const bay = (hall: HallDef, u: number, v: number, turn = 0): Bay => ({ ...at(hall, u, v), heading: hall.angle + turn });
  const behind = (hall: HallDef): Vec2 => { const p = deskOf(hall); return at(hall, p.x, p.z); };
  const outside = (hall: HallDef): Bay[] => [...parking].sort((a, b) => Math.hypot(a.x - hall.x, a.z - hall.z) - Math.hypot(b.x - hall.x, b.z - hall.z)).slice(0, HANDOVER);
  return {
    halls,
    dealers: [
      {
        spots: [bay(silva, -10.6, -4.6, 0.45), bay(silva, -5.6, -4.6, 0.45), bay(silva, 5.6, -4.6, -0.45), bay(silva, 10.6, -4.6, -0.45)],
        stock: ['bastion', 'novanta', 'vendaval', 'pimienta'],
        order: ['superdeportivo', 'lujo', 'todoterreno-lujo', 'halcon', 'turbo', 'albor-coupe', 'albor-gran', 'albor-cabrio', 'umbra', 'deportivo', 'deportivo-gt', 'americano', 'berlina-gt', 'todoterreno-blindado', 'todocamino', 'berlina', 'compacto', 'familiar', 'todoterreno', 'camioneta', 'gran-turismo', 'nami', 'yama', 'centella'],
        desk: { ...at(silva, 0, -8.2), angle: silva.angle }, clerk: 170, deliveries: outside(silva), flags: [],
        style: { name: silva.name, greet: 'Aquí no vendemos coches: los presentamos.', pale: 0xeceae4, trim: 0xb98f3f },
      },
      {
        spots: [...[-6.4, -2.4, 1.6].map((u) => bay(motor, u, -4.4, 0.5)), ...[-5.8, -4.2, -2.6, -1, 0.6].map((u) => ({ ...bay(motor, u, -9.4, 0.5), small: true }))],
        stock: ['ingles', 'popular', 'burbuja', 'escuter-clasica', 'naked', 'deportiva', 'trail', 'cafe'],
        order: ['utilitario', 'hurdes', 'coria', 'plasencia', 'arroyo', 'tajo', 'sora', 'tora', 'encina', 'romera', 'urbano', 'clasico', 'utilitario-copa', 'furgoneta', 'scooter', 'custom'],
        desk: { ...at(motor, 5, -9.4), angle: motor.angle }, clerk: 174, deliveries: outside(motor), flags: [],
        style: { name: motor.name, greet: 'Pruébalo sin compromiso. Dos vueltas a la manzana y me cuentas.', pale: 0xe8ece6, trim: 0x2f8a5a },
      },
    ],
    garages: [
      {
        bay: bay(amberes, 0, -6.6), clerk: 175,
        style: { name: amberes.name, greet: 'Ese bollo te lo quito yo en una tarde.', frame: 0xc2602a, cart: 0x3a4046, drum: 0x4a6a8a, mirror: true },
      },
      {
        bay: bay(rosillo, 1.4, -4.8), clerk: 173,
        style: { name: rosillo.name, greet: 'Mi padre ya arreglaba el de tu padre. Dime.', frame: 0x3f6b4e, cart: 0x8a2626, drum: 0xd9c27a },
      },
      {
        bay: bay(arco, 1.9, -4.8), clerk: 172,
        style: { name: arco.name, greet: 'Déjalo ahí. ¿Le hacemos algo más que mirarlo?', frame: 0x2c5a8a, cart: 0xe0a021, drum: 0x8a3a2c },
      },
      {
        bay: bay(rodeo, 1.4, -5), clerk: 176,
        style: { name: rodeo.name, greet: 'Te lo dejo fino para la autovía. O para la policía.', frame: 0xa82a26, cart: 0x2e3236, drum: 0x3f6b4e },
      },
      {
        bay: bay(ribera, 1.6, -5), clerk: 179,
        style: { name: ribera.name, greet: 'Tractores, motos y algún burro. Lo tuyo es fácil.', frame: 0xb5762a, cart: 0x2f5a48, drum: 0x8a3a2c },
      },
      {
        bay: bay(trailer, 1.8, -5.6), clerk: 181,
        style: { name: trailer.name, greet: 'Aquí entran camiones de dieciocho metros. Lo tuyo lo miro con lupa.', frame: 0x274a78, cart: 0xd9a21b, drum: 0x5a6a72 },
      },
      {
        bay: bay(ptolomeo, 1.8, -5.4), clerk: 188,
        style: { name: ptolomeo.name, greet: 'La Tierra no será el centro del universo, pero este elevador sí.', frame: 0x6a8a2a, cart: 0x24282a, drum: 0xc2602a },
      },
    ],
    clerks: [
      { id: 170, role: 'clerk', speed: 0, floor: 0, trade: 'sales', uniform: 0x23303f, waypoints: [at(silva, 0, -9.1)] },
      { id: 174, role: 'clerk', speed: 0, floor: 0, trade: 'sales', uniform: 0x2f8a5a, waypoints: [at(motor, 5, -10.3)] },
      { id: 175, role: 'clerk', speed: 0, floor: 0, trade: 'mechanic', uniform: 0xc2602a, waypoints: [at(amberes, 2.7, -8)] },
      { id: 173, role: 'clerk', speed: 0, floor: 0, trade: 'mechanic', uniform: 0x3f6b4e, waypoints: [at(rosillo, -1.3, -6)] },
      { id: 172, role: 'clerk', speed: 0, floor: 0, trade: 'mechanic', uniform: 0x2c5a8a, waypoints: [at(arco, -0.8, -6)] },
      { id: 176, role: 'clerk', speed: 0, floor: 0, trade: 'mechanic', uniform: 0xa82a26, waypoints: [at(rodeo, -1.1, -6.3)] },
      { id: 179, role: 'clerk', speed: 0, floor: 0, trade: 'mechanic', uniform: 0xb5762a, waypoints: [at(ribera, -1.2, -6.4)] },
      { id: 181, role: 'clerk', speed: 0, floor: 0, trade: 'mechanic', uniform: 0x274a78, waypoints: [at(trailer, -1.6, -7)] },
      { id: 188, role: 'clerk', speed: 0, floor: 0, trade: 'mechanic', uniform: 0x6a8a2a, waypoints: [at(ptolomeo, -1.1, -6.6)] },
      { id: 177, role: 'clerk', speed: 0, floor: 0, trade: 'sales', uniform: 0x1c3f63, waypoints: [behind(station)] },
      { id: 178, role: 'clerk', speed: 0, floor: 0, trade: 'sales', uniform: 0x7a2630, waypoints: [behind(congress)] },
      { id: 180, role: 'clerk', speed: 0, floor: 0, trade: 'sales', uniform: 0x1f5a42, waypoints: [behind(coaches)] },
    ],
  };
}
