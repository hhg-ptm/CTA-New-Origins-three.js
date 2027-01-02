import * as THREE from 'three';
import { Batches, type Batched } from '../render/batch';
import type { Materials } from '../render/materials';
import { Thinner } from '../render/thinner';
import type { WorldChunk } from './chunks';

/** Hojas pequeñas: al alejarse se vacían enteras y se tiran. */
const PAGE = { vertices: 60000, index: 120000, items: 256 };
/** A partir de unos cien metros, un píxel a 1080 son unos quince centímetros: lo más corto y lo más fino que se dibuja. */
const LEAST_M = 0.3;
const THIN_M = 0.07;
/** Lo que a esa distancia se dibuja de otra manera (los árboles) o no se ve. */
const SKIPPED = /^(tree|grass|garden|set|terrain)/;

/**
 * Los trozos de media distancia: las mismas fachadas, aceras y farolas que de cerca, pero sin lo que no llena
 * un píxel, sin sombra propia y en lotes. Todo un anillo cuesta unas decenas de llamadas de dibujo.
 */
export class Middle {
  readonly root = new THREE.Group();
  private readonly batches: Batches;
  private readonly made = new Map<string, Batched[]>();

  constructor(private readonly mats: Materials, glass: THREE.Material) {
    this.root.name = 'middle';
    this.batches = new Batches(this.root, PAGE, new Map([[mats.window as THREE.Material, glass]]));
  }

  has(key: string): boolean {
    return this.made.has(key);
  }

  /** Prepara un trozo ya montado, pieza a pieza. */
  *make(chunk: WorldChunk): Generator<void, void, void> {
    const pieces: Batched[] = [];
    const thinner = new Thinner(this.mats.paintwork, LEAST_M, THIN_M);
    for (const child of chunk.root.children) {
      if (SKIPPED.test(child.name) || child instanceof THREE.Mesh) continue;
      // Puede estar apagado, a la espera de subir a la gráfica.
      for (const part of child.children) {
        thinner.add(part);
        yield;
      }
    }
    for (const { geometry, material } of thinner.pieces()) {
      const piece = this.batches.add(geometry, material);
      piece.on = false;
      pieces.push(piece);
      yield;
    }
    this.made.set(chunk.key, pieces);
  }

  show(key: string, on: boolean): void {
    for (const piece of this.made.get(key) ?? []) piece.on = on;
  }

  drop(key: string): void {
    for (const piece of this.made.get(key) ?? []) this.batches.drop(piece);
    this.made.delete(key);
  }

  cull(frustum: THREE.Frustum): void {
    this.batches.cull(frustum);
  }

  warm(): boolean {
    return this.batches.warm();
  }
}
