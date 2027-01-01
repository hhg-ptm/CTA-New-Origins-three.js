import * as THREE from 'three';

/** Una copa: su malla dice dónde está y de qué especie es; aclarada, se dibuja ella sola. */
export interface Crowned {
  readonly crown: THREE.Mesh;
  readonly faint: boolean;
}

interface Kind {
  leaves: THREE.InstancedMesh;
  /** Las mismas hojas, solo en profundidad. A media distancia ocupan poco y no compensa. */
  mask: THREE.InstancedMesh | null;
}

/** De lejos: una de cada tantas hojas, y lo que crece para que la copa siga igual de tupida. */
const SPARSE = 3;
const GROWN = 1.65;

/** La misma copa con menos hojas y más grandes. Cada hoja son dos triángulos seguidos. */
function sparse(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const whole = source.index ? source.toNonIndexed() : source;
  const total = Math.floor(whole.getAttribute('position').count / 6);
  const kept = Array.from({ length: Math.ceil(total / SPARSE) }, (_, i) => i * SPARSE);
  const out = new THREE.BufferGeometry();
  for (const [name, from] of Object.entries(whole.attributes)) {
    const size = from.itemSize;
    const to = new Float32Array(kept.length * 6 * size);
    kept.forEach((leaf, i) => {
      for (let k = 0; k < size; k += 1) {
        let mid = 0;
        for (let v = 0; v < 6; v += 1) mid += from.getComponent(leaf * 6 + v, k) / 6;
        for (let v = 0; v < 6; v += 1) {
          const value = from.getComponent(leaf * 6 + v, k);
          to[(i * 6 + v) * size + k] = name === 'position' ? mid + (value - mid) * GROWN : value;
        }
      }
    });
    out.setAttribute(name, new THREE.BufferAttribute(to, size));
  }
  return out;
}

/**
 * Las copas de cerca, una llamada por especie. Son cientos de hojas recortadas una encima de otra y cada una se
 * iluminaba entera para acabar tapada: antes se dibuja solo su profundidad, y así se pinta nada más que la hoja
 * que se ve.
 */
export class Canopy {
  readonly root = new THREE.Group();
  private readonly kinds = new Map<string, Kind>();
  private readonly masks = new Map<THREE.Material, THREE.Material>();
  private readonly light = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  private trees: readonly Crowned[] = [];
  private far: readonly Crowned[] = [];
  private stale = false;
  private readonly faint = new Set<Crowned>();

  constructor() {
    this.root.name = 'canopy';
  }

  /** `far`, las de media distancia: con menos hojas y sin sombra. */
  plant(trees: readonly Crowned[], far: readonly Crowned[]): void {
    this.trees = trees;
    this.far = far;
    this.stale = true;
  }

  /** Vuelve a repartirlas si ha cambiado alguna. */
  update(): void {
    if (!this.stale && !this.trees.some((t) => t.faint !== this.faint.has(t))) return;
    this.stale = false;
    this.faint.clear();
    const rows = new Map<string, THREE.Mesh[]>();
    const put = ({ crown }: Crowned, far: boolean): void => {
      const key = `${far ? 'lejos:' : ''}${crown.geometry.uuid}:${(crown.material as THREE.Material).uuid}`;
      const row = rows.get(key);
      if (row) row.push(crown);
      else rows.set(key, [crown]);
    };
    for (const tree of this.trees) {
      if (tree.faint) this.faint.add(tree);
      else put(tree, false);
    }
    for (const tree of this.far) put(tree, true);
    for (const [key, { leaves, mask }] of this.kinds) if (!rows.has(key)) for (const mesh of [leaves, mask]) if (mesh) mesh.visible = false;
    for (const [key, row] of rows) {
      const { leaves, mask } = this.kind(key, row[0]!, row.length);
      row.forEach((crown, i) => leaves.setMatrixAt(i, crown.matrixWorld));
      leaves.instanceMatrix.needsUpdate = true;
      for (const mesh of [leaves, mask]) if (mesh) Object.assign(mesh, { count: row.length, visible: true });
    }
  }

  private kind(key: string, crown: THREE.Mesh, count: number): Kind {
    const old = this.kinds.get(key);
    if (old && old.leaves.instanceMatrix.count >= count) return old;
    if (old) for (const mesh of [old.leaves, old.mask]) {
      mesh?.removeFromParent();
      mesh?.dispose();
    }
    const material = crown.material as THREE.MeshStandardMaterial;
    const room = Math.ceil(count * 1.5);
    const far = key.startsWith('lejos:');
    let geometry = far ? this.light.get(crown.geometry) : crown.geometry;
    if (!geometry) this.light.set(crown.geometry, geometry = sparse(crown.geometry));
    const leaves = new THREE.InstancedMesh(geometry, material, room);
    leaves.castShadow = !far;
    leaves.receiveShadow = true;
    const mask = far ? null : new THREE.InstancedMesh(geometry, this.maskOf(material), room);
    if (mask) {
      mask.instanceMatrix = leaves.instanceMatrix;
      // Antes que nada: también tapa lo que hay detrás.
      mask.renderOrder = -5;
    }
    for (const mesh of [leaves, mask]) if (mesh) {
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      this.root.add(mesh);
    }
    const kind = { leaves, mask };
    this.kinds.set(key, kind);
    return kind;
  }

  private maskOf(leaves: THREE.MeshStandardMaterial): THREE.Material {
    let mask = this.masks.get(leaves);
    if (!mask) {
      // Un pelo más atrás: la hoja de verdad cae en la misma profundidad y tiene que ganar.
      mask = new THREE.MeshBasicMaterial({ map: leaves.map, alphaTest: leaves.alphaTest, side: leaves.side, colorWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
      // Con el mismo balanceo, o no casarían.
      mask.onBeforeCompile = leaves.onBeforeCompile;
      mask.customProgramCacheKey = () => `mask:${leaves.customProgramCacheKey()}`;
      this.masks.set(leaves, mask);
    }
    return mask;
  }
}
