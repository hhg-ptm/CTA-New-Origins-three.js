import * as THREE from 'three';
import {
  ashlarTexture,
  ceilingTexture,
  cobbleTexture,
  concreteTexture,
  grassTexture,
  plasterTexture,
  roofTileTexture,
  woodFloorTexture,
} from './textures';

/**
 * Superficies compartidas. Cada material de caja se cachea por tipo y por
 * repetición de textura, así que dos muros del mismo tamaño comparten material.
 */
export type Surface =
  | 'plaster'
  | 'facade'
  | 'plasterInner'
  | 'wood'
  | 'concrete'
  | 'ceiling'
  | 'roofTile'
  | 'grass'
  | 'door'
  | 'metal'
  | 'dark';

/**
 * Fase de volúmenes grises: sin texturas, un color neutro por superficie. Se
 * pone a `false` cuando entren los materiales de la muestra gráfica (hito 2).
 */
const GREYBOX = true;
const GREY: Record<string, number> = {
  facade: 0xffffff,
  plaster: 0xbdb7ab,
  plasterInner: 0xd4cfc4,
  wood: 0x9c8a76,
  concrete: 0xaba69c,
  ceiling: 0xd8d4ca,
  roofTile: 0xa98877,
  grass: 0x8b8f78,
  asphalt: 0x77757a,
};

export class Materials {
  /** Suelo: el color va en los vértices, según el pavimento. */
  readonly terrain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  private readonly textures: Record<string, THREE.Texture>;
  private readonly cache = new Map<string, THREE.MeshStandardMaterial>();

  readonly asphalt: THREE.MeshStandardMaterial;
  readonly glass: THREE.MeshStandardMaterial;
  readonly silhouette: THREE.MeshBasicMaterial;
  readonly outline: THREE.LineBasicMaterial;
  readonly ghost: THREE.MeshBasicMaterial;
  private readonly fadeCache = new Map<number, THREE.MeshBasicMaterial>();

  constructor() {
    this.textures = {
      plaster: plasterTexture('#6f695e'),
      facade: ashlarTexture(),
      plasterInner: plasterTexture('#9c9282'),
      wood: woodFloorTexture(),
      concrete: concreteTexture(),
      ceiling: ceilingTexture(),
      roofTile: roofTileTexture(),
      grass: grassTexture(2),
      asphalt: cobbleTexture(),
    };

    this.asphalt = this.build('asphalt', 0.98, 0, 0xffffff, 90, 90);
    this.glass = new THREE.MeshStandardMaterial({
      color: 0xb9d3da,
      roughness: 0.14,
      metalness: 0.05,
      transparent: true,
      opacity: 0.4,
    });
    this.silhouette = new THREE.MeshBasicMaterial({
      color: 0xd9a441,
      transparent: true,
      opacity: 0.5,
      depthTest: false,
      depthWrite: false,
      fog: false,
    });
    this.outline = new THREE.LineBasicMaterial({
      color: 0x22262b,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      fog: false,
    });
    // Caparazón translúcido estilo Project Zomboid: deja ver al personaje real
    // detrás del edificio sin revelar su interior (D17 / ADR-0002).
    this.ghost = new THREE.MeshBasicMaterial({
      color: 0xd9d3c6,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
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

  /** Fachada tintada: mismo mapa claro, distinto color por edificio. */
  plasterTinted(color: number, u = 1, v = 1): THREE.MeshStandardMaterial {
    if (GREYBOX) u = v = 1;
    const key = `tint:${color}:${u.toFixed(2)}:${v.toFixed(2)}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const material = this.build('facade', 0.94, 0, color, u, v);
    this.cache.set(key, material);
    return material;
  }

  /** Material liso cacheado por color y acabado (muebles, telas, electrodomésticos). */
  solid(color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial {
    const key = `solid:${color}:${roughness.toFixed(2)}:${metalness.toFixed(2)}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    this.cache.set(key, material);
    return material;
  }

  surface(kind: Surface, u = 1, v = 1): THREE.MeshStandardMaterial {
    if (GREYBOX) u = v = 1;
    const key = `${kind}:${u.toFixed(2)}:${v.toFixed(2)}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    let material: THREE.MeshStandardMaterial;
    const map = this.textures[kind];
    if (map) {
      material = this.build(kind, 0.92, 0, 0xffffff, u, v);
    } else if (kind === 'metal') {
      material = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.4, metalness: 0.7 });
    } else if (kind === 'door') {
      material = new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.68 });
    } else {
      material = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.9 });
    }
    this.cache.set(key, material);
    return material;
  }

  private build(
    key: string,
    roughness: number,
    metalness: number,
    color: number,
    u: number,
    v: number,
  ): THREE.MeshStandardMaterial {
    if (GREYBOX) {
      return new THREE.MeshStandardMaterial({ color: new THREE.Color(GREY[key]).multiply(new THREE.Color(color)), roughness, metalness });
    }
    const source = this.textures[key];
    const texture = source.clone();
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(u, v);
    texture.needsUpdate = true;
    // La misma textura hace de relieve: juntas y grano reaccionan a la luz.
    return new THREE.MeshStandardMaterial({ map: texture, bumpMap: texture, bumpScale: 0.8, color, roughness, metalness });
  }
}
