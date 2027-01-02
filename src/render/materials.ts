import * as THREE from 'three';
import { mist } from './mist';
import { Paintwork } from './paintwork';
import { wetness } from './wetness';
import { RIPPLES } from './ripples';
import { spillMaterial, windowMaterial } from './windows';
import { createSurfaces, leafTexture, type LeafKind, type PaintedKind, type Painted, type PaintedSurface } from './textures';

/**
 * Superficies compartidas. Las texturas van a escala real: las UV se dan en
 * metros (ver `bakeMetricUv`), así que un mismo material vale para piezas de
 * cualquier tamaño y todas se pueden fundir en una sola malla.
 */
export type Surface =
  | 'plaster'
  | 'plasterInner'
  | 'granite'
  | 'ashlar'
  | 'rubble'
  | 'wood'
  | 'clayTile'
  | 'concrete'
  | 'roofing'
  | 'kerb'
  | 'ceiling'
  | 'roofTile'
  | 'oldRoof'
  | 'newRoof'
  | 'darkRoof'
  | 'door'
  | 'metal'
  | 'dark'
  | 'mend'
  | 'oldMend'
  | 'sealant'
  | 'tactile';

const SURFACES: Record<Surface, { paint: PaintedKind; color: number; roughness: number; metalness?: number; relief?: number }> = {
  plaster: { paint: 'lime', color: 0xe6dcc6, roughness: 0.95 },
  plasterInner: { paint: 'grain', color: 0xe8dcc2, roughness: 0.95 },
  granite: { paint: 'granite', color: 0xffffff, roughness: 0.88 },
  ashlar: { paint: 'ashlar', color: 0xffffff, roughness: 0.92 },
  rubble: { paint: 'rubble', color: 0xffffff, roughness: 0.95 },
  wood: { paint: 'planks', color: 0xffffff, roughness: 0.62, relief: 0.6 },
  clayTile: { paint: 'clayTile', color: 0xffffff, roughness: 0.66, relief: 0.6 },
  concrete: { paint: 'granite', color: 0xe8e2d6, roughness: 0.92 },
  roofing: { paint: 'granite', color: 0xc3c6c9, roughness: 0.95, relief: 0.5 },
  kerb: { paint: 'kerbstone', color: 0xcdd5df, roughness: 0.9 },
  ceiling: { paint: 'grain', color: 0xe4dccb, roughness: 0.95 },
  roofTile: { paint: 'roof', color: 0x855039, roughness: 0.9 },
  oldRoof: { paint: 'teja', color: 0xfbe6d2, roughness: 0.92 },
  newRoof: { paint: 'teja', color: 0xffe2c4, roughness: 0.9 },
  darkRoof: { paint: 'teja', color: 0xd8cbbc, roughness: 0.94 },
  door: { paint: 'timber', color: 0x7a4a2a, roughness: 0.6, relief: 0.7 },
  metal: { paint: 'grain', color: 0x6d7175, roughness: 0.42, metalness: 0.75, relief: 0.2 },
  dark: { paint: 'grain', color: 0x24262a, roughness: 0.9 },
  mend: { paint: 'tar', color: 0x969597, roughness: 0.93 },
  oldMend: { paint: 'tar', color: 0xbab7b3, roughness: 0.95 },
  sealant: { paint: 'tar', color: 0x5c5c5e, roughness: 0.6 },
  tactile: { paint: 'buttons', color: 0xc4a294, roughness: 0.9 },
};

/** Tonos de fachada que son de ladrillo visto y no de enfoscado. */
const BRICKS: ReadonlySet<number> = new Set([0x9a6450, 0xa87560, 0xb08a6e, 0xb79b76, 0xa36c50, 0xb4623f, 0x8e5a45]);

/**
 * Cubiertas planas, por el color que tienen en la ortofoto: chapa y lámina claras, gravas, telas asfálticas,
 * rasillas y, al final, las chapas verde y azul. El orden es el de `tools/build_ciudad.mjs`.
 */
export const FLAT_ROOFS: readonly { color: number; tile?: boolean }[] = [
  { color: 0xf4f3ee }, { color: 0xd3d1ca }, { color: 0xb3afa8 }, { color: 0x858281 }, { color: 0x63626a }, { color: 0xc9b6a4 }, { color: 0xa89787 },
  { color: 0xe0a08c, tile: true }, { color: 0xe3bca4, tile: true }, { color: 0xb08c80, tile: true }, { color: 0x83a07f }, { color: 0x7f9fbd },
];

