import * as THREE from 'three';
import { createWeaponModel } from '../game/weaponView';
import { Printer } from './printer';

/** Lo que se ve en grande en el mostrador, y los coches, que solo salen pequeños en el móvil. */
const W = 640;
const H = 400;
const SMALL = 0.5;

const solid = (color: number, roughness = 0.6, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });

function piece(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, rx = 0, rz = 0): void {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, 0, rz);
  group.add(mesh);
}

const cylinder = (top: number, bottom: number, height: number): THREE.CylinderGeometry => new THREE.CylinderGeometry(top, bottom, height, 28);
const box = (x: number, y: number, z: number): THREE.BoxGeometry => new THREE.BoxGeometry(x, y, z);

/** Bodegones de lo que se vende y no es un arma. */
const STILLS: Record<string, (g: THREE.Group) => void> = {
  ammo_9mm(g) {
    piece(g, box(0.8, 0.42, 0.46), solid(0x7c2f24, 0.85));
    piece(g, box(0.81, 0.13, 0.47), solid(0xe5d6b4, 0.85), 0, 0.02);
    for (let i = 0; i < 4; i += 1) {
      piece(g, cylinder(0.055, 0.055, 0.2), solid(0xc99a3f, 0.3, 0.8), 0.55 + (i % 2) * 0.14, -0.11, 0.12 - Math.floor(i / 2) * 0.17);
      piece(g, new THREE.SphereGeometry(0.052, 16, 12), solid(0xa8693d, 0.35, 0.7), 0.55 + (i % 2) * 0.14, 0, 0.12 - Math.floor(i / 2) * 0.17);
    }
  },
  ammo_shells(g) {
    piece(g, box(0.7, 0.4, 0.5), solid(0x2f4a37, 0.85));
    piece(g, box(0.71, 0.12, 0.51), solid(0xe5d6b4, 0.85), 0, 0.02);
    for (let i = 0; i < 3; i += 1) {
      piece(g, cylinder(0.075, 0.075, 0.26), solid(0xb0382c, 0.45), 0.55 + i * 0.17, -0.03, 0.1);
      piece(g, cylinder(0.08, 0.08, 0.08), solid(0xc99a3f, 0.3, 0.8), 0.55 + i * 0.17, -0.16, 0.1);
    }
  },
  water(g) {
    const clear = new THREE.MeshStandardMaterial({ color: 0x9fc9dc, roughness: 0.12, transparent: true, opacity: 0.72 });
    piece(g, cylinder(0.17, 0.17, 0.62), clear);
    piece(g, cylinder(0.06, 0.17, 0.16), clear, 0, 0.39);
    piece(g, cylinder(0.065, 0.065, 0.08), solid(0x2c6e9c, 0.5), 0, 0.5);
    piece(g, cylinder(0.173, 0.173, 0.2), solid(0xf2efe6, 0.7), 0, 0.02);
  },
  orange(g) {
    for (const [x, y, z] of [[-0.2, 0, 0], [0.18, 0, 0.08], [0, 0, -0.24], [0, 0.28, -0.04]] as const) {
      piece(g, new THREE.SphereGeometry(0.19, 28, 20), solid(0xe0832a, 0.7), x, y, z);
      piece(g, cylinder(0.012, 0.012, 0.04), solid(0x4b5a2c), x, y + 0.19, z);
    }
  },
  sandwich(g) {
    const crust = solid(0xc98d4b, 0.85);
    const loaf = new THREE.CapsuleGeometry(0.17, 0.7, 8, 20);
    for (const y of [0.12, -0.12]) {
      const mesh = new THREE.Mesh(loaf, crust);
      mesh.rotation.z = Math.PI / 2;
      mesh.scale.set(0.62, 1, 1);
      mesh.position.y = y;
      g.add(mesh);
    }
    piece(g, box(0.84, 0.045, 0.4), solid(0x9a2f2c, 0.5), 0, 0.01);
    piece(g, box(0.8, 0.03, 0.43), solid(0xe9d590, 0.6), 0, -0.035);
  },
  medkit(g) {
    piece(g, box(0.8, 0.5, 0.28), solid(0xb4352b, 0.55));
    piece(g, box(0.3, 0.09, 0.3), solid(0xf4f0e6, 0.6));
    piece(g, box(0.09, 0.3, 0.3), solid(0xf4f0e6, 0.6));
    piece(g, new THREE.TorusGeometry(0.12, 0.025, 10, 24, Math.PI), solid(0x2a2626, 0.6), 0, 0.25);
  },
  beer(g) {
    piece(g, cylinder(0.19, 0.15, 0.56), solid(0xd99a22, 0.15));
    piece(g, cylinder(0.2, 0.2, 0.1), solid(0xf6f1e2, 0.9), 0, 0.32);
  },
  wine(g) {
    const glass = solid(0xd8ecef, 0.08);
    piece(g, cylinder(0.19, 0.2, 0.02), glass, 0, -0.38);
    piece(g, cylinder(0.02, 0.02, 0.34), glass, 0, -0.2);
    piece(g, cylinder(0.2, 0.1, 0.24), solid(0x5a1024, 0.12), 0, 0.08);
    piece(g, cylinder(0.19, 0.2, 0.14), glass, 0, 0.27);
  },
  rum(g) {
    piece(g, cylinder(0.18, 0.15, 0.6), solid(0x4a2412, 0.12));
    for (const [x, y, z, t] of [[-0.05, 0.3, 0.02, 0.3], [0.07, 0.33, -0.04, 0.9]] as const) piece(g, box(0.11, 0.11, 0.11), solid(0xe8f4f8, 0.1), x, y, z, t, t);
    piece(g, new THREE.TorusGeometry(0.1, 0.035, 10, 24), solid(0xe8d84a, 0.6), 0.2, 0.33);
  },
  shot(g) {
    piece(g, cylinder(0.14, 0.12, 0.05), solid(0xd8ecef, 0.08), 0, -0.2);
    piece(g, cylinder(0.17, 0.14, 0.26), solid(0xa8692a, 0.12), 0, -0.04);
  },
  soda(g) {
    piece(g, cylinder(0.17, 0.13, 0.56), solid(0xb5522a, 0.15));
    for (const [x, y, z, t] of [[-0.05, 0.27, 0.02, 0.3], [0.07, 0.3, -0.04, 0.9], [0, 0.33, 0.07, 1.6]] as const) piece(g, box(0.1, 0.1, 0.1), solid(0xe8f4f8, 0.1), x, y, z, t, t);
    piece(g, cylinder(0.016, 0.016, 0.5), solid(0xf0ece0, 0.6), 0.08, 0.34, 0, 0, -0.3);
  },
  cocktail(g) {
    const glass = solid(0xd8ecef, 0.08);
    piece(g, cylinder(0.2, 0.2, 0.02), glass, 0, -0.36);
    piece(g, cylinder(0.022, 0.022, 0.34), glass, 0, -0.19);
    piece(g, cylinder(0.32, 0.03, 0.3), solid(0x38c8a8, 0.15), 0, 0.12);
    piece(g, new THREE.TorusGeometry(0.13, 0.035, 10, 24), solid(0xf0a030, 0.6), 0.26, 0.28);
    piece(g, cylinder(0.012, 0.012, 0.4), solid(0xe04a8a, 0.5), -0.08, 0.3, 0, 0, 0.4);
  },
  coffee(g) {
    const china = solid(0xf3efe5, 0.3);
    piece(g, cylinder(0.42, 0.3, 0.05), china, 0, -0.2);
    piece(g, cylinder(0.22, 0.14, 0.3), china);
    piece(g, cylinder(0.2, 0.2, 0.01), solid(0x3b2214, 0.4), 0, 0.148);
    piece(g, new THREE.TorusGeometry(0.09, 0.025, 10, 24), china, 0.24, 0.01);
  },
  tortilla(g) {
    piece(g, cylinder(0.56, 0.44, 0.05), solid(0xe9e4d8, 0.4), 0, -0.12);
    piece(g, new THREE.CylinderGeometry(0.36, 0.36, 0.17, 36, 1, false, 0.55, 5.3), solid(0xd9a033, 0.75));
    piece(g, new THREE.CylinderGeometry(0.363, 0.363, 0.02, 36, 1, false, 0.55, 5.3), solid(0xa9671f, 0.8), 0, 0.085);
  },
  migas(g) {
    piece(g, cylinder(0.48, 0.3, 0.2), solid(0x9a5230, 0.6), 0, -0.1);
    for (let i = 0; i < 46; i += 1) {
      const a = i * 2.4;
      const r = 0.055 * Math.sqrt(i);
      piece(g, box(0.08, 0.06, 0.07), solid(i % 6 === 0 ? 0xa33a22 : i % 9 === 0 ? 0x4f7a34 : 0xd6a561, 0.9), Math.cos(a) * r, 0.05 - r * 0.14 + (i % 3) * 0.015, Math.sin(a) * r, i, a);
    }
  },
  cash(g) {
    for (let i = 0; i < 3; i += 1) {
      piece(g, box(0.72, 0.11, 0.36), solid([0x6a9a6a, 0xc98a5a, 0x7a9ab8][i]!, 0.85), i * 0.05 - 0.05, i * 0.13 - 0.12, 0, 0, i * 0.03);
      piece(g, box(0.14, 0.115, 0.37), solid(0xf2ecdc, 0.8), i * 0.05 - 0.05, i * 0.13 - 0.12, 0, 0, i * 0.03);
    }
  },
  loot(g) {
    const bag = new THREE.CapsuleGeometry(0.24, 0.5, 8, 24);
    piece(g, bag, solid(0x3a4048, 0.8), 0, 0, 0, 0, Math.PI / 2);
    for (const x of [-0.18, 0.18]) piece(g, new THREE.TorusGeometry(0.245, 0.02, 8, 32), solid(0x1a1c20, 0.7), x, 0, 0, 0, 0);
    piece(g, new THREE.TorusGeometry(0.2, 0.022, 8, 24, Math.PI), solid(0x1a1c20, 0.7), 0, 0.2);
  },
  person(g) {
    piece(g, new THREE.SphereGeometry(0.17, 28, 20), solid(0xd6a27a, 0.7), 0, 0.32);
    piece(g, new THREE.SphereGeometry(0.178, 28, 14, 0, Math.PI * 2, 0, 1.3), solid(0x3a2a20, 0.9), 0, 0.335, -0.015);
    piece(g, new THREE.CapsuleGeometry(0.23, 0.22, 8, 24), solid(0x4a6a8a, 0.85), 0, -0.13);
  },
  round(g) {
    for (const [x, z] of [[-0.3, 0], [0, 0.14], [0.3, 0]] as const) {
      piece(g, cylinder(0.13, 0.1, 0.4), solid(0xd9992b, 0.2), x, 0, z);
      piece(g, cylinder(0.135, 0.13, 0.07), solid(0xfaf4e2, 0.9), x, 0.23, z);
    }
  },
};

