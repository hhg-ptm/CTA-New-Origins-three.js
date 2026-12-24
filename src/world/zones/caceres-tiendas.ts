import type { ShopFit } from '../shopPlan';

/**
 * Comercios en los que se entra. Cada uno tiene sus metros, su planta y sus
 * acabados, según el barrio: paseo de Cánovas (mármol, latón y toldos), centro
 * de extramuros (madera pintada y azulejo), intramuros (piedra, forja y sin toldos)
 * y los barrios del norte (ladrillo, aluminio y colores vivos). Al oeste, La Madrila
 * va de neón y noche, y Virgen de Guadalupe, de barrio de los setenta puesto al día. Al
 * sur, Antonio Hurtado y Alemania son avenidas de bloques: aluminio, rótulos corridos y barra de batalla.
 * Al este, la Ribera es de huerta y tenerías: cal, piedra y madera; la Huerta del Conde, de urbanización nueva.
 * Al sur del todo, Nuevo Cáceres lleva locales anchos y claros, y Llopis Ivorra y Las Trescientas, tienda de barrio.
 *
 * `tools/build_ciudad.mjs` lee de aquí el tamaño y la zona para buscarle sitio;
 * por eso este archivo no importa nada más que tipos. Nombres inventados.
 *
 * Muebles: `nombre:largo`. En `walls` van seguidos por la pared (un número es un
 * hueco) y lo que sobra se reparte entre ellos; en `floor`, con su sitio y hacia
 * dónde miran. Metros desde la esquina del fondo a la izquierda, vista desde la calle.
 */
export interface ShopEntry extends ShopFit {
  name: string;
  kind: 'gunshop' | 'store' | 'bar' | 'clothes' | 'barber';
  w: number;
  d: number;
  /** Se busca el mejor hueco cerca de aquí. */
  near: { x: number; z: number };
  /** Metros hasta los que se puede alejar. */
  within?: number;
}

const WALNUT = 0x4a3020;
const OAK = 0x9a7443;
const PINE = 0xc49a62;