/** Segundos de viento, compartidos por toda la vegetación. */
export const wind = { value: 0 };

export class Materials {
  private readonly painted: Partial<Record<PaintedKind, PaintedSurface>>;
  private readonly cache = new Map<string, THREE.MeshStandardMaterial>();

  /** Material común de las mallas fundidas. */
  readonly paintwork: Paintwork;
  readonly glass: THREE.MeshStandardMaterial;
  /** Luna de escaparate: casi todo se ve a través. */
  readonly pane: THREE.MeshStandardMaterial;
  readonly silhouette: THREE.MeshBasicMaterial;
  readonly outline: THREE.LineBasicMaterial;
  /** Visillos: de noche dejan pasar la luz de dentro. */
  readonly curtain: THREE.MeshStandardMaterial;
  /** Ventanas de los edificios en los que no se entra, con su habitación dibujada detrás. */
  readonly window = windowMaterial();
  /** Luz de los escaparates en la acera. */
  readonly spill = spillMaterial();
  private readonly fadeCache = new Map<number, THREE.MeshBasicMaterial>();

  constructor(private readonly pixels?: Painted) {
    this.painted = createSurfaces(pixels);
    this.paintwork = new Paintwork(this.painted);
    this.glass = new THREE.MeshStandardMaterial({
      color: 0x8fa9b0,
      roughness: 0.08,
      metalness: 0.25,
      transparent: true,
      opacity: 0.42,
      envMapIntensity: 2.4,
    });
    this.pane = new THREE.MeshStandardMaterial({ color: 0x9fb8c0, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.6 });
    this.curtain = this.make('cloth', 0xe9dfca, 0.95);
    this.curtain.side = THREE.DoubleSide;
    this.curtain.emissive.set(0xffa64d);
    this.curtain.emissiveIntensity = 0;
    this.paintwork.exclude(this.curtain);
    // Se pinta solo donde algo tapa a la persona. Va después de la ciudad y antes que ella (renderOrder):
    // así ni su cuerpo ni quien pasa por delante cuentan como estorbo. A cuadros, para que se
    // adivine lo que hay delante.
    this.silhouette = new THREE.MeshBasicMaterial({ color: 0xe3b765, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false, toneMapped: false });
    this.silhouette.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'void main() {\nif (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) > 0.5) discard;');
    };
    this.outline = new THREE.LineBasicMaterial({
      color: 0x22262b,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      fog: false,
    });
  }

  /** Material translúcido para edificios que tapan al jugador, con el tinte de su fachada. */
  fadeShell(color: number): THREE.MeshBasicMaterial {
    const cached = this.fadeCache.get(color);
    if (cached) return cached;
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.fadeCache.set(color, material);
    return material;
  }

  /** Muro exterior de ese color, con humedad en la base y manchas grandes: enfoscado de cal o, en los tonos rojizos de los bloques, ladrillo. */
  plasterTinted(color: number): THREE.MeshStandardMaterial {
    if (BRICKS.has(color)) return this.cached(`brick:${color}`, () => this.damp(this.make('brick', new THREE.Color(color).multiplyScalar(1.7).getHex(), 0.93), 'brick', 0.72));
    return this.cached(`lime:${color}`, () => this.damp(this.make('lime', color, 0.95), 'lime', 0.87));
  }

  /** Fábrica de bloque de hormigón de cara partida. */
  block(color: number): THREE.MeshStandardMaterial {
    return this.cached(`block:${color}`, () => this.make('block', color, 0.95));
  }

  /** Paramento interior pintado. */
  innerWall(color: number): THREE.MeshStandardMaterial {
    return this.cached(`inner:${color}`, () => this.make('grain', color, 0.94));
  }

  /** Color propio con grano suave (muebles, metales, plásticos). */
  solid(color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial {
    return this.cached(`solid:${color}:${roughness.toFixed(2)}:${metalness.toFixed(2)}`, () =>
      this.make('grain', color, roughness, metalness, 0.4));
  }

  /** Pintura de la calzada, gastada. */
  marking(color: number): THREE.MeshStandardMaterial {
    return this.cached(`marking:${color}`, () => this.make('marking', color, 0.78));
  }

  timber(color: number, roughness = 0.62): THREE.MeshStandardMaterial {
    return this.cached(`timber:${color}:${roughness}`, () => this.make('timber', color, roughness, 0, 0.6));
  }

  cloth(color: number): THREE.MeshStandardMaterial {
    return this.cached(`cloth:${color}`, () => this.make('cloth', color, 0.96));
  }

  /** Suelo de una vivienda, del color que elija su dueño. */
  flooring(kind: 'wood' | 'clay' | 'tile' | 'stone' | 'polished' | 'carpet', color: number): THREE.MeshStandardMaterial {
    if (kind === 'carpet') return this.cloth(color);
    const [paint, roughness, relief] = ({ wood: ['planks', 0.5, 0.6], clay: ['clayTile', 0.45, 0.6], tile: ['slabs', 0.38, 0.3], stone: ['granite', 0.28, 0.15], polished: ['slabs', 0.16, 0.12] } as const)[kind];
    return this.cached(`floor:${kind}:${color}`, () => {
      const made = this.make(paint, color, roughness, 0, relief);
      // La losa pintada es ocre: se le quita su color para que salga el pedido, también el blanco.
      if (paint === 'slabs') made.color.setRGB(made.color.r / 0.53, made.color.g / 0.46, made.color.b / 0.36);
      return made;
    });
  }

  surface(kind: Surface): THREE.MeshStandardMaterial {
    return this.cached(kind, () => {
      const s = SURFACES[kind];
      const material = this.make(s.paint, s.color, s.roughness, s.metalness, s.relief);
      if (s.paint === 'teja') return this.damp(material, 'teja', 0.87);
      return kind === 'rubble' || kind === 'ashlar' ? this.damp(material, kind, 0.52) : material;
    });
  }

  /** Azotea o cubierta plana del color que tiene en la ortofoto. */
  flatRoof(top: number): THREE.MeshStandardMaterial {
    const { color, tile } = FLAT_ROOFS[top] ?? FLAT_ROOFS[2]!;
    return this.cached(`flat:${top}`, () => (tile ? this.make('clayTile', color, 0.72, 0, 0.6) : this.make('granite', color, 0.95, 0, 0.5)));
  }

  /** Tejas instanciadas: el color lo pone cada una. */
  roofTiles(): THREE.MeshStandardMaterial {
    return this.cached('tiles', () => {
      const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, side: THREE.DoubleSide });
      const source = this.painted.roof;
      if (source) material.map = source.map;
      return material;
    });
  }

  /** Suelta el suelo de un trozo que ya no se usa. */
  dropTerrain(material: THREE.MeshStandardMaterial): void {
    (material.userData.mask as THREE.Texture | undefined)?.dispose();
    material.dispose();
  }

  /** Follaje recortado que se mece con el viento. */
  foliage(kind: LeafKind, color = 0xffffff): THREE.MeshStandardMaterial {
    return this.cached(`leaf:${kind}:${color}`, () => {
      const material = new THREE.MeshStandardMaterial({
        map: leafTexture(kind, this.pixels),
        color,
        roughness: 0.85,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
      });
      // Los dibujos en claro se tiñen con el color de cada especie, que al multiplicarse oscurece.
      if (kind === 'leaf' || kind === 'fine' || kind === 'fan') material.color.multiplyScalar(1.55);
      swaying(material, kind === 'grass' ? 0.1 : 0.05);
      return material;
    });
  }

  /** Copa que deja ver al jugador: el mismo dibujo, casi transparente. */
  faded(source: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    return this.cached(`faded:${source.uuid}`, () => {
      const material = source.clone();
      material.onBeforeCompile = source.onBeforeCompile;
      material.customProgramCacheKey = source.customProgramCacheKey;
      material.transparent = true;
      // Sin esto se dibuja dos veces, por detrás y por delante, y se compila otras tantas en plena calle.
      material.forceSinglePass = true;
      // Las hojas se superponen por decenas: cada capa ha de tapar muy poco.
      material.opacity = 0.06;
      material.alphaTest = 0.022;
      material.depthWrite = false;
      return material;
    });
  }

  /** Suelo: mezcla solerías, adoquín y tierra según la máscara del chunk. */
  terrain(mask: THREE.Texture, origin: THREE.Vector2, size: number, lawn = false): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    const layers = [this.painted.slabs, this.painted.paving, this.painted.setts, this.painted.soil];
    if (layers.some((l) => !l)) return material;
    material.userData.mask = mask;
    material.customProgramCacheKey = () => 'terrain';
    material.onBeforeCompile = (shader) => {
      mist(shader);
      Object.assign(shader.uniforms, wetness);
      shader.uniforms.uMask = { value: mask };
      shader.uniforms.uChunk = { value: new THREE.Vector3(origin.x, origin.y, size) };
      shader.uniforms.uMaps = { value: layers.map((l) => l!.map) };
      shader.uniforms.uNormals = { value: layers.map((l) => l!.normalMap) };
      shader.uniforms.uTiles = { value: layers.map((l) => l!.tile) };
      shader.uniforms.uLawn = { value: lawn ? 1 : 0 };
      shader.uniforms.uKerb = { value: this.painted.granite!.map };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGround;\nvarying vec3 vUpward;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz;\nvUpward = normal;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vGround;
varying vec3 vUpward;
uniform sampler2D uMask;
uniform sampler2D uKerb;
uniform vec3 uChunk;
uniform float uLawn;
uniform sampler2D uMaps[4];
uniform sampler2D uNormals[4];
uniform float uTiles[4];
vec4 groundWeights;
vec2 groundDx;
vec2 groundDy;
/** Lectura a \`k\` repeticiones por metro que se puede saltar: dentro de un \`if\`, la gráfica no sabría qué tamaño de dibujo toca. */
#define LAY(sheet, k) textureGrad(sheet, vGround.xz * (k), groundDx * (k), groundDy * (k))
#define LAY_ACROSS(sheet, k) textureGrad(sheet, vGround.zx * (k), groundDx.yx * (k), groundDy.yx * (k))
#define LAY_TILE(sheet, m) textureGrad(sheet, vGround.xz / (m), groundDx / (m), groundDy / (m))
uniform float uWet;
uniform float uRain;
uniform float uRainClock;
uniform vec3 uPondSky;
float pond = 0.0;
float soaked = 0.0;
${RIPPLES}
/** Cuarcita: vetas, manchas de óxido y alguna grieta. */
vec3 quartz(vec2 p) {
  p.y += p.x * 0.35;
  float vein = lattice(p * vec2(0.9, 2.6)) * 0.45 + lattice(p * vec2(3.1, 6.7) + 9.0) * 0.3 + texture2D(uKerb, p * 0.6).g * 0.4;
  vec3 rock = mix(vec3(0.17, 0.15, 0.12), vec3(0.5, 0.45, 0.37), vein);
  rock = mix(rock, vec3(0.42, 0.26, 0.16), smoothstep(0.62, 0.9, lattice(p * 0.7 + 4.0)) * 0.45);
  return rock * (1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.03, abs(lattice(p * vec2(0.6, 1.9) + 21.0) - 0.5))) * smoothstep(0.4, 0.7, lattice(p * 0.9 + 3.0)));
}`)
        .replace('#include <map_fragment>', `
