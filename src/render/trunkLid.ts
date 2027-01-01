import * as THREE from 'three';
import { createSlungModel } from '../game/weaponView';
import type { Lid, LidStyle } from '../game/trunkShape';

/** Grueso de lo que se va con el portón: la chapa, la luna y lo que llevan detrás. */
const THICK = 0.1;
const STYLES: Record<LidStyle, number> = { up: 1, deck: 2, winged: 3, side: 4, drop: 5, hood: 6 };

/**
 * `inLid`: lo que gira. Es todo lo que queda por fuera del perfil, así que se lleva la matrícula, la rueda de repuesto o
 * el alerón. `inTrunk`: lo que estorba dentro del maletero y se deja de dibujar mientras está abierto.
 */
export const LID_PARS = `
uniform float uLidOpen;
uniform vec4 uLidTop;
uniform vec4 uLidLow;
uniform vec4 uLidBox;
bool inLid(vec3 p) {
  float ax = abs(p.x);
  if (uLidBox.w == 5.0) return ax < uLidLow.w && p.z < uLidLow.x && p.y > uLidTop.y;
  vec2 q = p.zy - uLidTop.xy;
  vec2 u = normalize(uLidTop.zw - uLidTop.xy);
  vec2 v = normalize(uLidLow.xy - uLidTop.zw);
  float beyond = max(q.x * u.y - q.y * u.x, (p.z - uLidTop.z) * v.y - (p.y - uLidTop.w) * v.x);
  if (uLidBox.w == 6.0 && (p.z < uLidLow.x || beyond > 0.06)) return false;
  bool wing = uLidBox.w == 3.0 && beyond > ${THICK.toFixed(2)};
  float wide = mix(uLidLow.w, uLidLow.z, clamp((p.y - uLidTop.w) / max(0.01, uLidTop.y - uLidTop.w), 0.0, 1.0));
  return p.y > uLidLow.y && dot(q, u) > (wing ? -0.12 : 0.0) && beyond > -${THICK.toFixed(2)} && (wing || ax < wide);
}
bool inTrunk(vec3 p) {
  return uLidBox.w != 5.0 && abs(p.x) < uLidLow.w && p.z < uLidBox.x && p.z > uLidLow.x + 0.05 && p.y > uLidBox.y && p.y < uLidBox.z;
}`;

/** Hasta dónde se vacía por dentro: en uno de tapa aparte, hasta debajo de ella; con portón, también la bandeja. */
const ceilingOf = (lid: Lid): number => (lid.style === 'up' || lid.style === 'side' ? lid.edge[1] + 0.1 : lid.hinge[1] - 0.06);

/** Lo que el sombreador necesita saber del portón de un modelo; sin él, nunca se abre. */
export function lidUniforms(lid: Lid | null): Record<'uLidTop' | 'uLidLow' | 'uLidBox', { value: THREE.Vector4 }> {
  return {
    uLidTop: { value: lid ? new THREE.Vector4(...lid.hinge, ...lid.edge) : new THREE.Vector4() },
    uLidLow: { value: lid ? new THREE.Vector4(...lid.lip, ...lid.half) : new THREE.Vector4() },
    uLidBox: { value: lid ? new THREE.Vector4(lid.front, lid.floor, ceilingOf(lid), STYLES[lid.style]) : new THREE.Vector4() },
  };
}

/** Coloca la hoja con el portón abierto en esa parte. */
export function swingLid(leaf: THREE.Object3D, lid: Lid, level: number): void {
  if (lid.style === 'side') leaf.rotation.y = lid.swing * level;
  else leaf.rotation.x = lid.swing * level;
}

/** Dónde va la bisagra. */
export const hingeAt = (lid: Lid): THREE.Vector3 => (lid.style === 'side' ? new THREE.Vector3(-lid.half[1], 0, lid.edge[0]) : new THREE.Vector3(0, lid.hinge[1], lid.hinge[0]));

/** De dónde se agarra cerrado: el borde de abajo del portón, el de una puerta o el de arriba de la trampilla. */
export function lidGrip(lid: Lid, right: boolean, out: THREE.Vector3): THREE.Vector3 {
  const s = right ? -1 : 1;
  if (lid.style === 'side') return out.set(lid.half[1] - 0.08, lid.edge[1] - (right ? 0.02 : 0.16), lid.edge[0] - 0.04);
  if (lid.style === 'drop') return out.set(s * 0.2, lid.edge[1], lid.edge[0] - 0.03);
  return out.set(s * 0.2, lid.lip[1] + 0.03, lid.lip[0] - 0.02);
}

/** Moqueta clara y con algo de luz propia, la de la bombilla del maletero: a la sombra del portón no se vería lo que hay. */
const LINING = new THREE.MeshStandardMaterial({ color: 0x8b8880, roughness: 0.96, emissive: 0x1b1a18 });
const TIN = new THREE.MeshStandardMaterial({ color: 0x7c8152, roughness: 0.8, emissive: 0x0c0d08 });
const BOX = new THREE.BoxGeometry(0.17, 0.08, 0.11);
const tubs = new WeakMap<Lid, THREE.BufferGeometry>();

