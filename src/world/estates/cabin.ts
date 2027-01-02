import * as THREE from 'three';
import { bakeMetricUv, type Materials } from '../../render/materials';
import { mergeStatic } from '../../render/merge';
import { box } from '../kit';

/** Hueco del ascensor: ancho y fondo, y a cuánto del centro del vestíbulo y del muro queda el del portal. Las puertas dan a +Z. */
export const LIFT = { w: 1.74, d: 1.62, along: 0.5, off: 0.03 } as const;
const HIGH = 2.24;
const OPEN = 0.84;
const TALL = 2.02;
const TOP = 2.4;

const steel = (mats: Materials): THREE.Material => mats.solid(0xb9bdbf, 0.32, 0.75);
const dark = (mats: Materials): THREE.Material => mats.solid(0x23282b, 0.4, 0.3);

/** La caja de obra en la que va la cabina, con su marco y el botón de llamada. */
export function liftShaft(g: THREE.Group, mats: Materials): void {
  const { w, d } = LIFT;
  const stone = mats.solid(0xb3a999, 0.35);
  for (const s of [-1, 1]) {
    box(g, 0.05, TOP, d, s * (w / 2 - 0.025), TOP / 2, 0, stone);
    box(g, (w - OPEN) / 2, TOP, 0.05, s * (OPEN / 2 + (w - OPEN) / 4), TOP / 2, d / 2 - 0.025, stone);
    box(g, 0.05, TALL + 0.05, 0.08, s * (OPEN / 2 + 0.02), (TALL + 0.05) / 2, d / 2 - 0.02, steel(mats));
  }
  box(g, w, TOP, 0.05, 0, TOP / 2, -d / 2 + 0.025, stone);
  box(g, w, 0.03, d, 0, TOP - 0.015, 0, stone);
  box(g, OPEN, TOP - TALL, 0.05, 0, (TOP + TALL) / 2, d / 2 - 0.025, stone);
  box(g, OPEN + 0.14, 0.05, 0.08, 0, TALL + 0.05, d / 2 - 0.02, steel(mats));
  box(g, 0.09, 0.2, 0.02, OPEN / 2 + 0.2, 1.14, d / 2 + 0.008, steel(mats));
  box(g, 0.036, 0.036, 0.012, OPEN / 2 + 0.2, 1.17, d / 2 + 0.02, mats.solid(0xf0d27a, 0.4));
}

const W = 128;
const H = 64;

/** La cabina: paneles de madera, espejo, pasamanos, botonera y dos hojas que corren. */
export class LiftCar {
  readonly root = new THREE.Group();
  readonly display: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly leaves: THREE.Group[] = [];
  private readonly ink: CanvasRenderingContext2D;
  private readonly map: THREE.CanvasTexture;
  private shown = '';

