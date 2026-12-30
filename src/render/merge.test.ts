import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergedCopy, mergeStatic, mergeStaticSteps, paintedPieces, type PartRun } from './merge';
import { Paintwork } from './paintwork';

const sheet = () => ({ map: new THREE.DataTexture(new Uint8Array(4), 1, 1), normalMap: new THREE.DataTexture(new Uint8Array(4), 1, 1), tile: 2 });
const paintwork = new Paintwork({ lime: sheet(), brick: sheet() } as unknown as ConstructorParameters<typeof Paintwork>[0]);
const lime = new THREE.MeshStandardMaterial({ color: 0xffeedd });
const brick = new THREE.MeshStandardMaterial({ color: 0x884422 });
paintwork.enrol(lime, 'lime');
paintwork.enrol(brick, 'brick');
const plain = new THREE.MeshStandardMaterial();

function place(mesh: THREE.Mesh, x: number, turn = 0, scale: [number, number, number] = [1, 1, 1]): THREE.Mesh {
  mesh.position.set(x, x / 3, -x);
  mesh.rotation.set(turn, turn * 2, turn / 3);
  mesh.scale.set(...scale);
  return mesh;
}
const only = (root: THREE.Object3D): THREE.Mesh => {
  expect(root.children).toHaveLength(1);
  return root.children[0] as THREE.Mesh;
};
/** Una tira de triángulos sueltos de `n` vértices; el índice puede no llegar a todos. */
function strip(n: number, last = n - 1): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array([0, 1, last]), 1));
  return g;
}

