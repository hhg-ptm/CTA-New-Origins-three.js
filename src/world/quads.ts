import * as THREE from 'three';
import { WINDOW, type WindowKind } from '../render/windows';

interface Sheet {
  position: number[];
  normal: number[];
  index: number[];
  /** Metros dentro del hueco, y [ancho, alto, semilla, clase] de su habitación. */
  uv: number[];
  room: number[];
}

/**
 * Cajas sueltas acumuladas por material. Una fachada de ocho plantas son miles
 * de piezas: hacer una malla de cada una y fundirlas después tardaba demasiado.
 */
/** Los dos triángulos de las cuatro últimas esquinas. */
function close({ position, index }: Sheet): void {
  const first = position.length / 3 - 4;
  index.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

export class Quads {
  private readonly sheets = new Map<THREE.Material, Sheet>();
  private readonly leafy = new Set<THREE.Material>();
  private origin = { x: 0, z: 0 };
  private along = { x: 1, z: 0 };
  private out = { x: 0, z: 1 };

  /** Sistema local: `x` a lo largo de `along`, `z` hacia `out`. */
  frame(origin: { x: number; z: number }, along: { x: number; z: number }, out: { x: number; z: number }): this {
    this.origin = origin;
    this.along = along;
    this.out = out;
    return this;
  }

  private sheet(material: THREE.Material): Sheet {
    let sheet = this.sheets.get(material);
    if (!sheet) this.sheets.set(material, sheet = { position: [], normal: [], index: [], uv: [], room: [] });
    return sheet;
  }

  private face(material: THREE.Material, corners: readonly (readonly [number, number, number])[], n: readonly [number, number, number]): void {
    const sheet = this.sheet(material);
    for (let i = 0; i < corners.length; i += 1) {
      const c = corners[i]!;
      this.corner(sheet, c[0], c[1], c[2], n[0], n[1], n[2]);
    }
    close(sheet);
  }

  /** Una esquina y hacia dónde mira. Suelta y no en listas: al montar la ciudad son millones. */
  private corner({ position, normal }: Sheet, x: number, y: number, z: number, nx: number, ny: number, nz: number): void {
    const { origin, along, out } = this;
    position.push(origin.x + along.x * x + out.x * z, y, origin.z + along.z * x + out.z * z);
    normal.push(along.x * nx + out.x * nz, ny, along.z * nx + out.z * nz);
  }

  /**
   * Caja de `x0` a `x1`, `y0` a `y1`, pegada al muro y con `depth` de vuelo desde `back`.
   * Con `back` negativo la pieza va exenta sobre el muro: ocupa de `back` a `depth`.
   * La cara trasera solo falta donde la tapa el muro o en hierros demasiado finos para verla.
   */
  box(material: THREE.Material, x0: number, x1: number, y0: number, y1: number, depth: number, back = 0): void {
    const sheet = this.sheet(material);
    const z = back < 0 ? depth : back + depth;
    if (back < 0 || (back > 0 && depth >= 0.05)) {
      this.corner(sheet, x1, y0, back, 0, 0, -1); this.corner(sheet, x0, y0, back, 0, 0, -1);
      this.corner(sheet, x0, y1, back, 0, 0, -1); this.corner(sheet, x1, y1, back, 0, 0, -1);
      close(sheet);
    }
    this.corner(sheet, x0, y0, z, 0, 0, 1); this.corner(sheet, x1, y0, z, 0, 0, 1);
    this.corner(sheet, x1, y1, z, 0, 0, 1); this.corner(sheet, x0, y1, z, 0, 0, 1);
    close(sheet);
    this.corner(sheet, x0, y1, z, 0, 1, 0); this.corner(sheet, x1, y1, z, 0, 1, 0);
    this.corner(sheet, x1, y1, back, 0, 1, 0); this.corner(sheet, x0, y1, back, 0, 1, 0);
    close(sheet);
    this.corner(sheet, x0, y0, back, 0, -1, 0); this.corner(sheet, x1, y0, back, 0, -1, 0);
    this.corner(sheet, x1, y0, z, 0, -1, 0); this.corner(sheet, x0, y0, z, 0, -1, 0);
    close(sheet);
    this.corner(sheet, x1, y0, z, 1, 0, 0); this.corner(sheet, x1, y0, back, 1, 0, 0);
    this.corner(sheet, x1, y1, back, 1, 0, 0); this.corner(sheet, x1, y1, z, 1, 0, 0);
    close(sheet);
    this.corner(sheet, x0, y0, back, -1, 0, 0); this.corner(sheet, x0, y0, z, -1, 0, 0);
    this.corner(sheet, x0, y1, z, -1, 0, 0); this.corner(sheet, x0, y1, back, -1, 0, 0);
    close(sheet);
  }

  /** Pieza pegada al muro con la base a nivel y el canto de arriba inclinado, de `t0` a `t1`. */
  slope(material: THREE.Material, x0: number, x1: number, y0: number, t0: number, t1: number, depth: number): void {
    this.face(material, [[x0, y0, depth], [x1, y0, depth], [x1, t1, depth], [x0, t0, depth]], [0, 0, 1]);
    this.face(material, [[x0, t0, depth], [x1, t1, depth], [x1, t1, 0], [x0, t0, 0]], [0, 1, 0]);
    this.face(material, [[x1, y0, depth], [x1, y0, 0], [x1, t1, 0], [x1, t1, depth]], [1, 0, 0]);
    this.face(material, [[x0, y0, 0], [x0, y0, depth], [x0, t0, depth], [x0, t0, 0]], [-1, 0, 0]);
  }

  /** Planta de maceta: ramilletes cruzados con el pie en `y`, a `z` metros del muro. */
  plant(material: THREE.Material, x: number, y: number, z: number, w: number, h: number): void {
    const half = w / 2;
    const { uv } = this.sheet(material);
    for (const [ax, az, lean] of [[0.8, 0.6, 0], [0.8, -0.6, 0], [1, 0, 0.75]] as const) {
      this.face(material, [[x - half * ax, y, z - half * az], [x + half * ax, y, z + half * az], [x + half * ax, y + h, z + half * az - lean * h * 0.6], [x - half * ax, y + h, z - half * az - lean * h * 0.6]], [0, 0.85, 0.5]);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    }
    this.leafy.add(material);
  }

  /** Solo la cara que mira a la calle. */
  pane(material: THREE.Material, x0: number, x1: number, y0: number, y1: number, out: number): void {
    const sheet = this.sheet(material);
    this.corner(sheet, x0, y0, out, 0, 0, 1); this.corner(sheet, x1, y0, out, 0, 0, 1);
    this.corner(sheet, x1, y1, out, 0, 0, 1); this.corner(sheet, x0, y1, out, 0, 0, 1);
    close(sheet);
  }

  /** Cristal con una habitación detrás; `seed`, de 0 a 1, decide cuál. */
  window(material: THREE.Material, x0: number, x1: number, y0: number, y1: number, out: number, kind: WindowKind, seed: number): void {
    this.pane(material, x0, x1, y0, y1, out);
    const { uv, room } = this.sheet(material);
    const [w, h] = [x1 - x0, y1 - y0];
    uv.push(0, 0, w, 0, w, h, 0, h);
    for (let i = 0; i < 4; i += 1) room.push(w, h, seed, WINDOW[kind]);
  }

  /** Mancha de luz en la acera, desde el pie del muro; con la clase y la semilla de su escaparate. */
  spill(material: THREE.Material, x0: number, x1: number, reach: number, y: (x: number, z: number) => number, kind: WindowKind, seed: number): void {
    this.floor(material, x0, x1, 0.02, reach, y);
    const { uv, room } = this.sheet(material);
    uv.push(0, 1, 1, 1, 1, 0, 0, 0);
    for (let i = 0; i < 4; i += 1) room.push(x1 - x0, reach, seed, WINDOW[kind]);
  }

  /** Cara tumbada sobre el suelo, con la altura que dé `y` en cada esquina. */
  floor(material: THREE.Material, x0: number, x1: number, z0: number, z1: number, y: (x: number, z: number) => number): void {
    const at = (x: number, z: number): [number, number, number] =>
      [x, y(this.origin.x + this.along.x * x + this.out.x * z, this.origin.z + this.along.z * x + this.out.z * z), z];
    this.face(material, [at(x0, z1), at(x1, z1), at(x1, z0), at(x0, z0)], [0, 1, 0]);
  }

  /** Hilo pegado al muro entre dos puntos, de `wide` de grueso: cara y canto de arriba. */
  wire(material: THREE.Material, x0: number, y0: number, x1: number, y1: number, wide: number, out: number): void {
    this.face(material, [[x0, y0, out], [x1, y1, out], [x1, y1 + wide, out], [x0, y0 + wide, out]], [0, 0, 1]);
    this.face(material, [[x0, y0 + wide, out], [x1, y1 + wide, out], [x1, y1 + wide, 0], [x0, y0 + wide, 0]], [0, 1, 0]);
  }

  /** Disco de cara a la calle; con `lean`, mirando algo hacia arriba y visto por los dos lados. */
  shield(material: THREE.Material, x: number, y: number, z: number, radius: number, lean = 0): void {
    const [up, back] = [Math.cos(lean), Math.sin(lean)];
    const at = (k: number): [number, number, number] => {
      const [u, v] = [Math.cos((k * Math.PI) / 6) * radius, Math.sin((k * Math.PI) / 6) * radius];
      return [x + u, y + v * up, z - v * back];
    };
    for (let k = 0; k < 5; k += 1) {
      this.face(material, [at(12 - k), at(11 - k), at(k + 1), at(k)], [0, back, up]);
      if (lean) this.face(material, [at(k), at(k + 1), at(11 - k), at(12 - k)], [0, -back, -up]);
    }
  }

  /** Tablero inclinado: de `y0` en el canto `z0` a `y1` en el `z1`, con su grueso. */
  tilt(material: THREE.Material, x0: number, x1: number, z0: number, y0: number, z1: number, y1: number): void {
    const len = Math.hypot(z1 - z0, y1 - y0);
    const n = [0, Math.abs(z1 - z0) / len, ((y0 - y1) / len) * Math.sign(z1 - z0)] as const;
    const [near, far] = z0 > z1 ? [[z0, y0], [z1, y1]] as const : [[z1, y1], [z0, y0]] as const;
    this.face(material, [[x0, near[1], near[0]], [x1, near[1], near[0]], [x1, far[1], far[0]], [x0, far[1], far[0]]], n);
    this.face(material, [[x1, near[1] - 0.04, near[0]], [x0, near[1] - 0.04, near[0]], [x0, far[1] - 0.04, far[0]], [x1, far[1] - 0.04, far[0]]], [0, -n[1], -n[2]]);
  }

  /** Disco tumbado en el origen del sistema. */
  disc(material: THREE.Material, r: number, y: (x: number, z: number) => number): void {
    const at = (k: number): [number, number, number] => {
      const [x, z] = [Math.cos((k * Math.PI) / 7) * r, Math.sin((k * Math.PI) / 7) * r];
      return [x, y(this.origin.x + this.along.x * x + this.out.x * z, this.origin.z + this.along.z * x + this.out.z * z), z];
    };
    // De tira en tira, de un borde al otro.
    for (let k = 0; k < 6; k += 1) this.face(material, [at(14 - k), at(13 - k), at(k + 1), at(k)], [0, 1, 0]);
  }

  /** Una malla por material. */
  build(parent: THREE.Object3D, shadow = true): void {
    for (const [material, { position, normal, index, uv, room }] of this.sheets) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv.length ? uv : new Float32Array((position.length / 3) * 2), 2));
      if (room.length) geometry.setAttribute('room', new THREE.Float32BufferAttribute(room, 4));
      geometry.setIndex(index);
      const mesh = new THREE.Mesh(geometry, material);
      // Un cristal a ras de muro o una mancha de luz no dan sombra.
      const flat = uv.length > 0 && !this.leafy.has(material);
      mesh.castShadow = shadow && uv.length === 0;
      mesh.receiveShadow = !flat;
      parent.add(mesh);
    }
  }
}