  constructor(mats: Materials) {
    const { w, d } = LIFT;
    const inner = new THREE.Group();
    const wood = mats.timber(0x7a5a3e, 0.45);
    const [iw, id] = [w - 0.14, d - 0.2];
    const back = -d / 2 + 0.07;
    box(inner, iw, 0.03, id, 0, 0.005, 0, mats.solid(0x4b4a47, 0.35));
    box(inner, iw, 0.03, id, 0, HIGH, 0, mats.solid(0xdedbd2, 0.6));
    for (const s of [-1, 1]) box(inner, 0.02, HIGH, id, s * (iw / 2), HIGH / 2, 0, wood);
    box(inner, iw, HIGH, 0.02, 0, HIGH / 2, back, wood);
    // Espejo del fondo, rodapié y pasamanos.
    box(inner, iw - 0.3, 1.1, 0.01, 0, 1.5, back + 0.016, mats.solid(0xa9c0c6, 0.05, 0.6));
    box(inner, iw, 0.09, 0.012, 0, 0.06, back + 0.016, steel(mats));
    for (const s of [-1, 1]) {
      box(inner, 0.012, 0.09, id, s * (iw / 2 - 0.016), 0.06, 0, steel(mats));
      for (const y of [0.78, 1.52]) box(inner, 0.006, 0.008, id, s * (iw / 2 - 0.012), y, 0, dark(mats));
    }
    box(inner, iw - 0.24, 0.035, 0.035, 0, 0.92, back + 0.07, steel(mats));
    for (const s of [-1, 1]) box(inner, 0.03, 0.03, 0.06, s * (iw / 2 - 0.24), 0.92, back + 0.04, steel(mats));
    // Luz: un cuadro en el techo.
    box(inner, iw - 0.5, 0.012, id - 0.5, 0, HIGH - 0.02, 0, mats.curtain);
    // Jambas y dintel por dentro.
    const front = d / 2 - 0.11;
    for (const s of [-1, 1]) box(inner, (iw - OPEN) / 2, HIGH, 0.02, s * (OPEN / 2 + (iw - OPEN) / 4), HIGH / 2, front, steel(mats));
    box(inner, OPEN, HIGH - TALL, 0.02, 0, (HIGH + TALL) / 2, front, steel(mats));
    // Botonera.
    const bx = iw / 2 - 0.02;
    box(inner, 0.014, 0.62, 0.2, bx, 1.2, front - 0.24, steel(mats));
    for (let i = 0; i < 14; i += 1) box(inner, 0.01, 0.026, 0.026, bx - 0.01, 0.98 + Math.floor(i / 2) * 0.056, front - 0.275 + (i % 2) * 0.07, mats.solid(i === 13 ? 0xf0d27a : 0xf1efe9, 0.4));
    bakeMetricUv(inner);
    mergeStatic(inner, mats.paintwork);
    this.root.add(inner);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    this.ink = canvas.getContext('2d')!;
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.display = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.085), new THREE.MeshBasicMaterial({ map: this.map, toneMapped: false }));
    this.display.position.set(bx - 0.009, 1.44, front - 0.24);
    this.display.rotation.y = -Math.PI / 2;
    // Otra junto a las puertas, que es adonde se mira.
    const facing = this.display.clone();
    facing.position.set(OPEN / 2 + 0.19, 1.62, front - 0.012);
    facing.rotation.y = Math.PI;
    this.root.add(this.display, facing);

    for (const s of [-1, 1]) {
      const leaf = new THREE.Group();
      box(leaf, OPEN / 2 + 0.01, TALL, 0.025, 0, TALL / 2 + 0.01, d / 2 - 0.07, steel(mats));
      box(leaf, 0.012, TALL, 0.028, -s * (OPEN / 4 - 0.002), TALL / 2 + 0.01, d / 2 - 0.07, dark(mats));
      bakeMetricUv(leaf);
      mergeStatic(leaf, mats.paintwork);
      this.leaves.push(leaf);
      this.root.add(leaf);
    }
    this.root.visible = false;
    this.slide(0);
    this.show('0');
  }

  place(at: { x: number; y: number; z: number }, face: number): void {
    this.root.position.set(at.x, at.y, at.z);
    this.root.rotation.y = face;
  }

  /** 0, cerradas; 1, abiertas del todo. */
  slide(open: number): void {
    const eased = open * open * (3 - 2 * open);
    this.leaves.forEach((leaf, i) => { leaf.position.x = (i ? 1 : -1) * (OPEN / 4 + eased * (OPEN / 2 - 0.02)); });
  }

  /** Lo que pone la pantalla. */
  show(text: string): void {
    if (text === this.shown) return;
    this.shown = text;
    const { ink } = this;
    ink.fillStyle = '#120d0b';
    ink.fillRect(0, 0, W, H);
    ink.fillStyle = '#ff5a3c';
    ink.font = 'bold 50px monospace';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.fillText(text, W / 2, H / 2 + 3);
    this.map.needsUpdate = true;
  }
}