describe('fundir mallas', () => {
  it('deja cada vértice y cada normal donde estaban, también girados, estirados y en espejo', () => {
    const root = new THREE.Group();
    root.position.set(40, 2, -7);
    root.rotation.y = 0.8;
    const pieces = [place(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3), plain), 5, 0.4), place(new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), plain), -3, 1.1, [2, 0.5, 1]), place(new THREE.Mesh(new THREE.ConeGeometry(1, 2, 6), plain), 8, 0.2, [-1, 1, 1])];
    const nest = new THREE.Group();
    nest.position.x = 3;
    nest.add(pieces[2]!);
    root.add(pieces[0]!, pieces[1]!, nest);
    root.updateMatrixWorld(true);
    const inside = root.matrixWorld.clone().invert();
    const expected = pieces.map((p) => p.geometry.clone().applyMatrix4(inside.clone().multiply(p.matrixWorld)));
    mergeStatic(root, paintwork);
    const merged = root.children.find((o): o is THREE.Mesh => o instanceof THREE.Mesh)!;
    const { position, normal, uv } = merged.geometry.attributes;
    let at = 0;
    let corner = 0;
    for (const g of expected) {
      const [p, n, t] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('uv')];
      for (let i = 0; i < p.count; i += 1) {
        for (let c = 0; c < 3; c += 1) {
          expect(position!.getComponent(at + i, c)).toBeCloseTo(p.getComponent(i, c), 4);
          expect(Math.abs(normal!.getComponent(at + i, c) - n.getComponent(i, c))).toBeLessThan(0.0045);
        }
        expect([uv!.getX(at + i), uv!.getY(at + i)]).toEqual([t.getX(i), t.getY(i)]);
      }
      for (let i = 0; i < g.index!.count; i += 1) expect(merged.geometry.index!.getX(corner + i)).toBe(g.index!.getX(i) + at);
      at += p.count;
      corner += g.index!.count;
    }
    expect([position!.count, merged.geometry.index!.count]).toEqual([at, corner]);
  });

  it('guarda el índice en 16 bits mientras quepa, y nunca usa el 65535, que corta la malla', () => {
    const build = (a: number, b: number, last?: number): THREE.TypedArray => {
      const root = new THREE.Group();
      root.add(new THREE.Mesh(strip(a), plain), new THREE.Mesh(strip(b, last), plain));
      mergeStatic(root, paintwork);
      return only(root).geometry.index!.array;
    };
    const fits = build(40000, 25535);
    expect(fits).toBeInstanceOf(Uint16Array);
    expect([...fits]).toEqual([0, 1, 39999, 40000, 40001, 65534]);
    const over = build(40000, 25536);
    expect(over).toBeInstanceOf(Uint32Array);
    expect([...over]).toEqual([0, 1, 39999, 40000, 40001, 65535]);
    // Hay más vértices, pero el índice no los nombra.
    const spare = build(40000, 30000, 2);
    expect(spare).toBeInstanceOf(Uint16Array);
    expect([...spare]).toEqual([0, 1, 39999, 40000, 40001, 40002]);
  });

  it('una pieza sin índice se cose por orden', () => {
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), plain), new THREE.Mesh(new THREE.BoxGeometry().toNonIndexed(), plain));
    mergeStatic(root, paintwork);
    const index = [...only(root).geometry.index!.array];
    expect(index.slice(36)).toEqual(Array.from({ length: 36 }, (_, i) => 24 + i));
  });

  it('lo pintado va junto, con el color de cada pieza y su capa', () => {
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(), lime), new THREE.Mesh(new THREE.PlaneGeometry(), brick));
    mergeStatic(root, paintwork);
    const mesh = only(root);
    expect(mesh.material).toBe(paintwork.material);
    const { color, coat } = mesh.geometry.attributes;
    for (const [at, material] of [[0, lime], [3, lime], [4, brick], [7, brick]] as const) {
      material.color.toArray().forEach((v, c) => expect(color!.getComponent(at, c)).toBeCloseTo(v, 4));
      paintwork.coatOf(material).forEach((v, c) => expect((coat!.array as Uint8Array)[at * 4 + c]).toBe(v));
    }
  });

  it('no junta materiales, sombras ni datos distintos', () => {
    const root = new THREE.Group();
    const shaded = new THREE.Mesh(new THREE.PlaneGeometry(), plain);
    shaded.castShadow = true;
    const bare = new THREE.PlaneGeometry();
    bare.deleteAttribute('uv');
    const other = new THREE.MeshStandardMaterial();
    root.add(shaded, new THREE.Mesh(new THREE.PlaneGeometry(), plain), new THREE.Mesh(new THREE.PlaneGeometry(), other), new THREE.Mesh(bare, other));
    const before = [...root.children];
    mergeStatic(root, paintwork);
    expect(root.children).toEqual(before);
  });

  it('respeta lo que debe quedar suelto y no toca los originales al copiar', () => {
    const root = new THREE.Group();
    const loose = new THREE.Mesh(new THREE.PlaneGeometry(), plain);
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(), plain), loose, new THREE.Mesh(new THREE.PlaneGeometry(), plain));
    const copy = mergedCopy(root, paintwork, new Set([loose]));
    expect(root.children).toHaveLength(3);
    expect(only(copy).geometry.getAttribute('position').count).toBe(8);
    mergeStatic(root, paintwork, new Set([loose]));
    expect(root.children).toHaveLength(2);
    expect(loose.parent).toBe(root);
  });

  it('apunta en qué trozo del índice ha quedado cada pieza', () => {
    const root = new THREE.Group();
    [new THREE.PlaneGeometry(), new THREE.BoxGeometry(), new THREE.BoxGeometry().toNonIndexed()].forEach((g, part) => {
      const mesh = new THREE.Mesh(g, plain);
      mesh.userData.part = part + 10;
      root.add(mesh);
    });
    mergeStatic(root, paintwork);
    expect(only(root).userData.runs as PartRun[]).toEqual([{ part: 10, start: 0, count: 6 }, { part: 11, start: 6, count: 36 }, { part: 12, start: 42, count: 36 }]);
  });

  it('por pasos sale lo mismo que de golpe, y no quita nada hasta tenerlo listo', () => {
    const build = (): THREE.Group => {
      const root = new THREE.Group();
      for (let i = 0; i < 6; i += 1) root.add(place(new THREE.Mesh(new THREE.SphereGeometry(1, 60, 60), i % 2 ? lime : brick), i, i / 5));
      return root;
    };
    const [whole, slow] = [build(), build()];
    mergeStatic(whole, paintwork);
    let rests = 0;
    for (const _ of mergeStaticSteps(slow, paintwork)) {
      rests += 1;
      expect(slow.children).toHaveLength(6);
    }
    expect(rests).toBeGreaterThan(1);
    const [a, b] = [only(whole).geometry, only(slow).geometry];
    for (const name of Object.keys(a.attributes)) expect(b.getAttribute(name).array).toEqual(a.getAttribute(name).array);
    expect(b.index!.array).toEqual(a.index!.array);
  });

  it('para los lotes, en metros del mundo, sin lo oculto y con los colores siempre igual de anchos', () => {
    const root = new THREE.Group();
    root.position.x = 100;
    const vivid = new THREE.PlaneGeometry();
    // Más claro que el blanco: no cabe en enteros y se recorta.
    vivid.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1.5), 3));
    const hidden = new THREE.Mesh(new THREE.PlaneGeometry(), lime);
    hidden.visible = false;
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(), lime), hidden, new THREE.Mesh(vivid, plain));
    const [painted, tinted] = paintedPieces(root, paintwork);
    expect(painted!.material).toBe(paintwork.material);
    expect(painted!.geometry.getAttribute('position').getX(0)).toBeCloseTo(99.5, 4);
    expect(tinted!.geometry.getAttribute('color').array).toEqual(new Uint16Array(12).fill(65535));
  });
});