/** Miniaturas de los modelos del juego, retratadas una sola vez. */
export class Thumbs {
  private readonly shots = new Map<string, string>();

  /** Imagen de un artículo, o cadena vacía si no hay modelo. */
  get(id: string): string {
    return this.shots.get(id) ?? '';
  }

  /** Lo retrata todo con un visor propio y lo cierra. Uno por paso, para repartirlos entre fotogramas. */
  async *shoot(weapons: readonly string[], cars: ReadonlyMap<string, THREE.Object3D> = new Map()): AsyncGenerator<void, void, void> {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    // Preguntar por los fallos obliga a esperar a que cada sombreador acabe de compilarse.
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    renderer.setSize(W, H, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.5;
    const printer = new Printer((id, file) => { this.shots.set(id, URL.createObjectURL(file)); });
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x8a8278, 3.2));
    const key = new THREE.DirectionalLight(0xffe7c4, 5);
    key.position.set(-1.4, 2.4, 2.2);
    const rim = new THREE.DirectionalLight(0xbfd4ff, 5);
    rim.position.set(2, 1, -2);
    scene.add(key, rim);
    const camera = new THREE.PerspectiveCamera(24, W / H, 0.01, 50);
    const shot = async (id: string, subject: THREE.Object3D, from: THREE.Vector3): Promise<void> => {
      const bounds = new THREE.Box3().setFromObject(subject);
      const centre = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const [wide, deep] = Math.abs(from.x) > Math.abs(from.z) ? [size.z, size.x] : [size.x, size.z];
      const reach = Math.max(wide / (W / H), size.y) * 0.5 + deep * 0.12;
      camera.position.copy(centre).addScaledVector(from.normalize(), (reach * 1.22) / Math.tan((12 * Math.PI) / 180) + deep / 2);
      camera.lookAt(centre);
      scene.add(subject);
      await renderer.compileAsync(scene, camera);
      renderer.render(scene, camera);
      await printer.print(id, renderer.domElement);
      scene.remove(subject);
    };
    for (const id of weapons) {
      const model = createWeaponModel(id);
      // En la mano el cañón mira a +Y: se tumba, de perfil y con la boca a la izquierda.
      model.rotation.x = -Math.PI / 2 + 0.22;
      await shot(id, model, new THREE.Vector3(-1, 0.16, -0.1));
      yield;
    }
    for (const [id, build] of Object.entries(STILLS)) {
      const group = new THREE.Group();
      build(group);
      await shot(id, group, new THREE.Vector3(-0.3, 0.55, 1));
      yield;
    }
    renderer.setSize(W * SMALL, H * SMALL, false);
    for (const [id, car] of cars) {
      await shot(id, car, new THREE.Vector3(-1, 0.42, 0.85));
      yield;
    }
    renderer.dispose();
    yield;
    renderer.forceContextLoss();
    void printer.close();
  }
}