groundDx = dFdx(vGround.xz);
groundDy = dFdy(vGround.xz);
vec4 mask = texture2D(uMask, (vGround.xz - uChunk.xy) / uChunk.z);
float kerb = smoothstep(0.35, 0.65, mask.a);
// Dos canales a la vez son otros pavimentos: rojo y azul, asfalto; rojo y verde, la solería del paseo.
float tar = smoothstep(0.3, 0.7, min(mask.r, mask.b));
float mask3 = smoothstep(0.55, 0.9, min(min(mask.r, mask.g), mask.b));
// Umbral alto: en la junta entre losas y acera ambos canales pasan por la mitad.
float wavy = smoothstep(0.55, 0.9, min(mask.r, mask.g)) * (1.0 - tar);
// Verde y azul, campo: pasto seco con rodales verdes.
float wild = smoothstep(0.55, 0.9, min(mask.g, mask.b)) * (1.0 - tar);
mask.rgb *= 1.0 - max(max(tar, wavy), wild);
// El borde entre pavimentos se rompe un poco para que no parezca recortado.
vec3 frayed = step(0.02, mask.rgb) * step(mask.rgb, vec3(0.98));
float rough = frayed == vec3(0.0) ? 0.45 : LAY(uMaps[3], 0.37).g;
vec3 hard = smoothstep(0.3, 0.7, mask.rgb + (rough - 0.45) * 0.35 * frayed);
groundWeights = vec4(hard, max(0.0, 1.0 - hard.r - hard.g - hard.b));
// El relieve del asfalto es el de la tierra, fina.
// En ciudad la tierra no asoma por las juntas entre pavimentos.
groundWeights.w *= mix(1.0, smoothstep(0.3, 0.8, groundWeights.w), uLawn);
float plainGround = smoothstep(0.55, 0.95, groundWeights.w) * (1.0 - max(tar, wavy));
groundWeights /= max(0.001, dot(groundWeights, vec4(1.0)));
// Casi todo el suelo es de un solo pavimento: lo que no pesa no se lee.
vec3 ground = vec3(0.0);
if (groundWeights.x > 0.0) ground += LAY_TILE(uMaps[0], uTiles[0]).rgb * groundWeights.x;
if (groundWeights.y > 0.0) ground += LAY_TILE(uMaps[1], uTiles[1]).rgb * groundWeights.y;
if (groundWeights.z > 0.0) ground += LAY_TILE(uMaps[2], uTiles[2]).rgb * groundWeights.z;
if (groundWeights.w > 0.0) ground += LAY_TILE(uMaps[3], uTiles[3]).rgb * groundWeights.w;
// Sin pavimento debajo, el canal del bordillo marca albero: tierra pisada y clara.
float sand = kerb * smoothstep(0.55, 0.95, plainGround);
kerb -= sand;
// Césped regado en los jardines.
float turf = uLawn * plainGround * (1.0 - wild);
float blade = turf > 0.0 || wild > 0.01 ? LAY(uMaps[3], 0.61).g : 0.0;
if (turf > 0.0) {
ground = mix(ground, mix(vec3(0.075, 0.14, 0.035), vec3(0.2, 0.3, 0.075), blade), turf * 0.85);
// Calvas y trébol: ningún césped es de un solo verde.
float tired = smoothstep(0.42, 0.7, LAY_ACROSS(uKerb, 0.057).g * 0.6 + LAY(uMaps[3], 0.113).g * 0.55);
ground = mix(ground, mix(vec3(0.17, 0.17, 0.06), vec3(0.3, 0.27, 0.12), blade), turf * tired * 0.55);
}
if (wild > 0.01) {
  float herb = smoothstep(0.35, 0.65, LAY(uKerb, 0.031).g * 0.55 + LAY_ACROSS(uMaps[3], 0.083).g * 0.5);
  vec3 straw = mix(vec3(0.3, 0.23, 0.12), vec3(0.46, 0.38, 0.2), blade);
  ground = mix(ground, mix(straw, mix(vec3(0.12, 0.14, 0.05), vec3(0.24, 0.26, 0.1), blade), herb * 0.8), wild * 0.82);
}
// Donde el campo se empina aflora la roca.
float crag = wild > 0.0 ? wild * smoothstep(0.88, 0.74, normalize(vUpward).y + (LAY(uKerb, 0.19).g - 0.5) * 0.16) : 0.0;
if (crag > 0.01) {
  vec3 lean = abs(normalize(vUpward));
  ground = mix(ground, mix(quartz(vGround.zy), quartz(vGround.xy + 31.0), smoothstep(0.35, 0.65, lean.z / max(lean.x + lean.z, 0.001))), crag);
}
if (tar > 0.01) {
  float speck = LAY(uKerb, 0.71).g;
  float worn = LAY_ACROSS(uKerb, 0.037).g;
  vec3 deck = vec3(0.2, 0.2, 0.199) * (0.55 + speck * 0.75) * (0.8 + worn * 0.45);
  if (mask3 < 0.99) {
    // Rodadas claras, manchas de aceite y grietas a trechos.
    vec2 g = vGround.xz;
    float sharp = clamp(1.0 - max(fwidth(g.x), fwidth(g.y)) * 14.0, 0.0, 1.0);
    float bed = lattice(g * 0.16) * 0.6 + lattice(g * 0.43 + 7.3) * 0.4;
    deck *= 0.84 + bed * 0.34;
    deck *= 1.0 - 0.3 * smoothstep(0.7, 0.86, lattice(g * 0.62 + 31.0)) * smoothstep(0.35, 0.8, lattice(g * 2.7));
    float path = lattice(g * 0.34 + 3.0) + lattice(g * 1.3 + 11.0) * 0.45 + lattice(g * 5.1) * 0.1;
    float split = (1.0 - smoothstep(0.004, 0.013 + 0.02 * (1.0 - sharp), abs(path - 0.78))) * smoothstep(0.52, 0.66, lattice(g * 0.075 + 19.0));
    deck *= 1.0 - split * 0.5 * sharp;
  }
  if (mask3 > 0.01) {
    // Adoquín gris de hormigón, a rompejunta.
    vec2 lay = vGround.xz / vec2(0.2, 0.1);
    lay.x += step(1.0, mod(lay.y, 2.0)) * 0.5;
    vec2 gap = abs(fract(lay) - 0.5);
    vec2 blur = fwidth(vGround.xz / vec2(0.2, 0.1));
    float seam = smoothstep(0.42, 0.5, max(gap.x + 0.03, gap.y)) * clamp(1.0 - max(blur.x, blur.y), 0.0, 1.0);
    vec3 block = vec3(0.3, 0.305, 0.31) * (0.8 + texture2D(uKerb, floor(lay) * 0.173).g * 0.4) * (0.9 + worn * 0.2);
    deck = mix(deck, block * (1.0 - seam * 0.4), mask3);
  }
  ground = mix(ground, deck, tar);
}
if (wavy > 0.01) {
  // Bandas onduladas cruzadas al paseo, que corre de NNE a SSO.
  vec2 lie = vec2(dot(vGround.xz, vec2(0.883, 0.469)), dot(vGround.xz, vec2(-0.469, 0.883)));
  float wave = sin((lie.y + sin(lie.x * 1.25) * 0.55) * 1.75);
  float red = smoothstep(-0.05, 0.05, wave + 0.12);
  vec2 tile = abs(fract(lie * 4.0) - 0.5);
  vec2 fine = fwidth(lie * 4.0);
  float joint = (1.0 - smoothstep(0.0, 0.05 + max(fine.x, fine.y), 0.5 - max(tile.x, tile.y))) * clamp(1.0 - max(fine.x, fine.y) * 1.6, 0.0, 1.0);
  float shade = 0.82 + texture2D(uKerb, floor(lie * 4.0) * 0.137).g * 0.3;
  vec3 deck = mix(vec3(0.5, 0.45, 0.385), vec3(0.3, 0.145, 0.11), red) * shade * (1.0 - joint * 0.38);
  ground = mix(ground, deck, wavy);
}
if (kerb != 0.0) ground = mix(ground, LAY(uKerb, 0.5).rgb * vec3(0.72, 0.77, 0.84), kerb);
if (sand > 0.0) {
  float grit = dot(LAY(uMaps[3], 0.9).rgb, vec3(0.33)) + LAY_ACROSS(uKerb, 0.23).g;
  ground = mix(ground, vec3(0.56, 0.45, 0.3) * (0.72 + grit * 0.4), sand);
}
// Manchas grandes: evitan que se note la repetición.
float macro = texture2D(uKerb, vGround.xz * 0.043).g * 0.6 + texture2D(uMaps[3], vGround.zx * 0.021).g * 0.6;
ground *= 0.72 + macro * 0.5;
float firm = clamp(groundWeights.x + groundWeights.y + groundWeights.z, 0.0, 1.0) * (1.0 - tar);
if (firm > 0.5) {
  // Chicles pisados y goterones, de cerca.
  vec2 spot = vGround.xz * 2.6;
  vec2 cell = floor(spot);
  float luck = die2(cell);
  float near = clamp(1.0 - max(fwidth(spot.x), fwidth(spot.y)) * 7.0, 0.0, 1.0);
  float blot = 1.0 - smoothstep(0.035, 0.06, length(fract(spot) - 0.2 - 0.6 * vec2(die2(cell + 3.0), die2(cell + 8.0))));
  ground *= 1.0 - blot * step(0.72, luck) * 0.42 * near * firm;
}
if (uWet > 0.001) {
  float hold = max(tar, firm);
  soaked = uWet * mix(0.55, 1.0, hold);
  float dip = lattice(vGround.xz * 0.27 + 5.0) * 0.62 + lattice(vGround.xz * 0.9) * 0.28 + lattice(vGround.xz * 3.3) * 0.1;
  float brim = mix(0.95 - uWet * 0.28, 0.95 - uWet * 0.33, tar);
  pond = smoothstep(brim, brim + 0.05, dip) * smoothstep(0.975, 0.995, normalize(vUpward).y) * hold * (1.0 - kerb);
  ground *= 1.0 - soaked * 0.38;
  ground = mix(ground, ground * 0.5, pond);
}
diffuseColor.rgb *= ground;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, 0.42, soaked * 0.85), 0.045, pond);')
        .replace('#include <emissivemap_fragment>', `
if (soaked > 0.0) {
  // El cielo en los charcos, partido por nubes y por las ondas de las gotas.
  vec3 gaze = normalize(vGround - cameraPosition);
  float skim = pow(1.0 - clamp(-gaze.y, 0.0, 1.0), 2.0);
  vec3 back = (vec4(reflect(gaze, normalize((vec4(normal, 0.0) * viewMatrix).xyz)), 0.0)).xyz;
  float haze = 0.72 + 0.4 * lattice(back.xz / max(back.y, 0.2) * 3.1 + vGround.xz * 0.11 + 40.0);
  totalEmissiveRadiance += uPondSky * haze * (pond * (0.17 + 0.6 * skim) + (soaked - pond * soaked) * 0.035);
}`)
        .replace('#include <normal_fragment_maps>', `
vec3 bumps = vec3(0.0);
if (groundWeights.x > 0.0) bumps += LAY_TILE(uNormals[0], uTiles[0]).xyz * groundWeights.x;
if (groundWeights.y > 0.0) bumps += LAY_TILE(uNormals[1], uTiles[1]).xyz * groundWeights.y;
if (groundWeights.z > 0.0) bumps += LAY_TILE(uNormals[2], uTiles[2]).xyz * groundWeights.z;
if (groundWeights.w > 0.0) bumps += LAY_TILE(uNormals[3], uTiles[3]).xyz * groundWeights.w;
bumps = bumps * 2.0 - 1.0;
normal = normalize((viewMatrix * vec4(normalize(normalize(vUpward) + vec3(bumps.x, 0.0, bumps.y) * (1.0 - kerb) * (1.0 - sand * 0.7) * (1.0 - 0.75 * max(tar, wavy)) * (1.0 - pond)), 0.0)).xyz);
if (crag > 0.05) normal = normalize(mix(normal, normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), 0.65 * crag));
if (pond > 0.01 && uRain > 0.01) {
  vec2 ring = drops(vGround.xz, uRainClock) * uRain * pond * 0.16;
  normal = normalize(normal + (viewMatrix * vec4(ring.x, 0.0, ring.y, 0.0)).xyz);
}`);
    };
    return material;
  }

  private cached(key: string, build: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    let material = this.cache.get(key);
    if (!material) {
      material = build();
      this.cache.set(key, material);
    }
    return material;
  }

  /** Muro exterior: con humedad y manchas. */
  private damp(material: THREE.MeshStandardMaterial, kind: PaintedKind, mean: number): THREE.MeshStandardMaterial {
    this.paintwork.enrol(material, kind, true);
    return weathered(material, mean);
  }

  private make(paint: PaintedKind, color: number, roughness: number, metalness = 0, relief = 1): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    material.userData.metric = true;
    material.userData.surface = metalness > 0.3 ? 'metal' : paint;
    const source = this.painted[paint];
    if (!source) return material;
    material.map = scaled(source.map, source.tile);
    material.normalMap = scaled(source.normalMap, source.tile);
    material.normalScale.setScalar(relief);
    this.paintwork.enrol(material, paint);
    return material;
  }
}

