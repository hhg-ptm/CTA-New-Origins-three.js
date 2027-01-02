import * as THREE from 'three';

/** Trozo de la carrocería que ocupa un parachoques, en ejes del coche: todo lo que hay más afuera de `z` y por debajo de `top`. */
export interface BumperZone {
  way: 1 | -1;
  z: number;
  top: number;
  low: number;
  /** Hasta dónde llega el coche y su media anchura. */
  end: number;
  half: number;
}

/** Dónde está cada parachoques de un modelo, por sus faros y sus ruedas; `null` si no los tiene, como una moto. */
export function bumperZone(front: boolean, shell: THREE.Box3, lamps: THREE.Box3, wheel: { z: number; radius: number }): BumperZone | null {
  const way = front ? 1 : -1;
  const end = front ? shell.max.z : -shell.min.z;
  // No llega a la rueda ni se mete bajo el capó.
  const z = Math.max(end - 0.42, wheel.z * way + wheel.radius + 0.06);
  if (lamps.isEmpty() || end - z < 0.1) return null;
  const top = THREE.MathUtils.clamp(lamps.min.y - 0.02, shell.min.y + 0.28, shell.min.y + 0.5);
  return { way, z, top, low: shell.min.y, end, half: Math.min(shell.max.x, -shell.min.x) };
}

/** Vértice nuevo en el corte: entre `a` y `b`, a `t` del primero. */
export interface Cut { a: number; b: number; t: number }

/**
 * Separa los triángulos del parachoques de los que se quedan, partiendo por la línea los que la cruzan
 * para que el corte salga limpio. Los vértices de `cuts` van a continuación de los que ya había. `null` si no hay ninguno.
 */
export function split(index: ArrayLike<number>, at: ArrayLike<number>, zone: BumperZone): { kept: number[]; loose: number[]; cuts: Cut[] } | null {
  const count = at.length / 3;
  const kept: number[] = [];
  const loose: number[] = [];
  const cuts: Cut[] = [];
  const known = new Map<string, number>();
  const z = (i: number): number => (i < count ? at[i * 3 + 2]! : middle(i, z)) as number;
  const y = (i: number): number => (i < count ? at[i * 3 + 1]! : middle(i, y)) as number;
  const middle = (i: number, of: (i: number) => number): number => {
    const { a, b, t } = cuts[i - count]!;
    return of(a) + (of(b) - of(a)) * t;
  };
  const between = (a: number, b: number, t: number): number => {
    const key = `${a},${b},${t.toFixed(5)}`;
    let i = known.get(key);
    if (i === undefined) {
      i = count + cuts.length;
      cuts.push({ a, b, t });
      known.set(key, i);
    }
    return i;
  };
  /** Parte un polígono por un plano: lo de dentro y lo de fuera. */
  const part = (poly: number[], side: (i: number) => number): [number[], number[]] => {
    const [inside, outside]: [number[], number[]] = [[], []];
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length]!;
      const [dp, dq] = [side(p), side(q)];
      (dp > 0 ? inside : outside).push(p);
      if (dp > 0 === dq > 0) return;
      // Siempre en el mismo orden, para que dos triángulos vecinos compartan el vértice.
      const m = p < q ? between(p, q, dp / (dp - dq)) : between(q, p, dq / (dq - dp));
      inside.push(m);
      outside.push(m);
    });
    return [inside, outside];
  };
  const fan = (poly: number[], out: number[]): void => { for (let k = 2; k < poly.length; k += 1) out.push(poly[0]!, poly[k - 1]!, poly[k]!); };
  // De qué lado cae cada vértice: 0, se queda; 1, fuera pero alto; 2, del parachoques.
  const where = new Uint8Array(count);
  const { way, z: line, top } = zone;
  for (let i = 0, k = 0; i < count; i += 1, k += 3) if (at[k + 2]! * way - line > 0) where[i] = top - at[k + 1]! > 0 ? 2 : 1;
  for (let i = 0; i < index.length; i += 3) {
    // Casi ningún triángulo cruza la línea: los que caen enteros de un lado no hay que partirlos.
    const a = index[i]!;
    const b = index[i + 1]!;
    const c = index[i + 2]!;
    const side = where[a]!;
    if (side === where[b] && side === where[c]) {
      (side === 2 ? loose : kept).push(a, b, c);
      continue;
    }
    const [outer, inner] = part([a, b, c], (v) => z(v) * zone.way - zone.z);
    fan(inner, kept);
    if (outer.length < 3) continue;
    const [under, over] = part(outer, (v) => zone.top - y(v));
    fan(over, kept);
    fan(under, loose);
  }
  return loose.length > 0 ? { kept, loose, cuts } : null;
}

/** Añade al final de una lista de vértices los del corte. */
export function extend(list: ArrayLike<number>, size: number, cuts: readonly Cut[]): Float32Array {
  const count = list.length / size;
  const out = new Float32Array((count + cuts.length) * size);
  out.set(list);
  for (let i = 0; i < cuts.length; i += 1) {
    const { a, b, t } = cuts[i]!;
    for (let k = 0; k < size; k += 1) out[(count + i) * size + k] = out[a * size + k]! * (1 - t) + out[b * size + k]! * t;
  }
  return out;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);

/** Caja con el color de vértice que esperan los materiales del coche: así no hace falta compilar otros. */
function plain(like: THREE.BufferGeometry): THREE.BufferGeometry {
  const color = like.attributes.color;
  if (!color) return BOX;
  const box = BOX.clone();
  box.setAttribute('color', new THREE.BufferAttribute(new Float32Array(box.attributes.position!.count * color.itemSize).fill(1), color.itemSize));
  return box;
}

/** Lo que queda a la vista al caerse: el hueco oscuro, la traviesa de acero y sus dos soportes. */
export function crashBar(zone: BumperZone, dark: THREE.Material, steel: THREE.Material, like: THREE.BufferGeometry): THREE.Group {
  const group = new THREE.Group();
  const box = plain(like);
  const add = (material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): void => {
    const mesh = new THREE.Mesh(box, material);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z * zone.way);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const tall = zone.top - zone.low;
  const back = zone.z + 0.02;
  add(dark, zone.half * 1.5, tall * 0.78, 0.04, 0, zone.low + tall * 0.6, back);
  add(steel, zone.half * 1.2, 0.09, 0.05, 0, zone.low + tall * 0.55, Math.max(back + 0.06, zone.end - 0.15));
  for (const x of [-0.42, 0.42]) add(dark, 0.07, 0.07, Math.max(0.05, zone.end - 0.15 - back), x, zone.low + tall * 0.55, (back + zone.end - 0.15) / 2);
  return group;
}
