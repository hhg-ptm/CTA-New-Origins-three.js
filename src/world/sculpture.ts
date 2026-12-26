import * as THREE from 'three';

function flatten(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  flat.setIndex(Array.from({ length: flat.getAttribute('position').count }, (_, i) => i));
  return flat;
}

export type P3 = readonly [number, number, number];

/** Taller de las piezas modeladas a mano: cajas, torneados, miembros y paños. */
export class Sculpture {
  readonly group = new THREE.Group();

  /** `floor`: suelo en un punto de la pieza, respecto a su base. */
  constructor(readonly floor: (x: number, z: number) => number = () => 0) {}

  /** Otra pieza dentro de esta, con su sitio, su giro y su tamaño. */
  part(x: number, y: number, z: number, turn = 0, scale = 1, tilt = 0): Sculpture {
    const s = new Sculpture();
    s.group.position.set(x, y, z);
    s.group.rotation.set(tilt, turn, 0, 'YXZ');
    s.group.scale.setScalar(scale);
    this.group.add(s.group);
    return s;
  }

  add(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, turn: [number, number, number] = [0, 0, 0]): THREE.Mesh {
    // Pocas caras: aristas vivas, no un bulto redondeado.
    const faces = geometry instanceof THREE.CylinderGeometry ? geometry.parameters.radialSegments : geometry instanceof THREE.TubeGeometry ? geometry.parameters.radialSegments * 2 : Infinity;
    const shape = faces <= 8 ? flatten(geometry) : geometry;
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...turn);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  box(material: THREE.Material, w: number, h: number, d: number, x: number, base: number, z: number, turn = 0): THREE.Mesh {
    return this.add(new THREE.BoxGeometry(w, h, d), material, x, base + h / 2, z, [0, turn, 0]);
  }

  /** Tronco de pirámide de base rectangular. */
  taper(material: THREE.Material, w0: number, d0: number, w1: number, d1: number, h: number, x: number, base: number, z: number): THREE.Mesh {
    const g = new THREE.BoxGeometry(1, h, 1);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) {
      const up = p.getY(i) > 0;
      p.setX(i, p.getX(i) * (up ? w1 : w0));
      p.setZ(i, p.getZ(i) * (up ? d1 : d0));
    }
    g.computeVertexNormals();
    return this.add(g, material, x, base + h / 2, z);
  }

  /** Pieza torneada a partir de su perfil [radio, altura]. */
  lathe(material: THREE.Material, profile: readonly (readonly [number, number])[], x = 0, y = 0, z = 0, sides = 40): THREE.Mesh {
    return this.add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides), material, x, y, z);
  }

  /** Paño que cae en pliegues: perfil [radio, altura] de abajo arriba; los pliegues se abren hacia el borde. */
  drape(material: THREE.Material, profile: readonly (readonly [number, number])[], { folds = 9, deep = 0.09, flat = 0.8, sweep = 0, x = 0, y = 0, z = 0 }: { folds?: number; deep?: number; flat?: number; sweep?: number; x?: number; y?: number; z?: number } = {}): THREE.Mesh {
    const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 48);
    const [low, high] = [profile[0]![1], profile[profile.length - 1]![1]];
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) {
      const a = Math.atan2(p.getX(i), p.getZ(i));
      // El último anillo puede pasarse por un redondeo.
      const t = Math.max(0, 1 - (p.getY(i) - low) / (high - low));
      const k = 1 + deep * t ** 0.7 * (Math.cos(a * folds + Math.sin(a * 2) * 1.4) + 0.35 * Math.cos(a * (folds * 2 + 1)));
      p.setX(i, p.getX(i) * k + sweep * t * t);
      p.setZ(i, p.getZ(i) * k * flat);
    }
    g.computeVertexNormals();
    return this.add(g, material, x, y, z);
  }

  /** Miembro redondeado entre dos puntos. */
  limb(material: THREE.Material, a: P3, b: P3, r0: number, r1: number): THREE.Mesh {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const dir = to.clone().sub(from);
    const mesh = this.add(new THREE.CylinderGeometry(r1, r0, dir.length(), 12, 1), material);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    for (const [p, r] of [[from, r0], [to, r1]] as const) this.add(new THREE.SphereGeometry(r, 12, 8), material, p.x, p.y, p.z);
    return mesh;
  }

  /** Barra curva que pasa por unos puntos; con cuatro caras es una pletina. */
  bar(material: THREE.Material, points: readonly P3[], thick: number, sides = 8, closed = false): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.5);
    return this.add(new THREE.TubeGeometry(curve, points.length * 5, thick, sides, closed), material);
  }

  /** Bulto ovalado. */
  ball(material: THREE.Material, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, turn: [number, number, number] = [0, 0, 0]): THREE.Mesh {
    const mesh = this.add(new THREE.SphereGeometry(1, 18, 12), material, x, y, z, turn);
    mesh.scale.set(rx, ry, rz);
    return mesh;
  }
}
