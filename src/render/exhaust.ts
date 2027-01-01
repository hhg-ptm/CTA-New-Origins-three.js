import * as THREE from 'three';
import { CAR_MODELS, type CarKind } from '../game/carModels';
import type { ExhaustName } from '../game/tuning';

/**
 * Colas de escape que se montan en el taller. Cada una se dibuja con el eje hacia
 * atrás y el origen en la boca, y se repite en cada salida que tenga el coche.
 */

const steel = (color: number, roughness: number, metalness = 0.95): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ name: 'Pipe', color, roughness, metalness, envMapIntensity: 1.5, side: THREE.DoubleSide });
const soot = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ name: 'Pipe', color: 0x050506, roughness: 1, side: THREE.DoubleSide });

/** Lo que entra la cola en el paragolpes y lo que asoma. */
const LONG = 0.2;
const OUT = 0.05;

/** Tubo de pared gruesa con el labio redondeado; `sides` 4 lo deja cuadrado. */
function pipe(radius: number, sides = 28, lip = 0.007): THREE.BufferGeometry {
  const profile = [[radius * 0.86, 0], [radius, -0.03], [radius, -lip], [radius - lip * 0.35, -lip * 0.3], [radius - lip, 0], [radius - lip * 1.7, -lip * 0.4], [radius - lip * 2, -lip * 1.6], [radius - lip * 2, -0.12]]
    .map(([r, z]) => new THREE.Vector2(r, z));
  profile[0]!.y = -LONG;
  const geometry = new THREE.LatheGeometry(profile, sides, sides === 4 ? Math.PI / 4 : 0);
  // El torno gira sobre la Y; la boca mira hacia atrás.
  geometry.rotateX(-Math.PI / 2);
  if (sides !== 4) return geometry;
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Fondo negro del tubo, para que no se vea el paragolpes por dentro. */
function throat(radius: number, sides = 20): THREE.BufferGeometry {
  const plug = new THREE.CircleGeometry(radius, sides, sides === 4 ? Math.PI / 4 : 0);
  plug.rotateY(Math.PI);
  plug.translate(0, 0, 0.09);
  return plug;
}

/** Color que deja el calor en el titanio, de la boca hacia dentro. */
const HEAT = [[0, 0x7f92e8], [0.008, 0x5a5ce0], [0.018, 0xa050c0], [0.028, 0xd8843c], [0.04, 0xe8c060], [0.06, 0xc8ccd0]] as const;
function heated(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const at = geometry.attributes.position!;
  const tint = new Float32Array(at.count * 3);
  const [low, high] = [new THREE.Color(), new THREE.Color()];
  for (let i = 0; i < at.count; i += 1) {
    const deep = at.getZ(i);
    const next = Math.max(1, HEAT.findIndex(([d]) => d >= deep));
    const [from, to] = deep >= 0.06 ? [HEAT.at(-1)!, HEAT.at(-1)!] : [HEAT[next - 1]!, HEAT[next]!];
    low.set(from[1]).lerp(high.set(to[1]), to[0] === from[0] ? 0 : (deep - from[0]) / (to[0] - from[0])).toArray(tint, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  return geometry;
}

/** Trama del carbono: hilos cruzados, en gris sobre negro. */
let weave: THREE.Texture | null = null;
function carbon(): THREE.Texture {
  if (weave) return weave;
  const data = new Uint8Array(8 * 8 * 4);
  for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) {
    const over = ((x + y) >> 1) % 4 < 2;
    data.set([over ? 74 : 22, over ? 76 : 23, over ? 80 : 26, 255], (y * 8 + x) * 4);
  }
  weave = new THREE.DataTexture(data, 8, 8);
  weave.colorSpace = THREE.SRGBColorSpace;
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(9, 7);
  weave.minFilter = THREE.LinearMipmapLinearFilter;
  weave.generateMipmaps = true;
  weave.needsUpdate = true;
  return weave;
}

type Part = [THREE.BufferGeometry, THREE.Material, number?];

/** Piezas de una cola, y cuánto se separan si van a pares. */
function tail(name: Exclude<ExhaustName, 'lateral'>): { parts: Part[]; pair: number; wide?: number } {
  if (name === 'doble') return { parts: [[pipe(0.044), steel(0xdfe2e4, 0.12)], [throat(0.036), soot()]], pair: 0.05 };
  if (name === 'cañon') return { parts: [[pipe(0.072, 36, 0.011), steel(0xc8ccd0, 0.16)], [pipe(0.05, 28, 0.004), steel(0x4a4c50, 0.5), 0.05], [throat(0.052), soot()]], pair: 0 };
  if (name === 'cuadrado') return { parts: [[pipe(0.062, 4, 0.008), steel(0x9a9da2, 0.2)], [throat(0.05, 4), soot()]], pair: 0.056, wide: 1.15 };
  if (name === 'carbono') {
    const sleeve = steel(0xffffff, 0.3, 0.25);
    sleeve.map = carbon();
    return { parts: [[pipe(0.06), sleeve, 0.014], [pipe(0.054, 28, 0.006), steel(0xd8dcde, 0.14)], [throat(0.043), soot()]], pair: 0 };
  }
  const burnt = steel(0xffffff, 0.24);
  burnt.vertexColors = true;
  return { parts: [[heated(pipe(0.058, 32)), burnt], [throat(0.046), soot()]], pair: 0 };
}

/** Tubos por debajo de las puertas, con su chapa perforada, y la boca delante de la rueda de atrás. */
function sideways(kind: CarKind): { group: THREE.Group; mouths: THREE.Vector3[] } {
  const { lift, wheel, bulk } = CAR_MODELS[kind];
  const half = bulk?.half ?? 0.95;
  const base = bulk?.base ?? 2.5;
  const group = new THREE.Group();
  const mouths: THREE.Vector3[] = [];
  const [front, back] = [base / 2 - wheel - 0.2, -base / 2 + wheel + 0.2];
  const y = 0.2 + lift;
  const metal = steel(0xc4c8cc, 0.2);
  const guard = steel(0x26282c, 0.45, 0.7);
  const dark = soot();
  for (const s of [-1, 1]) {
    const x = s * (half - 0.075);
    for (const drop of [0, 0.095]) {
      const end = back + drop * 0.9;
      const path = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x - s * 0.16, y - drop + 0.03, front + 0.08), new THREE.Vector3(x - s * 0.03, y - drop, front - 0.06), new THREE.Vector3(x, y - drop, front - 0.24),
        new THREE.Vector3(x, y - drop, end + 0.16), new THREE.Vector3(x + s * 0.02, y - drop, end + 0.06), new THREE.Vector3(x + s * 0.075, y - drop, end),
      ], false, 'catmullrom', 0.2);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 40, 0.036, 14), metal));
      const plug = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), dark);
      const way = path.getTangentAt(1);
      plug.position.copy(path.getPointAt(1)).addScaledVector(way, 0.002);
      plug.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), way);
      group.add(plug);
      mouths.push(path.getPointAt(1));
    }
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.15, front - back - 0.5), guard);
    shield.position.set(x + s * 0.042, y - 0.045, (front + back) / 2);
    group.add(shield);
    for (let i = 0; i < 9; i += 1) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.028, 0.085), dark);
      slot.position.set(x + s * 0.049, y - 0.045, shield.position.z + (i - 4) * ((front - back - 0.62) / 9));
      slot.rotation.x = 0.5;
      group.add(slot);
    }
  }
  return { group, mouths };
}

