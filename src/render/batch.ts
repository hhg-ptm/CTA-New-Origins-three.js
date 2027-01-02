import * as THREE from 'three';

/** Una pieza dentro de un lote. */
export interface Batched {
  readonly page: THREE.BatchedMesh;
  readonly id: number;
  readonly geometry: number;
  /** Lo que ocupa, para saber si entra en cámara. */
  readonly sphere: THREE.Sphere;
  /** Hay que enseñarla, si se ve. */
  on: boolean;
}

interface Page {
  mesh: THREE.BatchedMesh;
  /** Las suyas; también cuelgan de la malla, para que un rayo no mire pieza a pieza toda la ciudad (`strike`). */
  pieces: Batched[];
  /** Lo que ya está ocupado y lo que cabe. */
  vertices: number;
  index: number;
  items: number;
  room: PageSize;
  /** Piezas que siguen haciendo falta. */
  live: number;
  /** Tiene datos que aún no han llegado a la gráfica, y cuántos fotogramas lleva sin recibir ninguno más. */
  due: boolean;
  still: number;
}

/** Fotogramas sin piezas nuevas con los que una hoja se da por hecha. */
const SETTLED = 20;

/** La primera hoja de cada material es esta parte de una entera, la segunda cuatro veces mayor…: hay materiales que apenas se usan. */
const FIRST = 1 / 16;

/** Cuánto cabe en cada hoja entera. Con hojas de sobra nunca hay que volver a subir lo que ya está en la gráfica. */
export interface PageSize {
  vertices: number;
  index: number;
  items: number;
}

/**
 * Muchas mallas quietas del mismo material que se dibujan en una llamada por hoja. Cada pieza se esconde
 * por su cuenta y, si no entra en cámara, no se dibuja.
 */
export class Batch {
  private pieces: Batched[] = [];
  private pages: Page[] = [];
  private readonly pageOf = new Map<THREE.BatchedMesh, Page>();
  /** Huecos que han quedado libres; solo sirven para piezas del mismo tamaño. */
  private readonly free: Batched[] = [];

  /** `slot`: vértices e índices que se reservan a cada pieza, cuando todas miden lo mismo y se van a soltar. */
  constructor(private readonly root: THREE.Object3D, private readonly material: THREE.Material, private readonly size: PageSize, private readonly slot: { vertices: number; index: number } | null = null) {}

  add(geometry: THREE.BufferGeometry): Batched {
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const old = this.free.pop();
    if (old) {
      old.page.setGeometryAt(old.geometry, geometry);
      Object.assign(this.pageOf.get(old.page)!, { due: true, still: 0 });
      old.sphere.copy(geometry.boundingSphere!);
      old.on = true;
      return old;
    }
    const vertices = this.slot?.vertices ?? geometry.getAttribute('position').count;
    const index = this.slot?.index ?? geometry.index!.count;
    let page = this.pages.find((p) => p.vertices + vertices <= p.room.vertices && p.index + index <= p.room.index && p.items < p.room.items);
    if (!page) {
      const part = this.slot ? 1 : Math.min(1, FIRST * 4 ** this.pages.length);
      const room = { vertices: Math.max(vertices, Math.ceil(this.size.vertices * part)), index: Math.max(index, Math.ceil(this.size.index * part)), items: this.size.items };
      const mesh = new THREE.BatchedMesh(room.items, room.vertices, room.index, this.material);
      // De quitar lo que no se ve se encarga `cull`: la criba de Three rehace la matriz de cada pieza en cada fotograma.
      Object.assign(mesh, { frustumCulled: false, perObjectFrustumCulled: false, sortObjects: false });
      mesh.matrixAutoUpdate = false;
      page = { mesh, pieces: [], vertices: 0, index: 0, items: 0, room, live: 0, due: true, still: 0 };
      mesh.userData.pieces = page.pieces;
      this.pages.push(page);
      this.pageOf.set(mesh, page);
      this.root.add(mesh);
    }
    page.vertices += vertices;
    page.index += index;
    page.items += 1;
    page.live += 1;
    page.due = true;
    page.still = 0;
    const at = page.mesh.addGeometry(geometry, vertices, index);
    const piece = { page: page.mesh, id: page.mesh.addInstance(at), geometry: at, sphere: geometry.boundingSphere!.clone(), on: true };
    this.pieces.push(piece);
    page.pieces.push(piece);
    return piece;
  }

  /** Deja solo las piezas que entran en cámara; si no cambia ninguna, dibujar no cuesta nada. */
  cull(frustum: THREE.Frustum): void {
    for (const { page } of this.pieces) page.visible = false;
    for (const piece of this.pieces) {
      const seen = piece.on && frustum.intersectsSphere(piece.sphere);
      if (seen) piece.page.visible = true;
      if (piece.page.getVisibleAt(piece.id) !== seen) piece.page.setVisibleAt(piece.id, seen);
    }
    for (const page of this.pages) {
      page.still += 1;
      if (page.mesh.visible) page.due = false;
    }
  }

  /**
   * Sube a la gráfica una hoja que aún no se ha visto: se enciende sin ninguna pieza a la vista, así que no pinta nada.
   * Si no, la primera vez que se mira al horizonte se sube la ciudad entera de golpe. True si había alguna. Después de `cull`.
   */
  warm(): boolean {
    const page = this.pages.find((p) => p.due && p.still > SETTLED && !p.mesh.visible);
    if (!page) return false;
    page.mesh.visible = true;
    page.due = false;
    return true;
  }

  /** Suelta una pieza. Si todas miden lo mismo, su hueco vuelve a servir; si no, la hoja se tira cuando se queda vacía. */
  drop(piece: Batched): void {
    piece.on = false;
    if (this.slot) {
      this.free.push(piece);
      return;
    }
    const page = this.pages.find((p) => p.mesh === piece.page)!;
    page.live -= 1;
    if (page.live > 0) return;
    this.pages = this.pages.filter((p) => p !== page);
    this.pageOf.delete(page.mesh);
    this.pieces = this.pieces.filter((p) => p.page !== page.mesh);
    page.mesh.removeFromParent();
    page.mesh.dispose();
  }
}

/** Un lote por material y clase de datos. */
export class Batches {
  private readonly all = new Map<string, Batch>();
  private readonly home = new WeakMap<Batched, Batch>();

  constructor(private readonly root: THREE.Object3D, private readonly size: PageSize, private readonly swap: ReadonlyMap<THREE.Material, THREE.Material> = new Map()) {}

  add(geometry: THREE.BufferGeometry, material: THREE.Material): Batched {
    const key = `${material.uuid}:${Object.keys(geometry.attributes).sort().join()}`;
    let batch = this.all.get(key);
    if (!batch) this.all.set(key, batch = new Batch(this.root, this.swap.get(material) ?? material, this.size));
    const piece = batch.add(geometry);
    this.home.set(piece, batch);
    return piece;
  }

  drop(piece: Batched): void {
    this.home.get(piece)?.drop(piece);
  }

  cull(frustum: THREE.Frustum): void {
    for (const batch of this.all.values()) batch.cull(frustum);
  }

  /** Una hoja por llamada. */
  warm(): boolean {
    for (const batch of this.all.values()) if (batch.warm()) return true;
    return false;
  }
}