/** El hueco forrado: fondo, suelo, costados y borde de carga, visto solo por dentro. */
export function tubOf(lid: Lid): THREE.BufferGeometry {
  const known = tubs.get(lid);
  if (known) return known;
  const back = lid.lip[0] + 0.05;
  const shelf = lid.style === 'up' || lid.style === 'side';
  const top = shelf ? lid.edge[1] : lid.hinge[1] - 0.06;
  /** El costado, en z y alto, de la esquina del fondo hacia atrás y hacia arriba. */
  const side: [number, number][] = [
    [lid.front, lid.floor], [back, lid.floor], [back, lid.lip[1]], [lid.edge[0] + 0.05, shelf ? top : lid.edge[1] - 0.04],
    ...(shelf ? [] : [[lid.hinge[0], lid.hinge[1] - 0.04] as [number, number]]), [lid.front, top],
  ];
  const w = lid.half[1];
  const at: number[] = [];
  const normal: number[] = [];
  const face = (points: readonly (readonly [number, number, number])[], n: readonly [number, number, number]): void => {
    for (const p of points) {
      at.push(...p);
      normal.push(...n);
    }
  };
  /** Dos triángulos que miran hacia `n`. */
  const quad = (a: [number, number], b: [number, number], n: [number, number, number]): void => {
    const [p, q, r, s] = [[w, a[1], a[0]], [-w, a[1], a[0]], [-w, b[1], b[0]], [w, b[1], b[0]]] as const;
    const facing = new THREE.Vector3(...q).sub(new THREE.Vector3(...p)).cross(new THREE.Vector3(...r).sub(new THREE.Vector3(...p))).dot(new THREE.Vector3(...n)) > 0;
    face(facing ? [p, q, r, p, r, s] : [p, r, q, p, s, r], n);
  };
  quad(side[0]!, side[1]!, [0, 1, 0]);
  quad(side[1]!, side[2]!, [0, 0, 1]);
  quad(side.at(-1)!, side[0]!, [0, 0, -1]);
  if (!shelf) quad(side.at(-2)!, side.at(-1)!, [0, -1, 0]);
  const flat = side.map(([z, y]) => new THREE.Vector2(z, y));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, []) as [number, number, number][]) {
    const turned = (flat[b]!.x - flat[a]!.x) * (flat[c]!.y - flat[a]!.y) - (flat[b]!.y - flat[a]!.y) * (flat[c]!.x - flat[a]!.x) > 0;
    for (const s of [1, -1] as const) {
      const corner = (i: number): [number, number, number] => [s * w, flat[i]!.y, flat[i]!.x];
      // En el plano (z, y), un giro positivo mira hacia −X.
      face((s > 0) === turned ? [corner(a), corner(b), corner(c)] : [corner(a), corner(c), corner(b)], [-s, 0, 0]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  tubs.set(lid, geometry);
  return geometry;
}

/** Ni se abolla ni cuenta como pieza del coche. */
function loose(mesh: THREE.Mesh): THREE.Mesh {
  mesh.userData.lite = true;
  mesh.raycast = () => {};
  mesh.receiveShadow = true;
  return mesh;
}

/** Un arma tumbada de lado a lado, con el lomo hacia los asientos. */
function laid(id: string): { model: THREE.Object3D; deep: number; tall: number } {
  const model = createSlungModel(id).clone();
  model.traverse((node) => { if (node instanceof THREE.Mesh) loose(node); });
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const axes = ([['x', size.x], ['y', size.y], ['z', size.z]] as ['x' | 'y' | 'z', number][]).sort((a, b) => b[1] - a[1]).map(([axis]) => axis);
  const unit = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
  // Lo más largo, a lo ancho del coche; lo más fino, hacia arriba.
  const turn = new THREE.Matrix4().makeBasis(unit[axes[0]!], unit[axes[2]!], unit[axes[0]!].clone().cross(unit[axes[2]!])).transpose();
  const holder = new THREE.Group();
  model.position.sub(box.getCenter(new THREE.Vector3()));
  const turned = new THREE.Group();
  turned.quaternion.setFromRotationMatrix(turn);
  turned.add(model);
  holder.add(turned);
  return { model: holder, deep: size[axes[1]!], tall: size[axes[2]!] };
}

/** Lo que se lleva en las manos al meterlo o sacarlo: el arma cruzada, o una caja de munición. */
export function parcel(id: string, gun: boolean): THREE.Object3D {
  return gun ? laid(id).model : loose(new THREE.Mesh(BOX, TIN));
}

/** Cuántas armas se ven dentro; las demás van debajo de la manta. */
const SEEN = 4;

/** El hueco y lo que hay dentro. Se crea al abrir y se quita al cerrar. */
export function fillTrunk(lid: Lid, guns: readonly string[], boxes: number): THREE.Group {
  const group = new THREE.Group();
  if (lid.style === 'drop') return group;
  group.add(loose(new THREE.Mesh(tubOf(lid), LINING)));
  const back = lid.lip[0] + 0.07;
  let z = back;
  guns.slice(0, SEEN).forEach((id, i) => {
    const { model, deep, tall } = laid(id);
    // Las que ya no caben a lo largo se apoyan sobre las primeras.
    const over = z + deep > lid.front - 0.02;
    model.position.set(i % 2 === 0 ? 0.05 : -0.05, lid.floor + tall / 2 + (over ? 0.07 : 0.005), over ? (back + lid.front) / 2 : z + deep / 2);
    model.rotation.y = i % 2 === 0 ? 0.06 : -0.08;
    if (!over) z += deep + 0.02;
    group.add(model);
  });
  for (let i = 0; i < Math.min(2, boxes); i += 1) {
    const box = loose(new THREE.Mesh(BOX, TIN));
    box.position.set((lid.half[1] - 0.14) * (i === 0 ? 1 : -1), lid.floor + 0.04, lid.front - 0.08);
    box.rotation.y = 0.15;
    group.add(box);
  }
  return group;
}
