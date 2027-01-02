import * as THREE from 'three';
import { pieceOf } from '../estate/catalog';
import type { Materials } from '../render/materials';
import { buildPiece } from '../world/estate/pieces';

const [W, H] = [176, 132];

/**
 * Retratos de los muebles del catálogo, hechos según se piden y de uno en uno. Usan un visor propio que se abre al
 * decorar y se cierra al acabar; las fotos ya hechas se conservan.
 */
export class PieceShots {
  private readonly shots = new Map<string, string>();
  private readonly waiting: { key: string; tell: (url: string) => void }[] = [];
  private viewer: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;
  private working = false;

  constructor(private readonly mats: Materials) {}

  /** Da la foto cuando esté; si ya la hay, al momento. */
  get(piece: string, tint: number, tell: (url: string) => void): void {
    const key = `${piece}:${tint}`;
    const done = this.shots.get(key);
    if (done) tell(done);
    else {
      this.waiting.push({ key, tell });
      void this.work();
    }
  }

  /** Deja de retratar lo que ya no está a la vista. */
  forget(): void {
    this.waiting.length = 0;
  }

  close(): void {
    this.forget();
    this.viewer?.renderer.dispose();
    this.viewer?.renderer.forceContextLoss();
    this.viewer = null;
  }

  private open(): NonNullable<PieceShots['viewer']> {
    if (this.viewer) return this.viewer;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(W, H, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.35;
    const scene = new THREE.Scene();
    const key = new THREE.DirectionalLight(0xffe7c4, 4);
    key.position.set(-1.2, 2.4, 2);
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x8a8278, 3), key);
    return this.viewer = { renderer, scene, camera: new THREE.PerspectiveCamera(22, W / H, 0.01, 60) };
  }

  private async work(): Promise<void> {
    if (this.working) return;
    this.working = true;
    while (this.waiting.length > 0) {
      await new Promise((resolve) => { requestAnimationFrame(resolve); });
      const next = this.waiting.shift();
      if (!next) break;
      const known = this.shots.get(next.key);
      if (known) next.tell(known);
      else await this.shoot(next.key, next.tell);
    }
    this.working = false;
  }

  private async shoot(key: string, tell: (url: string) => void): Promise<void> {
    const [id, tint] = key.split(':');
    const { renderer, scene, camera } = this.open();
    const subject = buildPiece(this.mats, id!, Number(tint));
    const flat = pieceOf(id!)?.rest === 'rug';
    const box = new THREE.Box3().setFromObject(subject);
    const centre = box.getCenter(new THREE.Vector3());
    const reach = box.getBoundingSphere(new THREE.Sphere()).radius;
    const wall = pieceOf(id!)?.rest === 'wall';
    camera.position.copy(centre).addScaledVector(new THREE.Vector3(wall ? -0.25 : -0.6, flat ? 1.6 : wall ? 0.15 : 0.62, 1).normalize(), (reach * 0.98) / Math.sin((11 * Math.PI) / 180));
    camera.lookAt(centre);
    scene.add(subject);
    await renderer.compileAsync(scene, camera);
    if (this.viewer?.renderer === renderer) {
      renderer.render(scene, camera);
      await new Promise<void>((resolve) => renderer.domElement.toBlob((image) => {
        if (image) {
          const url = URL.createObjectURL(image);
          this.shots.set(key, url);
          tell(url);
        }
        resolve();
      }));
    }
    scene.remove(subject);
    subject.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }
}