/** Copia que comparte imagen y pasa las UV de metros a repeticiones. */
const scaledCache = new WeakMap<THREE.Texture, THREE.Texture>();
function scaled(texture: THREE.Texture, tile: number): THREE.Texture {
  let copy = scaledCache.get(texture);
  if (!copy) {
    copy = texture.clone();
    copy.repeat.set(1 / tile, 1 / tile);
    copy.needsUpdate = true;
    scaledCache.set(texture, copy);
  }
  return copy;
}

/** Suciedad que sube del suelo y variación a gran escala, para muros exteriores. */
function weathered(material: THREE.MeshStandardMaterial, mean: number): THREE.MeshStandardMaterial {
  if (!material.map) return material;
  material.customProgramCacheKey = () => `weathered:${mean}`;
  material.onBeforeCompile = (shader) => {
    mist(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMetres;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMetres = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMetres;')
      .replace('#include <map_fragment>', `#include <map_fragment>
float large = texture2D(map, vMetres * 0.061 + 0.37).g;
float drip = texture2D(map, vec2(vMetres.x * 0.23, vMetres.y * 0.03)).g;
large = large / ${mean.toFixed(2)} - 1.0;
drip = drip / ${mean.toFixed(2)} - 1.0;
diffuseColor.rgb *= clamp(1.0 + large * 0.8 + drip * 0.35, 0.72, 1.15);
float damp = smoothstep(1.1, 0.0, vMetres.y + large * 3.0);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.74, 0.67, 0.56), damp * 0.55);`);
  };
  return material;
}

function swaying(material: THREE.MeshStandardMaterial, amount: number): void {
  material.customProgramCacheKey = () => `sway:${amount}`;
  material.onBeforeCompile = (shader) => {
    mist(shader);
    shader.uniforms.uWind = wind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;\nvarying vec3 vOwn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 rootAt = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#ifdef USE_INSTANCING
rootAt = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif
// Cada planta tira un poco a su tono: unas más amarillas, otras más oscuras, y las copas grandes con manchas.
vec2 dice = fract(sin(vec2(dot(rootAt.xz, vec2(12.9898, 78.233)), dot(rootAt.xz, vec2(39.346, 11.135)))) * 43758.5453);
// Lo fundido con su trozo no tiene sitio propio: cambia despacio de una mata a la siguiente.
if (dot(rootAt.xz, rootAt.xz) < 0.01) dice = 0.5 + 0.5 * sin(vec2(transformed.x * 0.8 + transformed.z * 0.3, transformed.z * 0.7 - transformed.x * 0.4));
float patchy = sin(transformed.x * 1.3 + dice.x * 40.0) * sin(transformed.z * 1.1 + transformed.y * 0.9 + dice.y * 40.0);
vOwn = mix(vec3(0.86, 0.93, 0.9), vec3(1.16, 1.07, 0.84), dice.x) * (0.9 + 0.2 * dice.y) * (1.0 + 0.07 * patchy);
float gust = sin(uWind * 1.3 + rootAt.x * 0.35 + rootAt.z * 0.22) * 0.6 + sin(uWind * 2.9 + position.x * 2.3 + position.z * 1.7 + rootAt.x) * 0.4;
float lever = clamp(uv.y, 0.0, 1.0);
transformed.x += gust * lever * ${amount.toFixed(3)};
transformed.z += gust * lever * ${(amount * 0.6).toFixed(3)};`);
    // La normal sale de la copa, no de la cara de la hoja: así medio árbol no queda negro.
    Object.assign(shader.uniforms, { uWet: wetness.uWet });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWet;\nvarying vec3 vOwn;')
      // Mojada, la hoja oscurece y brilla un poco.
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vOwn * (1.0 - 0.2 * uWet);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= 1.0 - 0.4 * uWet;')
      .replace(
        '#include <normal_fragment_begin>',
        'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
      );
  };
}

const position = new THREE.Vector3();
const normal = new THREE.Vector3();
const toRoot = new THREE.Matrix4();
const normalMatrix = new THREE.Matrix3();

/**
 * Da a cada malla con material métrico unas UV en metros según la cara: las
 * piezas contiguas de un mismo objeto comparten dibujo sin costuras ni estirones.
 */
export function bakeMetricUv(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || node instanceof THREE.InstancedMesh) return;
    if (!(node.material as THREE.Material).userData?.metric || node.geometry.userData.metric) return;
    const geometry = node.geometry as THREE.BufferGeometry;
    toRoot.multiplyMatrices(inverse, node.matrixWorld);
    normalMatrix.getNormalMatrix(toRoot);
    const p = geometry.getAttribute('position');
    const n = geometry.getAttribute('normal');
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i += 1) {
      position.fromBufferAttribute(p, i).applyMatrix4(toRoot);
      normal.fromBufferAttribute(n, i).applyMatrix3(normalMatrix);
      const ax = Math.abs(normal.x);
      const ay = Math.abs(normal.y);
      const az = Math.abs(normal.z);
      const flat = ay > ax && ay > az;
      uv[i * 2] = flat || az >= ax ? position.x : position.z;
      uv[i * 2 + 1] = flat ? position.z : position.y;
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    // Un objeto nuevo: las copias de una misma plantilla comparten `userData`, y marcar una las dejaba a todas sin medir.
    geometry.userData = { ...geometry.userData, metric: true };
  });
}