export const TIENDAS: readonly ShopEntry[] = [
  // ------------------------------------------------------------- armerías
  {
    name: 'ARMERÍA CÁNOVAS', kind: 'gunshop', w: 8, d: 7.5, near: { x: -70, z: -20 },
    greet: 'Todo lo que se vende aquí sale con licencia a tu nombre.',
    door: 3.4, counter: { wall: 'n', at: 4, off: 1.75, w: 3.4 },
    walls: { n: ['banco:1.6', 'armero:3.6', 'munición:1.6'], w: ['caja', 'cuerna', 'caza:1.4', 'cartel'], e: ['caza:1.4', 'cuadros', 'munición:1.4'] },
    floor: [['alfombra:2.2', 4, 4.4, 's'], ['vitrina', 2, 4.3, 'e'], ['vitrina', 6, 4.3, 'w']],
    show: 'country', wood: WALNUT, tone: 0x1f3d33, clad: 'panels',
    look: { wall: 0x5d6b58, dado: 0x3b2618, trim: 0xb98f3f, gloss: 0.5, floor: { kind: 'boards', size: 0.18, tones: [0x5a3a24, 0x4c3020, 0x644329] } },
    front: { joinery: 0x24382e, glass: 'plate', sill: 0.5, clad: { kind: 'stone', color: 0x3c4a42 }, awning: { kind: 'plain', over: 'all', colors: [0x1f3d33] }, sign: { form: 'frame', board: 0x18261f, trim: 0xb98f3f, ink: '#e9c56d', font: 'serif' }, extras: ['lanterns'] },
  },
  {
    name: 'LA MONTERA', kind: 'gunshop', w: 4.8, d: 8.5, near: { x: 440, z: -540 },
    greet: 'Aquí se vende desde el tatarabuelo. Papeles en regla, eso sí.',
    door: 0.75, counter: { wall: 'e', at: 3.4, off: 1.6, w: 3 },
    walls: { n: ['banco:1.6', 'caja'], w: ['munición:1.8', 'cuerna', 'caza:1.2', 'cuerna'], e: [0.5, 'armero:3', 0.4, 'cuadros', 'cañas:1.2'] },
    floor: [['cajón', 3.4, 6.2, 'n']],
    show: 'country', wood: 0x6b3f22, tone: 0x5a2024, clad: 'slats',
    look: { wall: 0xc9b48a, dado: 0x5a3720, trim: 0x2f1e14, gloss: 0.6, floor: { kind: 'tiles', size: 0.3, tones: [0x9a5236, 0x8a4830] } },
    front: { joinery: 0x4a2a1a, glass: 'small', sill: 0.7, clad: { kind: 'timber', color: 0x5a3420 }, sign: { form: 'iron', board: 0x3a2416, trim: 0x25272a, ink: '#f0ddb0', font: 'hand' }, extras: ['lanterns'] },
  },
  {
    name: 'CAZA Y PESCA EL NORTE', kind: 'gunshop', w: 10.5, d: 6, near: { x: 170, z: -1040 },
    greet: 'Cañas a la izquierda, cartuchos a la derecha. Sin licencia no hay nada.',
    door: 6.6, counter: { wall: 'w', at: 3, off: 1.65, w: 2.8 },
    walls: { n: ['armero:2.6', 'dianas:2.4', 'cañas:2.2', 'caja'], w: [0.6, 'munición:2.4'], e: ['caza:1.8', 'cartel', 'cajón'] },
    floor: [['vitrina', 4.3, 2.75, 'e'], ['caza:1.5', 6.1, 2.75, 'e'], ['caza:1.5', 7.9, 2.75, 'e']],
    show: 'country', wood: PINE, tone: 0xb5552a, clad: 'plain',
    look: { wall: 0xb9beb8, dado: 0x4a5a3a, trim: 0xd98a2f, gloss: 0.35, floor: { kind: 'tiles', size: 0.6, tones: [0x8d9192, 0x868a8c] } },
    front: { joinery: 0xb8bcbd, glass: 'wide', sill: 0.3, clad: { kind: 'brick', color: 0x9a6450 }, sign: { form: 'band', board: 0x3f5a34, trim: 0xd98a2f, ink: '#ffffff', font: 'heavy' }, blade: true },
  },

  // --------------------------------------------------------- alimentación
  {
    name: 'SUPER EL PASEO', kind: 'store', w: 11.5, d: 9, near: { x: 60, z: -30 },
    greet: '¿Bolsa vas a querer?',
    door: 1.2, counter: { wall: 's', at: 5, off: 1.95, w: 2.6 },
    walls: { n: ['quesos:2.4', 'nevera:1.5', 'nevera:1.5', 'nevera:1.5', 'pan:2'], w: ['fruta:2.6', 'fruta:1.8', 0.8], e: ['arcón:2', 'estantes:2.4', 'estantes:1.8'] },
    floor: [['góndola:3', 3.4, 3.7, 'e'], ['góndola:3', 5.4, 3.7, 'e'], ['góndola:3', 7.4, 3.7, 'e'], ['góndola:3', 9.4, 3.7, 'e'], ['cestas', 3.15, 7.3, 'e']],
    show: 'none', wood: 0xd8d2c4, tone: 0x2f7a4a, clad: 'plain',
    look: { wall: 0xf2f0e8, dado: 0xdfe6dc, trim: 0x2f7a4a, gloss: 0.3, floor: { kind: 'tiles', size: 0.6, tones: [0xe6e2d8, 0xdedacf] } },
    front: { joinery: 0xc9cdcc, glass: 'plate', sill: 0.15, clad: { kind: 'plain', color: 0xeceae2 }, sign: { form: 'band', board: 0x2f7a4a, trim: 0xf2c84a, ink: '#ffffff', font: 'heavy' }, blade: true },
  },
  {
    name: 'ULTRAMARINOS SAN JUAN', kind: 'store', w: 4.6, d: 7.5, near: { x: 400, z: -380 },
    greet: 'Buenas, ¿qué te pongo?',
    door: 0.6, counter: { wall: 'n', at: 2.3, off: 1.7, w: 3 },
    walls: { n: ['estantes:3.9'], w: [1.6, 'quesos:1.7', 'sacos', 0.9], e: [1.6, 'estantes:1.9', 'sacos'] },
    floor: [['barril', 2.9, 5, 's']],
    show: 'grocery', wood: 0x7a4d2c, tone: 0x8a3226, clad: 'panels',
    look: { wall: 0xe9d9ab, dado: 0x8a3226, trim: 0xe9e0c8, gloss: 0.3, floor: { kind: 'tiles', size: 0.4, tones: [0xd8c9a4, 0x7a4436, 0x3f5e57] } },
    front: { joinery: 0x6e2a24, glass: 'tall', sill: 0.6, clad: { kind: 'timber', color: 0x7c2f28 }, awning: { kind: 'stripes', over: 'windows', colors: [0x8c3a30, 0xe9e0cb] }, sign: { form: 'frame', board: 0x521817, trim: 0xc79a45, ink: '#f3e3bd', font: 'serif' }, extras: ['menu'] },
  },
  {
    name: 'ULTRAMARINOS MARGALLO', kind: 'store', w: 6.4, d: 5.6, near: { x: 480, z: -800 },
    greet: 'Pasa, hijo, que ahora mismo te atiendo.',
    door: 4.4, counter: { wall: 'w', at: 2.7, off: 1.55, w: 2.6 },
    walls: { n: ['nevera:1.2', 'fruta:2', 'pan:1.2'], w: [0.7, 'estantes:2.5'], e: ['arcón:1.4', 'cartel', 'sacos', 0.8] },
    floor: [['góndola:1.5', 4.15, 2.55, 'e']],
    show: 'grocery', wood: OAK, tone: 0x2f5f7a, clad: 'tiles',
    look: { wall: 0xdfe8e4, dado: 0x3f7a8a, trim: 0xf2ead2, gloss: 0.25, floor: { kind: 'tiles', size: 0.33, tones: [0xcfc8b8, 0x9aa8a4] } },
    front: { joinery: 0x2f5f7a, glass: 'wide', sill: 0.5, clad: { kind: 'tiles', color: 0x3f7a8a, second: 0xe6e2d2 }, awning: { kind: 'stripes', over: 'all', colors: [0x2f5f7a, 0xf0e9d8] }, sign: { form: 'band', board: 0x274f66, trim: 0xf0e9d8, ink: '#ffe9b0', font: 'narrow' } },
  },
  {
    name: 'LA DESPENSA DE ALDANA', kind: 'store', w: 6.8, d: 6.6, near: { x: 625, z: -440 }, within: 230,
    greet: 'Torta del Casar, pimentón de la Vera… ¿por dónde empezamos?',
    door: 2.8, counter: { wall: 'e', at: 2.6, off: 1.6, w: 2.8 },
    walls: { n: ['vinos:2.2', 'vinos:1.6'], w: ['estantes:1.8', 'cuadros', 'estantes:1.4'], e: [0.6, 'jamones:2.6'] },
    floor: [['quesos:1.5', 2.5, 2.5, 's'], ['barril', 1.9, 4.5, 's'], ['barril', 3.2, 4.0, 's']],
    show: 'wine', wood: 0x5e3a24, tone: 0x5a2030, clad: 'stone',
    look: { wall: 0xd8cbb0, trim: 0x5e3a24, gloss: 0.8, floor: { kind: 'tiles', size: 0.5, tones: [0xa89a84, 0x9c8e78] } },
    front: { joinery: 0x3a2416, glass: 'small', sill: 0.75, clad: { kind: 'stone', color: 0xffffff }, sign: { form: 'iron', board: 0x2a1c14, trim: 0x25272a, ink: '#f0ddb0', font: 'serif' }, extras: ['lanterns', 'pots'] },
  },

  // ------------------------------------------------- bares y restaurantes
  {
    name: 'CAFETERÍA LA CIGÜEÑA', kind: 'bar', w: 8.5, d: 6.8, near: { x: -30, z: -90 },
    greet: '¿Qué va a ser?',
    door: 3.6, counter: { wall: 'n', at: 5.3, off: 1.55, w: 4.4 },
    walls: { n: ['cocina:1.8', 'botellero:5'], w: [0.5, 'reservado', 'reservado', 'planta'], e: [1.8, 'cartel', 'planta'] },
    floor: [['taburete', 4, 2.3, 's'], ['taburete', 6.3, 2.3, 's'], ['taburete', 7, 2.3, 's'], ['mesa', 3, 3.8, 's'], ['mesa', 6.8, 3.9, 's'], ['mesa', 6.8, 5.2, 's']],
    table: { top: 0xf2f0ea, chair: 0x2f6f5c, food: 'coffee' },
    show: 'none', wood: PINE, tone: 0x2f6f5c, clad: 'slats',
    look: { wall: 0xf0e4cc, dado: 0x2f6f5c, trim: 0xc79a45, gloss: 0.4, floor: { kind: 'boards', size: 0.24, tones: [0xc39d6c, 0xb58d5e, 0xcba877] } },
    front: { joinery: 0x1f4a3e, glass: 'plate', sill: 0.3, clad: { kind: 'stone', color: 0xe8e2d4 }, awning: { kind: 'round', over: 'windows', colors: [0x2f6f5c] }, sign: { form: 'band', board: 0x1f4a3e, trim: 0xc79a45, ink: '#f4e6cc', font: 'hand' }, extras: ['menu'] },
  },
  {
    name: 'MESÓN EL PORTAL', kind: 'bar', w: 8.8, d: 8.8, near: { x: 470, z: -470 },
    greet: 'Hoy hay migas y caldereta. ¿Mesa o barra?',
    door: 1.2, counter: { wall: 'e', at: 3.6, off: 1.55, w: 4 },
    walls: { n: ['vinos:1.8', 'chimenea', 'vinos:1.4', 0.3], w: ['barril', 'cuadros', 'barril', 'cuadros', 'barril'], e: [1, 'botellero:3.8', 0.4, 'cartel', 'planta'] },
    floor: [['mesa larga:2.4', 3.5, 2.6, 's'], ['mesa larga:2.4', 3.5, 4.7, 's'], ['mesa', 6.6, 7.1, 's'], ['mesa', 4.4, 7.1, 's']],
    table: { top: 0x7a4a2a, chair: 0x5a3420, food: 'plate' },
    show: 'none', wood: 0x5a3420, tone: 0x7c2f28, clad: 'stone', hams: true,
    look: { wall: 0xe8d9b8, dado: 0x6b3f22, trim: 0x3a2416, gloss: 0.7, floor: { kind: 'tiles', size: 0.36, tones: [0xa45a3a, 0x8f4c30] } },
    front: { joinery: 0x5a3420, glass: 'small', sill: 0.75, clad: { kind: 'stone', color: 0xffffff }, sign: { form: 'iron', board: 0x4a2a1a, trim: 0x25272a, ink: '#f3e3bd', font: 'hand' }, extras: ['lanterns', 'menu', 'barrels'] },
  },
  {
    name: 'TABERNA LA BARRERA', kind: 'bar', w: 6, d: 8, near: { x: 170, z: -1040 },
    greet: '¿Vienes de los toros o vas?',
    door: 2.4, counter: { wall: 'w', at: 3.7, off: 1.5, w: 5 },
    walls: { n: ['tragaperras', 1.2, 'barril'], w: [0.6, 'botellero:4.8'], e: ['toro', 'reservado', 'cuadros', 'tele', 'cartel', 'planta'] },
    floor: [['taburete', 2.13, 2, 's'], ['taburete', 2.13, 2.7, 's'], ['taburete', 2.13, 5, 's'], ['taburete', 2.13, 5.7, 's'], ['barril', 4.2, 4.2, 's'], ['barril', 4.2, 5.6, 's']],
    show: 'none', wood: 0x6a3f26, tone: 0xa8281e, clad: 'tiles',
    look: { wall: 0xe4c27a, dado: 0xa8281e, trim: 0xf0d9a0, gloss: 0.25, floor: { kind: 'tiles', size: 0.4, tones: [0xd9ccb0, 0xb0402e] } },
    front: { joinery: 0x8c2018, glass: 'tall', sill: 0.8, clad: { kind: 'tiles', color: 0xb0382a, second: 0xf0dfae }, awning: { kind: 'stripes', over: 'all', colors: [0xa8281e, 0xf0c650] }, sign: { form: 'frame', board: 0x8c2018, trim: 0xf0c650, ink: '#ffe9b0', font: 'heavy' }, extras: ['barrels'], blade: true },
  },
  {
    name: 'RESTAURANTE LOS ADARVES', kind: 'bar', w: 9.6, d: 7.6, near: { x: 640, z: -470 }, within: 230,
    greet: 'Buenas noches… o tardes. ¿Tenía mesa reservada?',
    door: 4.2, counter: { wall: 'w', at: 2.1, off: 1.4, w: 2.6 },
    walls: { n: [2.4, 'vinos:2.4', 'chimenea', 'vinos:2.4'], w: [0.7, 'botellero:2.6', 0.6, 'cuadros', 'planta'], e: [0.8, 'cuadros', 'cuadros', 'cuadros', 'planta'] },
    floor: [['mesa', 4.5, 2.2, 's'], ['mesa', 7.6, 2.2, 's'], ['mesa', 7.6, 3.9, 's'], ['mesa', 7.6, 5.6, 's'], ['mesa', 1.7, 5.6, 's'], ['alfombra:2', 4.8, 4.2, 's']],
    table: { top: 0xf4f0e6, chair: 0x4a2230, cloth: true, food: 'plate' },
    show: 'plants', wood: WALNUT, tone: 0x4a2230, clad: 'panels',
    look: { wall: 0xcfc0a4, trim: 0x4a3020, gloss: 0.8, floor: { kind: 'tiles', size: 0.55, tones: [0x9c8e78, 0x8c7e6a] } },
    front: { joinery: 0x2e1d14, glass: 'small', sill: 0.75, clad: { kind: 'stone', color: 0xffffff }, sign: { form: 'iron', board: 0x4a2230, trim: 0x25272a, ink: '#f0d9b0', font: 'serif' }, extras: ['lanterns', 'planters'] },
  },
  {
    name: 'CAFÉ DEL TEATRO', kind: 'bar', w: 5, d: 9, near: { x: 375, z: -455 },
    greet: 'La función empieza a las nueve. El café, cuando quieras.',
    door: 3, counter: { wall: 'e', at: 2.9, off: 1.45, w: 3.6 },
    walls: { n: ['espejo doble', 'planta'], w: ['velador', 'cuadros', 'velador', 'cuadros', 'velador', 'cartel'], e: [0.6, 'botellero:3.4', 'cuadros', 'cuadros', 'percha', 0.9] },
    floor: [['velador', 1.66, 7.75, 's']],
    table: { top: 0xe9e6de, chair: 0x2a1c14, food: 'coffee' },
    show: 'none', wood: 0x3a2014, tone: 0x6a2434, clad: 'panels',
    look: { wall: 0x8c3a44, dado: 0x3a2014, trim: 0xc9a04a, gloss: 0.4, floor: { kind: 'tiles', size: 0.36, tones: [0xe8e2d4, 0x2c2628] } },
    front: { joinery: 0x2a1c14, glass: 'tall', sill: 0.4, clad: { kind: 'timber', color: 0x4a1f2c }, awning: { kind: 'round', over: 'all', colors: [0x6a2434] }, sign: { form: 'band', board: 0x2a141c, trim: 0xc9a04a, ink: '#f0d9a0', font: 'serif' }, extras: ['lanterns'] },
  },
  {
    name: 'ASADOR SAN BLAS', kind: 'bar', w: 9.8, d: 6.2, near: { x: 690, z: -1060 },
    greet: 'Pollo y medio con patatas, ¿no? Lo de siempre.',
    door: 7, counter: { wall: 'n', at: 2.7, off: 1.85, w: 3.8 },
    walls: { n: ['cocina:2.6', 'nevera:1.2', 0.3, 'reservado', 'reservado'], w: [1.9, 'cartel', 'tragaperras'], e: [1, 'tele', 'cartel', 'cartel'] },
    floor: [['mesa', 2, 4.7, 's'], ['mesa', 4.4, 4.7, 's'], ['mesa', 6.2, 3, 's']],
    table: { top: 0xe8c04a, chair: 0xb8432a, food: 'burger' },
    show: 'none', wood: 0xc49a62, tone: 0xb8432a, clad: 'tiles',
    look: { wall: 0xf4dca0, dado: 0xe07a2f, trim: 0xf6f0e0, gloss: 0.25, floor: { kind: 'tiles', size: 0.5, tones: [0xd9d0bc, 0xcabfa8] } },
    front: { joinery: 0xc9cdcc, glass: 'wide', sill: 0.4, clad: { kind: 'brick', color: 0xa87560 }, awning: { kind: 'plain', over: 'all', colors: [0xb8432a] }, sign: { form: 'band', board: 0xb8432a, trim: 0xf0c650, ink: '#fff0c0', font: 'heavy' }, extras: ['menu'], blade: true },
  },

  // ----------------------------------------------------------------- ropa
  {
    name: 'BOUTIQUE CÁNOVAS', kind: 'clothes', w: 9.6, d: 8, near: { x: 0, z: 70 },
    greet: 'Nueva colección, recién colgada. Pruébate lo que quieras.', door: 4.2, counter: { wall: 'w', at: 2.6, off: 1.62, w: 2.4 },
    walls: { n: [2.2, 'probador', 'probador', 'probador', 'espejo doble', 'planta'], w: [1.2, 'doblado:2.4', 0.4, 'espejo'], e: ['perchero:2', 'espejo', 'perchero:2'] },
    floor: [['podio', 4.8, 3.7, 's'], ['alfombra:2.4', 4.8, 5.6, 's'], ['sofá', 7.1, 2.75, 's'], ['mesa ropa', 7, 5.5, 's'], ['redondo', 2.5, 5.6, 's']],
    show: 'fashion', wood: 0xcbb08a, tone: 0xb98a8a, clad: 'stone',
    look: { wall: 0xf0ebe2, trim: 0xc9a04a, gloss: 0.6, floor: { kind: 'tiles', size: 0.8, tones: [0xece6dc, 0xe4ddd1] } },
    front: { joinery: 0x23252a, glass: 'plate', sill: 0.15, clad: { kind: 'stone', color: 0xf2ece0 }, awning: { kind: 'round', over: 'windows', colors: [0x23252a] }, sign: { form: 'band', board: 0x23252a, trim: 0xc9a04a, ink: '#f0d9a0', font: 'serif' }, extras: ['planters'] },
  },
  {
    name: 'MODAS PINTORES', kind: 'clothes', w: 5.2, d: 9.2, near: { x: 455, z: -425 },
    greet: 'Mira sin prisa. El probador, al fondo.', door: 2, counter: { wall: 'e', at: 4.6, off: 1.62, w: 2.4 },
    walls: { n: ['probador', 'zapatos:1.6', 'probador'], w: [0.4, 'perchero:2', 'perchero:2', 'cartel', 'zapatos:1.2'], e: ['perchero:1.6', 'doblado:2.8', 'espejo'] },
    floor: [['redondo', 2.6, 2.7, 's'], ['mesa ropa', 2.2, 6.3, 'e']],
    show: 'fashion', wood: OAK, tone: 0x5a3f6b, clad: 'panels',
    look: { wall: 0xe9e1d6, dado: 0x7a6a8a, trim: 0x5a3f6b, gloss: 0.6, floor: { kind: 'boards', size: 0.26, tones: [0xc39d6c, 0xb58d5e, 0xcba877] } },
    front: { joinery: 0x5a3f6b, glass: 'tall', sill: 0.4, clad: { kind: 'timber', color: 0x6a4f7b }, awning: { kind: 'stripes', over: 'all', colors: [0x5a3f6b, 0xe9e0cb] }, sign: { form: 'frame', board: 0x4a3158, trim: 0xe8e0d4, ink: '#f7efff', font: 'serif' } },
  },
  {
    name: 'MODAS SAN BLAS', kind: 'clothes', w: 7.6, d: 6, near: { x: 735, z: -960 },
    greet: 'Todo a buen precio, y si no te vale se cambia.', door: 0.9, counter: { wall: 'n', at: 5.6, off: 1.55, w: 2.4 },
    walls: { n: ['zapatos:2.4', 0.5, 'doblado:3.6'], w: ['perchero:1.6', 'cartel', 'puf', 1.3], e: [2.1, 'espejo', 'probador'] },
    floor: [['perchero:1.8', 2.3, 2.8, 'e'], ['perchero:1.8', 3.6, 2.8, 'e'], ['redondo', 5.3, 4, 's']],
    show: 'fashion', wood: PINE, tone: 0xd0556a, clad: 'plain',
    look: { wall: 0xf6e3c8, dado: 0xe08a7a, trim: 0xffffff, gloss: 0.5, floor: { kind: 'tiles', size: 0.45, tones: [0xf0e8da, 0xe0b8a8] } },
    front: { joinery: 0xc9cdcc, glass: 'wide', sill: 0.4, clad: { kind: 'plain', color: 0xe6a08c }, awning: { kind: 'plain', over: 'all', colors: [0xd0556a] }, sign: { form: 'band', board: 0xd0556a, trim: 0xffffff, ink: '#ffffff', font: 'heavy' }, blade: true },
  },
  {
    name: 'SASTRERÍA LA ESTRELLA', kind: 'clothes', w: 6.2, d: 5.4, near: { x: 545, z: -590 },
    greet: 'Ponte derecho, que te tomo medidas.', door: 3.9, counter: { wall: 'w', at: 2.4, off: 1.6, w: 2.4 },
    walls: { n: ['banco:1.4', 'espejo doble', 'probador'], w: [0.9, 'doblado:2.6'], e: [0.5, 'perchero:1.4', 'cuadros', 'planta'] },
    floor: [['alfombra:1.5', 4.2, 2.9, 's'], ['maniquí', 3.2, 3.8, 'e']],
    show: 'fashion', wood: 0x5e3a24, tone: 0x34495c, clad: 'panels',
    look: { wall: 0xc8b89a, dado: 0x4a3020, trim: 0x2f1e14, gloss: 0.6, floor: { kind: 'boards', size: 0.2, tones: [0x7a5434, 0x6b482c, 0x875e3c] } },
    front: { joinery: 0x24344a, glass: 'small', sill: 0.6, clad: { kind: 'timber', color: 0x2c3f58 }, sign: { form: 'frame', board: 0x1f2f45, trim: 0xc9a04a, ink: '#e6cf98', font: 'hand' }, extras: ['lanterns'] },
  },

  // ---------------------------------------------------------- peluquerías
  {
    name: 'SALÓN AVENIDA', kind: 'barber', w: 9, d: 6.8, near: { x: -60, z: 140 },
    greet: 'Siéntate. ¿Qué hacemos hoy?', door: 1.1, counter: { wall: 'e', at: 5.0, off: 1.5, w: 2.4 },
    walls: { n: ['lavabo', 'lavabo', 'lavabo', 1, 'productos:1.6', 'productos:1.6'], w: [1.9, 'sofá', 'cartel'], e: [0.6, 'cuadros', 1.5, 'planta'] },
    floor: [['isla', 4.3, 3.9, 'e'], ['sillón', 3.35, 3.9, 'e'], ['sillón', 5.25, 3.9, 'w'], ['secador', 5.5, 5.9, 'n'], ['secador', 6.3, 5.9, 'n']],
    show: 'none', wood: 0xd8c3a0, tone: 0x2f4a4a, clad: 'slats',
    look: { wall: 0xeae6de, trim: 0xb98f6a, gloss: 0.4, floor: { kind: 'tiles', size: 0.6, tones: [0xd8d2c8, 0xcfc8bd] } },
    front: { joinery: 0x1f2426, glass: 'plate', sill: 0.15, clad: { kind: 'stone', color: 0x4a5254 }, sign: { form: 'band', board: 0x1f2426, trim: 0xb98f6a, ink: '#f0e2d0', font: 'narrow' }, extras: ['planters'] },
  },
  {
    name: 'BARBERÍA LA CONCEPCIÓN', kind: 'barber', w: 4.4, d: 7, near: { x: 425, z: -590 },
    greet: '¿Lo de siempre, o hoy nos atrevemos?', door: 2.5, counter: { wall: 'n', at: 2.9, off: 1.5, w: 2.4 },
    walls: { n: ['percha', 'productos:2.6'], w: [2.1, 'tocador', 'tocador', 'cartel'], e: [1.75, 'cuadros', 'espera', 1] },
    floor: [['sillón', 1.3, 2.75, 'w'], ['sillón', 1.3, 4.6, 'w']],
    show: 'none', wood: 0x5e4028, tone: 0x7a2a26, clad: 'panels', pole: true,
    look: { wall: 0xe4dcc4, dado: 0x2f5a4a, trim: 0xc9a04a, gloss: 0.2, floor: { kind: 'tiles', size: 0.3, tones: [0xe8e4da, 0x2c3034] } },
    front: { joinery: 0x2f5a4a, glass: 'tall', sill: 0.7, clad: { kind: 'timber', color: 0x2f5a4a }, sign: { form: 'frame', board: 0x24443a, trim: 0xc9a04a, ink: '#f0e6cf', font: 'serif' }, extras: ['lanterns'] },
  },
  {
    name: 'PELUQUERÍA MARGALLO', kind: 'barber', w: 6.6, d: 6.2, near: { x: 420, z: -760 },
    greet: 'Pasa, que me pillas con un hueco.', door: 4.4, counter: { wall: 's', at: 2.35, off: 1.7, w: 2.4 },
    walls: { n: ['tocador', 'tocador', 'tocador'], w: [2, 'productos:1.2'], e: [0.8, 'secador', 'secador', 'cartel'] },
    floor: [['sillón', 1.05, 1.4, 'n'], ['sillón', 3.3, 1.4, 'n'], ['lavabo', 0.65, 5.2, 'n'], ['revistas', 5.2, 3.7, 'w']],
    show: 'none', wood: PINE, tone: 0x2e6b9a, clad: 'plain', pole: true,
    look: { wall: 0xf2d9dc, dado: 0x7ab0c8, trim: 0xffffff, gloss: 0.25, floor: { kind: 'tiles', size: 0.4, tones: [0xf0ece4, 0x9cc0d0] } },
    front: { joinery: 0xe8e6e0, glass: 'wide', sill: 0.5, clad: { kind: 'tiles', color: 0xe8b4bc, second: 0xf6f0ea }, awning: { kind: 'stripes', over: 'windows', colors: [0x7ab0c8, 0xffffff] }, sign: { form: 'band', board: 0x3f7f9a, trim: 0xffffff, ink: '#ffffff', font: 'hand' } },
  },

  // --------------------------------------------- el oeste, de todos los ramos
  {
    name: 'SALA NIZA', kind: 'bar', w: 7.2, d: 9.6, near: { x: -270, z: -225 },
    greet: 'Copa a seis, y con esa cara, a cinco.',
    door: 0.9, counter: { wall: 'e', at: 4.6, off: 1.5, w: 5.6 },
    walls: { n: ['tragaperras', 'tragaperras', 'sofá', 'sofá'], w: ['reservado', 'reservado', 'cuadros', 'percha', 1.4], e: [1.3, 'botellero:5.2', 'cartel'] },
    floor: [['taburete', 5.05, 2.6, 'e'], ['taburete', 5.05, 3.3, 'e'], ['taburete', 5.05, 5.9, 'e'], ['taburete', 5.05, 6.6, 'e'], ['barril', 3.2, 3.6, 's'], ['barril', 3.2, 6.2, 's']],
    table: { top: 0x1c1a24, chair: 0x5a2a7a, food: 'pint' },
    show: 'none', wood: 0x221c2a, tone: 0xb8308a, clad: 'slats',
    look: { wall: 0x33264a, dado: 0x1c1626, trim: 0xe04aa8, gloss: 0.25, floor: { kind: 'tiles', size: 0.5, tones: [0x2a2832, 0x3a3644] } },
    front: { joinery: 0x17141d, glass: 'small', sill: 0.9, clad: { kind: 'plain', color: 0x2a2036 }, sign: { form: 'band', board: 0x120e18, trim: 0xe04aa8, ink: '#ff8ad8', font: 'narrow' }, extras: ['barrels'], blade: true },
  },
  {
    name: 'LA TERRAZA DEL ÁLAMO', kind: 'bar', w: 10.6, d: 5.1, near: { x: -390, z: -460 }, within: 60,
    greet: 'Dentro se está fresco, y fuera hay sombra. Tú dirás.',
    door: 5, counter: { wall: 'n', at: 8, off: 1.6, w: 4 },
    walls: { n: ['planta', 'cocina:2.4', 'nevera', 'botellero:4.4'], w: [0.3, 'cuadros', 'cuadros'], e: [1.6, 'cartel', 'cuadros'] },
    floor: [['mesa', 1.5, 3, 's'], ['mesa', 3.7, 3, 's'], ['taburete', 6.7, 2.35, 'n'], ['taburete', 9.2, 2.35, 'n'], ['mesa', 9, 3.6, 's']],
    table: { top: 0xb98a58, chair: 0x4a7a4a, food: 'plate' },
    show: 'plants', wood: 0xb98a58, tone: 0x4a7a4a, clad: 'slats',
    look: { wall: 0xeef0e2, dado: 0x7a9a6a, trim: 0xb98a58, gloss: 0.4, floor: { kind: 'tiles', size: 0.4, tones: [0xb8684a, 0xa85a3e] } },
    front: { joinery: 0x3f5f3f, glass: 'plate', sill: 0.2, clad: { kind: 'timber', color: 0x8a9a6e }, awning: { kind: 'plain', over: 'all', colors: [0x4a7a4a] }, sign: { form: 'frame', board: 0x3f5f3f, trim: 0xe9e0c8, ink: '#f4f0d8', font: 'hand' }, extras: ['planters', 'menu'] },
  },
  {
    name: 'FRUTAS LA MEJOSTILLA', kind: 'store', w: 5.6, d: 6.8, near: { x: -425, z: 215 },
    greet: 'Las cerezas son del Jerte. Pruébalas, anda.',
    door: 0.8, counter: { wall: 'n', at: 3.6, off: 1.65, w: 2.4 },
    walls: { n: ['nevera:1', 'estantes:3'], w: [0.5, 'fruta:2.4', 1.4], e: [1.5, 'fruta:1.8', 'fruta:1.4'] },
    floor: [['sacos', 3.1, 3.7, 's'], ['cestas', 3.1, 4.6, 's']],
    show: 'grocery', wood: PINE, tone: 0x6a9a2f, clad: 'slats',
    look: { wall: 0xf4f0d6, dado: 0x8ab04a, trim: 0xe07a2f, gloss: 0.3, floor: { kind: 'tiles', size: 0.5, tones: [0xe0dccc, 0xd2ccb8] } },
    front: { joinery: 0xe9e4d4, glass: 'wide', sill: 0.45, clad: { kind: 'tiles', color: 0x8ab04a, second: 0xf4f0dc }, awning: { kind: 'stripes', over: 'all', colors: [0x6a9a2f, 0xf6f2e0] }, sign: { form: 'band', board: 0x4f7a22, trim: 0xf0c650, ink: '#fff6c8', font: 'hand' } },
  },
  {
    name: 'VEINTICUATRO LUNAS', kind: 'store', w: 8.6, d: 5.8, near: { x: -300, z: -255 },
    greet: 'Abierto siempre. Hielo, al fondo.',
    door: 6.6, counter: { wall: 'w', at: 3.1, off: 1.6, w: 2.2 },
    walls: { n: [1.7, 'nevera:1.3', 'nevera:1.3', 'nevera:1.3', 'arcón:1.6'], w: [0.7, 'estantes:2.4'], e: [0.6, 'pan:1.2', 'estantes:1.4', 'cartel'] },
    floor: [['góndola:1.7', 4.4, 3, 'e'], ['góndola:1.7', 6.1, 2.8, 'e']],
    show: 'none', wood: 0x8d9296, tone: 0x2a4a9a, clad: 'plain',
    look: { wall: 0xe4e8f0, dado: 0x2a4a9a, trim: 0xf0d23a, gloss: 0.2, floor: { kind: 'tiles', size: 0.6, tones: [0xd4d8dc, 0xc6cbd2] } },
    front: { joinery: 0x2a2f3a, glass: 'plate', sill: 0.25, clad: { kind: 'plain', color: 0x2a3f7a }, sign: { form: 'band', board: 0x14224a, trim: 0xf0d23a, ink: '#ffe95a', font: 'heavy' }, blade: true },
  },
  {
    name: 'CALLE BRUSELAS', kind: 'clothes', w: 8.4, d: 7, near: { x: -235, z: -205 },
    greet: 'La sudadera esa se la llevó ayer todo el instituto.', door: 6.3, counter: { wall: 'n', at: 6.6, off: 1.6, w: 2.4 },
    walls: { n: ['probador', 'probador', 'zapatos:2', 0.4, 'doblado:3'], w: ['perchero:2', 'cartel', 'perchero:2'], e: [1.7, 'espejo', 'cartel'] },
    floor: [['mesa ropa', 2.9, 3.6, 's'], ['redondo', 4.9, 4.5, 's'], ['puf', 2.7, 5.1, 's']],
    show: 'fashion', wood: 0x3a3c40, tone: 0xe0a02a, clad: 'plain',
    look: { wall: 0xb8b4ac, trim: 0x2a2c30, gloss: 0.6, floor: { kind: 'tiles', size: 1, tones: [0x9a9890, 0x928f88] } },
    front: { joinery: 0x23252a, glass: 'tall', sill: 0.2, clad: { kind: 'plain', color: 0xe0a02a }, sign: { form: 'band', board: 0x1c1d20, trim: 0xe0a02a, ink: '#ffc84a', font: 'heavy' }, blade: true },
  },
  {
    name: 'DEPORTES RUTA DE LA PLATA', kind: 'clothes', w: 10.8, d: 8.8, near: { x: -460, z: 75 },
    greet: 'Para correr, para el monte o para el sofá. ¿Qué buscas?', door: 4.9, counter: { wall: 'e', at: 4.8, off: 1.65, w: 2.8 },
    walls: { n: ['zapatos:2.4', 'zapatos:2.4', 0.5, 'probador', 'probador', 'espejo doble'], w: ['perchero:2.2', 'espejo', 'perchero:2.2', 'cartel'], e: [1.9, 'doblado:3', 'cuadros'] },
    floor: [['perchero:2', 3.2, 3.4, 'e'], ['perchero:2', 5, 3.4, 'e'], ['mesa ropa', 6.9, 4, 's'], ['puf', 2.2, 1.3, 'n'], ['redondo', 3, 6.1, 's']],
    show: 'fashion', wood: 0xc8ccd0, tone: 0x1f6fb0, clad: 'plain',
    look: { wall: 0xf0f2f2, dado: 0x1f6fb0, trim: 0xe8562a, gloss: 0.3, floor: { kind: 'tiles', size: 0.7, tones: [0x8c9aa0, 0x84929a] } },
    front: { joinery: 0xd4d8da, glass: 'plate', sill: 0.1, clad: { kind: 'plain', color: 0xf0f2f2 }, awning: { kind: 'plain', over: 'windows', colors: [0x1f6fb0] }, sign: { form: 'band', board: 0x1f6fb0, trim: 0xe8562a, ink: '#ffffff', font: 'narrow' } },
  },
  {
    name: 'BARBER AMBERES', kind: 'barber', w: 5.4, d: 8.4, near: { x: -640, z: 165 },
    greet: 'Degradado, barba, o las dos. Tú siéntate.', door: 3.4, counter: { wall: 'e', at: 5.6, off: 1.5, w: 2.2 },
    walls: { n: ['lavabo', 'lavabo', 'percha', 'planta'], w: ['tocador', 'tocador', 'tocador', 'cartel', 0.6], e: [0.3, 'productos:1.8', 'sofá', 1.9, 'cuadros'] },
    floor: [['sillón', 1.35, 2.55, 'w'], ['sillón', 1.35, 4.2, 'w'], ['sillón', 1.35, 5.9, 'w']],
    show: 'none', wood: 0x2c2420, tone: 0xb8862a, clad: 'slats', pole: true,
    look: { wall: 0x4a4e52, dado: 0x26282a, trim: 0xb8862a, gloss: 0.3, floor: { kind: 'boards', size: 0.2, tones: [0x8a6a48, 0x7c5e3e, 0x967552] } },
    front: { joinery: 0x1a1b1d, glass: 'plate', sill: 0.4, clad: { kind: 'brick', color: 0x7a4a3a }, sign: { form: 'band', board: 0x1a1b1d, trim: 0xb8862a, ink: '#f0d08a', font: 'narrow' }, extras: ['lanterns'] },
  },
  {
    name: 'ARMERÍA LA DEHESA', kind: 'gunshop', w: 7, d: 9.4, near: { x: -555, z: 85 },
    greet: 'La montería, en octubre. ¿Vienes con tiempo o con prisa?',
    door: 1.1, counter: { wall: 'e', at: 3.6, off: 1.7, w: 4 },
    walls: { n: ['caja', 'cañas:2', 'dianas:2.6'], w: ['caza:1.6', 'cuerna', 'caza:1.6', 'cuerna', 'cartel'], e: [0.6, 'armero:4', 0.4, 'munición:1.8', 'cartel'] },
    floor: [['vitrina', 2.9, 3.2, 'w'], ['alfombra:2', 2.6, 6.6, 's'], ['cajón', 4.9, 7.3, 'n']],
    show: 'country', wood: OAK, tone: 0x6a5a2a, clad: 'stone',
    look: { wall: 0xd9cba4, dado: 0x7a6a3a, trim: 0x4a3a1e, gloss: 0.4, floor: { kind: 'boards', size: 0.22, tones: [0x9a7848, 0x8c6c40, 0xa68452] } },
    front: { joinery: 0x4a3a1e, glass: 'wide', sill: 0.6, clad: { kind: 'timber', color: 0x7a6236 }, awning: { kind: 'stripes', over: 'windows', colors: [0x6a5a2a, 0xe6dcc0] }, sign: { form: 'frame', board: 0x3a2e18, trim: 0xb98f3f, ink: '#f0ddb0', font: 'serif' }, extras: ['pots'] },
  },

  // ------------------------------------------------ el sur, hasta la Hispanidad
  {
    name: 'EL ÚLTIMO VAGÓN', kind: 'bar', w: 8.2, d: 7.6, near: { x: -470, z: 850 }, within: 140,
    greet: 'Si es para el de Madrid, tienes tiempo. Siempre hay tiempo.',
    door: 6.4, counter: { wall: 'w', at: 3.4, off: 1.5, w: 4 },
    walls: { n: [1.6, 'cocina:2.2', 'nevera'], w: [1.2, 'botellero:4.2'], e: ['cuadros', 'tragaperras', 'cuadros', 1.9] },
    floor: [['taburete', 2.3, 1.9, 'w'], ['taburete', 2.3, 2.6, 'w'], ['taburete', 2.3, 4.9, 'w'], ['mesa', 5.2, 2.6, 's'], ['mesa', 4.6, 5.4, 's']],
    table: { top: 0x8a5a34, chair: 0x2f4a5f, food: 'pint' },
    show: 'none', wood: 0x6b4428, tone: 0x2f4a5f, clad: 'slats',
    look: { wall: 0xe6dcc4, dado: 0x2f4a5f, trim: 0xb8862a, gloss: 0.4, floor: { kind: 'tiles', size: 0.45, tones: [0xb9a88a, 0xa89878] } },
    front: { joinery: 0x2f4a5f, glass: 'tall', sill: 0.7, clad: { kind: 'tiles', color: 0x2f4a5f, second: 0xe6dcc4 }, awning: { kind: 'plain', over: 'all', colors: [0x2f4a5f] }, sign: { form: 'band', board: 0x1d2f3d, trim: 0xb8862a, ink: '#f2d48a', font: 'narrow' }, extras: ['menu'], blade: true },
  },
  {
    name: 'CHURROS HURTADO', kind: 'bar', w: 6.6, d: 7.4, near: { x: -330, z: 540 }, within: 140,
    greet: 'Media docena y chocolate. No me digas que no.',
    door: 1, counter: { wall: 'n', at: 3.9, off: 1.7, w: 3.8 },
    walls: { n: ['nevera', 'cocina:4.4'], w: [0.4, 'cartel', 'cuadros'], e: [1.8, 'cuadros', 'planta'] },
    floor: [['taburete', 3.2, 2.7, 'n'], ['taburete', 4.6, 2.7, 'n'], ['mesa', 4.6, 4.9, 's']],
    table: { top: 0xe8e4da, chair: 0xc2602a, food: 'plate' },
    show: 'none', wood: 0xc49a62, tone: 0xc2602a, clad: 'plain',
    look: { wall: 0xfaf0da, dado: 0xc2602a, trim: 0xffffff, gloss: 0.2, floor: { kind: 'tiles', size: 0.33, tones: [0xe2d8c4, 0xb8a488] } },
    front: { joinery: 0xd8d4c8, glass: 'wide', sill: 0.6, clad: { kind: 'tiles', color: 0xfaf0da, second: 0xc2602a }, awning: { kind: 'stripes', over: 'windows', colors: [0xc2602a, 0xfaf0da] }, sign: { form: 'band', board: 0x8a3a18, trim: 0xfaf0da, ink: '#fff0c8', font: 'heavy' } },
  },
  {
    name: 'LA TIENDA DEL LAGO', kind: 'store', w: 7.4, d: 7.4, near: { x: 380, z: 690 }, within: 160,
    greet: 'Pan para los patos no vendo, que les sienta mal.',
    door: 3.2, counter: { wall: 'e', at: 3.6, off: 1.6, w: 2.4 },
    walls: { n: ['nevera:1.3', 'nevera:1.3', 'estantes:3'], w: [0.6, 'fruta:2', 'pan:1.2'], e: [2.2, 'estantes:2.6'] },
    floor: [['góndola:1.7', 2.6, 3.4, 'e'], ['arcón:1.6', 4.6, 1.75, 's']],
    show: 'grocery', wood: 0x9a7443, tone: 0x2a7a8a, clad: 'plain',
    look: { wall: 0xeef4f2, dado: 0x2a7a8a, trim: 0xf0c650, gloss: 0.3, floor: { kind: 'tiles', size: 0.5, tones: [0xdcdcd2, 0xced2ca] } },
    front: { joinery: 0x2a5a66, glass: 'plate', sill: 0.3, clad: { kind: 'brick', color: 0xb08468 }, awning: { kind: 'stripes', over: 'windows', colors: [0x2a7a8a, 0xf4f2e6] }, sign: { form: 'band', board: 0x1f5a68, trim: 0xf0c650, ink: '#ffffff', font: 'hand' } },
  },
  {
    name: 'CASA GERMANIA', kind: 'clothes', w: 8.8, d: 7.4, near: { x: -360, z: 680 }, within: 160,
    greet: 'Lo del escaparate es la última talla. Las demás, detrás.', door: 0.9, counter: { wall: 'n', at: 6.2, off: 1.6, w: 2.6 },
    walls: { n: ['probador', 'probador', 0.3, 'doblado:3'], w: [0.4, 'perchero:2.2', 'cuadros'], e: [2, 'perchero:2', 'zapatos:1.6'] },
    floor: [['redondo', 3.2, 4.6, 's'], ['mesa ropa', 5.9, 4.7, 's'], ['maniquí', 4.5, 3.1, 's']],
    show: 'fashion', wood: 0x8a6a48, tone: 0x8a2f3f, clad: 'panels',
    look: { wall: 0xe8e2da, dado: 0x6b2a36, trim: 0xb8a07a, gloss: 0.5, floor: { kind: 'boards', size: 0.24, tones: [0xb08a5c, 0xa27e52, 0xbc9668] } },
    front: { joinery: 0xb0b4b4, glass: 'plate', sill: 0.25, clad: { kind: 'stone', color: 0x6b2a36 }, sign: { form: 'band', board: 0x4a1a26, trim: 0xb8a07a, ink: '#f2e4d0', font: 'serif' }, blade: true },
  },
  {
    name: 'PELUQUERÍA LAS TORRES', kind: 'barber', w: 7.4, d: 7.2, near: { x: -270, z: 600 }, within: 160,
    greet: 'Cuéntamelo todo, que aquí no sale nada. Bueno, casi nada.', door: 2.9, counter: { wall: 'e', at: 5, off: 1.5, w: 2.2 },
    walls: { n: ['lavabo', 'lavabo', 'productos:2', 'planta'], w: ['tocador', 'tocador', 'tocador', 'cartel'], e: [0.6, 'secador', 'secador', 1.6, 'cuadros'] },
    floor: [['sillón', 1.35, 2.5, 'w'], ['sillón', 1.35, 4.2, 'w'], ['revistas', 4.5, 3.1, 'w']],
    show: 'none', wood: 0xc49a62, tone: 0x6a4a8a, clad: 'plain',
    look: { wall: 0xeee6f0, dado: 0x9a82b0, trim: 0xffffff, gloss: 0.3, floor: { kind: 'tiles', size: 0.45, tones: [0xe0dae0, 0xcfc6d2] } },
    front: { joinery: 0xe2e0e4, glass: 'plate', sill: 0.4, clad: { kind: 'plain', color: 0x8a72a4 }, awning: { kind: 'round', over: 'windows', colors: [0x6a4a8a] }, sign: { form: 'band', board: 0x4a3266, trim: 0xe8d8f0, ink: '#ffffff', font: 'narrow' }, extras: ['planters'] },
  },

  // ---------------------------------------------------- el este, la Ribera
  {
    name: 'CASA VADILLO', kind: 'bar', w: 7.6, d: 7.2, near: { x: 905, z: -790 }, within: 170,
    greet: 'El vino es de la casa. La casa, del banco.',
    door: 5.6, counter: { wall: 'w', at: 3.2, off: 1.5, w: 3.6 },
    walls: { n: [1.5, 'cocina:2.2', 'barril'], w: [1, 'botellero:3.8'], e: ['cuadros', 'barril', 1.9] },
    floor: [['taburete', 2.3, 1.8, 'w'], ['taburete', 2.3, 2.4, 'w'], ['taburete', 2.3, 4.6, 'w'], ['mesa', 5, 3.2, 's'], ['mesa', 4.2, 5.6, 's']],
    table: { top: 0x6b4428, chair: 0x4a2a1a, food: 'plate' },
    show: 'none', wood: 0x5a3820, tone: 0x7a3a22, clad: 'stone',
    look: { wall: 0xeee2c8, dado: 0x7a3a22, trim: 0x3b2618, gloss: 0.4, floor: { kind: 'tiles', size: 0.3, tones: [0x9a5236, 0x8a4830] } },
    front: { joinery: 0x4a2a1a, glass: 'small', sill: 0.8, clad: { kind: 'stone', color: 0xa8977c }, sign: { form: 'frame', board: 0x3a2416, trim: 0x7a3a22, ink: '#f4e0b4', font: 'hand' }, extras: ['lanterns', 'menu'] },
  },
  {
    name: 'ULTRAMARINOS SAN MARQUINO', kind: 'store', w: 6.2, d: 6.6, near: { x: 1040, z: -440 }, within: 170,
    greet: 'Si no está en la estantería, está en la trastienda. Y si no, no hace falta.',
    door: 0.9, counter: { wall: 'e', at: 3.2, off: 1.6, w: 2.4 },
    walls: { n: ['nevera:1.3', 'estantes:2.4', 'pan:1.2'], w: [0.4, 'estantes:2.2'], e: [1.7, 'estantes:2.4'] },
    floor: [['góndola:1.7', 2.6, 3.3, 'e']],
    show: 'grocery', wood: OAK, tone: 0xb5762a, clad: 'plain',
    look: { wall: 0xfaf4e4, dado: 0xb5762a, trim: 0x4a6a3a, gloss: 0.3, floor: { kind: 'tiles', size: 0.4, tones: [0xd8c8a8, 0xc4b290] } },
    front: { joinery: 0x4a6a3a, glass: 'tall', sill: 0.6, clad: { kind: 'plain', color: 0xf2e8d0 }, awning: { kind: 'stripes', over: 'windows', colors: [0x4a6a3a, 0xf2e8d0] }, sign: { form: 'band', board: 0x3a5230, trim: 0xb5762a, ink: '#fbeec8', font: 'serif' }, extras: ['pots'] },
  },
  {
    name: 'LA TERRAZA DEL CONDE', kind: 'bar', w: 9.2, d: 7.4, near: { x: 965, z: 640 }, within: 190,
    greet: 'La cocina cierra cuando cierra el cocinero.',
    door: 4.2, counter: { wall: 'n', at: 4.6, off: 1.7, w: 4.6 },
    walls: { n: ['nevera', 'cocina:2.4', 'botellero:3'], w: ['planta', 'cuadros', 1.6], e: ['planta', 'cuadros', 'tragaperras'] },
    floor: [['taburete', 3.5, 2.7, 'n'], ['taburete', 5.7, 2.7, 'n'], ['mesa', 2, 4.4, 's'], ['mesa', 7, 4.4, 's']],
    table: { top: 0xd8d4c8, chair: 0x3f6b4e, food: 'plate' },
    show: 'none', wood: PINE, tone: 0x3f6b4e, clad: 'slats',
    look: { wall: 0xe9efe6, dado: 0x3f6b4e, trim: 0xe0a83a, gloss: 0.35, floor: { kind: 'boards', size: 0.22, tones: [0xb89468, 0xaa885c, 0xc4a074] } },
    front: { joinery: 0x2a2f33, glass: 'plate', sill: 0.1, clad: { kind: 'plain', color: 0xdfe4da }, awning: { kind: 'plain', over: 'all', colors: [0x3f6b4e] }, sign: { form: 'band', board: 0x2a4a36, trim: 0xe0a83a, ink: '#ffffff', font: 'narrow' }, extras: ['planters', 'menu'], blade: true },
  },
  {
    name: 'BARBERÍA EL MARCO', kind: 'barber', w: 5, d: 6.6, near: { x: 945, z: 870 }, within: 190,
    greet: 'Aquí se arregla el pelo. Lo demás, con tiempo.', door: 3.2, counter: { wall: 'e', at: 3.3, off: 1.5, w: 1.8 },
    walls: { n: ['lavabo', 'percha', 'planta'], w: ['tocador', 'tocador', 'cartel', 0.8], e: [0.3, 'productos:1.6', 1.9] },
    floor: [['sillón', 1.35, 2.3, 'w'], ['sillón', 1.35, 3.95, 'w']],
    show: 'none', wood: 0x7a5232, tone: 0x2f5f8a, clad: 'plain', pole: true,
    look: { wall: 0xeaf0f4, dado: 0x2f5f8a, trim: 0xa82a26, gloss: 0.35, floor: { kind: 'tiles', size: 0.3, tones: [0xe8e8e4, 0x4a5258] } },
    front: { joinery: 0x24465f, glass: 'wide', sill: 0.5, clad: { kind: 'tiles', color: 0xeaf0f4, second: 0x2f5f8a }, sign: { form: 'band', board: 0x24465f, trim: 0xa82a26, ink: '#ffffff', font: 'serif' } },
  },
  {
    name: 'CUCHILLERÍA TENERÍAS', kind: 'gunshop', w: 5.6, d: 7, near: { x: 890, z: -650 }, within: 170,
    greet: 'Mi abuelo afilaba navajas. Yo he ido a más.',
    door: 0.8, counter: { wall: 'n', at: 3.2, off: 1.75, w: 3 },
    walls: { n: ['armero:3.2', 'caja'], w: [0.6, 'munición:1.8', 'cuerna'], e: ['caza:1.4', 'cuadros', 'cañas:1.4'] },
    floor: [['vitrina', 3.6, 4.1, 's'], ['cajón', 4.3, 5.6, 'w']],
    show: 'country', wood: WALNUT, tone: 0x6a4a2a, clad: 'stone',
    look: { wall: 0xd8c8a4, dado: 0x5a3a20, trim: 0x25272a, gloss: 0.45, floor: { kind: 'tiles', size: 0.4, tones: [0x8a7a64, 0x7c6d58] } },
    front: { joinery: 0x3a2618, glass: 'small', sill: 0.7, clad: { kind: 'stone', color: 0x9a8a70 }, sign: { form: 'iron', board: 0x2c2018, trim: 0x25272a, ink: '#e8cf94', font: 'serif' } },
  },

  // ---------------------------------------------------- el sur profundo
  {
    name: 'CAFETERÍA EL ANDÉN', kind: 'bar', w: 10, d: 6.6, near: { x: -290, z: 1290 }, within: 150,
    greet: 'Si pierdes el autobús, aquí hay sitio. Si no lo pierdes, también.',
    door: 1.2, counter: { wall: 'e', at: 3.4, off: 1.6, w: 3.6 },
    walls: { n: ['nevera', 'tragaperras', 1.4], e: [0.6, 'botellero:3.4'], w: ['planta', 2, 'cartel'] },
    floor: [['taburete', 7.5, 2, 'e'], ['taburete', 7.5, 4.8, 'e'], ['mesa', 2, 2.6, 's'], ['mesa', 4.6, 2.6, 's'], ['mesa', 4.6, 4.9, 's']],
    table: { top: 0xe4e0d6, chair: 0x2f5f8a, food: 'plate' },
    show: 'none', wood: 0xb0906a, tone: 0x2f5f8a, clad: 'plain',
    look: { wall: 0xf0ede4, dado: 0x2f5f8a, trim: 0xf0b83a, gloss: 0.4, floor: { kind: 'tiles', size: 0.6, tones: [0xcfcac0, 0xc2bdb2] } },
    front: { joinery: 0x3a4146, glass: 'plate', sill: 0.2, clad: { kind: 'plain', color: 0xe8e4da }, awning: { kind: 'plain', over: 'all', colors: [0x2f5f8a] }, sign: { form: 'band', board: 0x1f4666, trim: 0xf0b83a, ink: '#ffffff', font: 'narrow' }, extras: ['menu', 'planters'], blade: true },
  },
  {
    name: 'BAZAR LAS TRESCIENTAS', kind: 'store', w: 7.8, d: 5.6, near: { x: 330, z: 1430 }, within: 200,
    greet: 'De todo, menos ganas de cerrar.',
    door: 6.4, counter: { wall: 'w', at: 2.9, off: 1.6, w: 2.4 },
    walls: { n: ['estantes:2.4', 'nevera:1.3', 'estantes:2.4'], w: [1.5, 'estantes:2.4'], e: ['estantes:2'] },
    floor: [['góndola:1.7', 3.9, 2.8, 'e']],
    show: 'grocery', wood: PINE, tone: 0xc8402f, clad: 'plain',
    look: { wall: 0xfbf6ea, dado: 0xc8402f, trim: 0xf0c650, gloss: 0.3, floor: { kind: 'tiles', size: 0.35, tones: [0xe0d8c6, 0xd0c6b0] } },
    front: { joinery: 0xb8b8b2, glass: 'wide', sill: 0.5, clad: { kind: 'brick', color: 0xb5785a }, awning: { kind: 'stripes', over: 'windows', colors: [0xc8402f, 0xfbf6ea] }, sign: { form: 'band', board: 0xa82f22, trim: 0xf0c650, ink: '#ffffff', font: 'hand' }, extras: ['pots'] },
  },
  {
    name: 'MODAS OLÍMPICA', kind: 'clothes', w: 8.2, d: 8.2, near: { x: -60, z: 1450 }, within: 170,
    greet: 'Todo a tu talla. Si no, te cambio la talla.', door: 4.1, counter: { wall: 'e', at: 5.6, off: 1.5, w: 2.4 },
    walls: { n: ['probador', 'probador', 'probador', 'doblado:2.4'], w: ['perchero:2.2', 'zapatos:1.6', 1.2], e: ['perchero:2', 2.4] },
    floor: [['redondo', 3, 3.4, 's'], ['redondo', 5.2, 3.4, 's'], ['mesa ropa', 2.9, 5.7, 's']],
    show: 'fashion', wood: 0xd8d0c4, tone: 0x2a7a8a, clad: 'plain',
    look: { wall: 0xf6f6f2, dado: 0xdfe4e4, trim: 0x2a7a8a, gloss: 0.5, floor: { kind: 'tiles', size: 0.8, tones: [0xdad8d2, 0xd0cec8] } },
    front: { joinery: 0x24282b, glass: 'plate', sill: 0.05, clad: { kind: 'stone', color: 0xd8d4ca }, sign: { form: 'band', board: 0xf4f4f0, trim: 0x2a7a8a, ink: '#1f5a68', font: 'narrow' }, blade: true },
  },
  {
    name: 'PELUQUERÍA LLOPIS', kind: 'barber', w: 5.8, d: 8.4, near: { x: 470, z: 1190 }, within: 200,
    greet: 'Corte, peinado y las últimas noticias del barrio.', door: 0.9, counter: { wall: 'n', at: 2.6, off: 1.6, w: 1.8 },
    walls: { n: ['percha', 0.2, 'productos:1.8', 'lavabo'], e: [1.9, 'tocador', 'tocador', 'cartel'], w: [3, 'secador', 0.4] },
    floor: [['sillón', 4.45, 3.4, 'e'], ['sillón', 4.45, 5.1, 'e']],
    show: 'none', wood: 0xb58a5a, tone: 0xc86a4a, clad: 'plain',
    look: { wall: 0xfaf0e4, dado: 0xd89a7a, trim: 0xffffff, gloss: 0.3, floor: { kind: 'tiles', size: 0.33, tones: [0xeadfd0, 0xc89a7a] } },
    front: { joinery: 0xe8e4dc, glass: 'tall', sill: 0.6, clad: { kind: 'plain', color: 0xf0e0cc }, awning: { kind: 'round', over: 'windows', colors: [0xc86a4a] }, sign: { form: 'band', board: 0x9a4a30, trim: 0xf0e0cc, ink: '#ffffff', font: 'hand' }, extras: ['planters'] },
  },
];