const found = new Map<CarKind, readonly THREE.Vector3[]>();
const vertex = new THREE.Vector3();

/** Dónde asoma el escape de serie: lo dice el modelo o, si no, se busca el canto de atrás de la chapa. */
export function pipesAt(kind: CarKind, body: THREE.Object3D): readonly THREE.Vector3[] {
  const known = found.get(kind);
  if (known) return known;
  const { exhaust, bike, lift } = CAR_MODELS[kind];
  let spots = exhaust;
  if (!spots) {
    let rear = 0;
    const y = 0.27 + lift;
    if (!bike) {
      for (const mesh of body.children) {
        if (!(mesh instanceof THREE.SkinnedMesh)) continue;
        const { position, skinIndex } = mesh.geometry.attributes as Record<string, THREE.BufferAttribute>;
        for (let i = 0; i < position!.count; i += 1) {
          if (skinIndex!.getX(i) !== 0) continue;
          vertex.fromBufferAttribute(position!, i);
          if (Math.abs(Math.abs(vertex.x) - 0.47) < 0.16 && Math.abs(vertex.y - y) < 0.14) rear = Math.min(rear, vertex.z);
        }
      }
    }
    spots = [[0.47, y, rear - 0.01]];
  }
  const mouths = (bike ? [[0.18, 0.4, -0.75] as const] : spots).flatMap(([x, y, z]) => (bike ? [new THREE.Vector3(x, y, z)] : [new THREE.Vector3(x, y, z), new THREE.Vector3(-x, y, z)]));
  found.set(kind, mouths);
  return mouths;
}

/** Monta unas colas en las salidas del coche; devuelve también dónde quedan las bocas. */
export function fitPipes(name: ExhaustName, kind: CarKind, at: readonly THREE.Vector3[]): { group: THREE.Group; mouths: readonly THREE.Vector3[] } {
  let result: { group: THREE.Group; mouths: readonly THREE.Vector3[] };
  if (name === 'lateral') result = sideways(kind);
  else {
    const { parts, pair, wide = 1 } = tail(name);
    const group = new THREE.Group();
    const mouths: THREE.Vector3[] = [];
    // Donde ya hay dos salidas juntas o van en el centro, no se duplican: no caben.
    const room = Math.min(...at.flatMap((a) => at.filter((b) => b !== a).map((b) => Math.abs(a.x - b.x))));
    const spread = pair > 0 && room > 0.3 ? [-pair, pair] : [0];
    const fit = Math.min(1, room / 0.13);
    // El que sale por el costado de serie también pasa a la trasera.
    const spots = at.some((p) => p.z > -1.5) ? [-1, 1].map((s) => new THREE.Vector3(s * 0.55, 0.28 + CAR_MODELS[kind].lift, -(CAR_MODELS[kind].bulk?.nose ?? 2.05) + 0.1)) : at;
    for (const spot of spots) for (const dx of spread) {
      const mouth = new THREE.Vector3(spot.x + dx, spot.y, spot.z - OUT);
      for (const [geometry, material, inside = 0] of parts) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(mouth).setZ(mouth.z + inside);
        mesh.scale.set(fit * wide, fit, 1);
        group.add(mesh);
      }
      mouths.push(mouth);
    }
    result = { group, mouths };
  }
  // Ni se abollan ni cuentan como chapa.
  result.group.traverse((node) => {
    node.userData.lite = true;
    node.receiveShadow = true;
  });
  return result;
}
