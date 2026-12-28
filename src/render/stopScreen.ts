import * as THREE from 'three';
import type { BusStopDef } from '../world/zone';

const W = 0.98;
const H = 0.36;
const PX = 384;
const ROWS = 3;

/** Panel luminoso de la marquesina: qué líneas vienen y en cuánto. Hay uno solo, que está siempre en la parada más cercana. */
export class StopScreen {
  readonly root = new THREE.Group();
  private readonly c: CanvasRenderingContext2D;
  private readonly map: THREE.CanvasTexture;
  private shown = '';

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = PX;
    canvas.height = Math.round((PX * H) / W);
    this.c = canvas.getContext('2d')!;
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    const box = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, H + 0.08, 0.09), new THREE.MeshStandardMaterial({ color: 0x1d2023, roughness: 0.5, metalness: 0.4 }));
    const lit = new THREE.MeshBasicMaterial({ map: this.map, toneMapped: false });
    this.root.add(box);
    for (const way of [0, Math.PI]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), lit);
      face.rotation.y = way;
      face.position.z = way ? -0.047 : 0.047;
      this.root.add(face);
    }
    this.root.visible = false;
  }

  /** Lo cuelga del techo de una marquesina; `y`, altura de la acera. */
  hang(stop: BusStopDef, y: number): void {
    const [sin, cos] = [Math.sin(stop.angle), Math.cos(stop.angle)];
    // Bajo el borde delantero del techo, de través para leerlo desde la acera y desde el banco.
    const [x, z] = [1.25, -0.95];
    this.root.position.set(stop.x - cos * x + sin * z, y + 2.2, stop.z + sin * x + cos * z);
    this.root.rotation.y = stop.angle;
    this.root.visible = true;
  }

  hide(): void {
    this.root.visible = false;
  }

  write(rows: readonly (readonly [string, string])[]): void {
    const text = rows.slice(0, ROWS);
    const key = text.join('|');
    if (key === this.shown) return;
    this.shown = key;
    const { c } = this;
    const { width, height } = c.canvas;
    c.fillStyle = '#0c0b09';
    c.fillRect(0, 0, width, height);
    c.fillStyle = '#ffb12e';
    c.textBaseline = 'middle';
    c.font = '700 40px "Bahnschrift", "Arial Narrow", Arial, sans-serif';
    text.forEach(([left, right], i) => {
      const y = (height / ROWS) * (i + 0.53);
      c.textAlign = 'left';
      c.fillText(left, 14, y, right ? width * 0.6 : width - 28);
      c.textAlign = 'right';
      c.fillText(right, width - 14, y, width * 0.42);
    });
    this.map.needsUpdate = true;
  }
}
