import * as THREE from 'three';

/**
 * Modelos procedurales low-poly de las armas.
 *
 * Convención para el arma en la mano: el puño queda cerca del origen, el cañón
 * apunta hacia +Y y la parte superior del arma mira a +Z. Con esa convención
 * el grupo se cuelga del hueso `ElbowRight` (que en la pose de apuntado apunta
 * hacia delante) y el arma sigue la animación del brazo.
 */

const materials = new Map<string, THREE.MeshStandardMaterial>();

function mat(color: number, roughness = 0.6, metalness = 0): THREE.MeshStandardMaterial {
  const key = `${color}:${roughness.toFixed(2)}:${metalness.toFixed(2)}`;
  let material = materials.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    materials.set(key, material);
  }
  return material;
}

const GUNMETAL = () => mat(0x23272c, 0.42, 0.55);
const STEEL = () => mat(0x8b939c, 0.34, 0.78);
const BLADE = () => mat(0xc7d1da, 0.24, 0.86);
const WOOD_DARK = () => mat(0x4a2f1e, 0.72);
const WOOD_LIGHT = () => mat(0x7a5634, 0.68);
const TAPE = () => mat(0x1b1c1f, 0.9);
const BRASS = () => mat(0xc9a43f, 0.35, 0.7);

function addBox(
  parent: THREE.Object3D,
  sx: number,
  sy: number,
  sz: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function addCylinder(
  parent: THREE.Object3D,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  radial = 8,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radial), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/** Arma genérica si llegara un id desconocido (no debería ocurrir). */
function buildFallback(group: THREE.Group): void {
  addBox(group, 0.04, 0.22, 0.06, 0, 0.1, 0, GUNMETAL());
}

/** Crea el modelo de un arma del catálogo. Cada llamada devuelve un grupo nuevo. */
export function createWeaponModel(weaponId: string): THREE.Group {
  const group = new THREE.Group();
  group.name = `weapon-${weaponId}`;

  switch (weaponId) {
    case 'knife': {
      addCylinder(group, 0.017, 0.019, 0.1, 0, 0.0, 0, WOOD_DARK());
      addCylinder(group, 0.021, 0.021, 0.018, 0, -0.055, 0, TAPE());
      addBox(group, 0.064, 0.016, 0.05, 0, 0.058, 0, GUNMETAL());
      addBox(group, 0.014, 0.22, 0.042, 0, 0.175, 0.004, BLADE());
      const tip = addBox(group, 0.012, 0.05, 0.026, 0, 0.305, 0.012, BLADE());
      tip.rotation.x = -0.25;
      break;
    }
    case 'bat': {
      addCylinder(group, 0.027, 0.016, 0.78, 0, 0.28, 0, WOOD_LIGHT(), 10);
      addCylinder(group, 0.02, 0.02, 0.2, 0, -0.09, 0, TAPE());
      addCylinder(group, 0.025, 0.025, 0.028, 0, -0.2, 0, WOOD_DARK());
      break;
    }
    case 'pistol':
    case 'pistol_unregistered': {
      const unregistered = weaponId === 'pistol_unregistered';
      const metal = unregistered ? mat(0x363027, 0.55, 0.4) : GUNMETAL();
      addBox(group, 0.036, 0.21, 0.058, 0, 0.112, 0.022, metal);
      addBox(group, 0.032, 0.15, 0.036, 0, 0.082, -0.012, unregistered ? TAPE() : mat(0x30353b, 0.5, 0.4));
      const grip = addBox(group, 0.032, 0.085, 0.05, 0, -0.02, -0.032, unregistered ? WOOD_DARK() : mat(0x2a2d31, 0.82));
      grip.rotation.x = -0.22;
      addCylinder(group, 0.011, 0.011, 0.035, 0, 0.232, 0.022, STEEL(), 8);
      addBox(group, 0.008, 0.012, 0.012, 0, 0.218, 0.052, STEEL());
      addBox(group, 0.008, 0.012, 0.012, 0, 0.012, 0.052, STEEL());
      if (unregistered) {
        // Cinta aislante en el arma: se nota que no viene de la armería.
        addBox(group, 0.04, 0.05, 0.064, 0, 0.13, 0.022, TAPE());
      }
      break;
    }
    case 'shotgun': {
      const stock = addBox(group, 0.046, 0.27, 0.075, 0, -0.11, -0.025, WOOD_DARK());
      stock.rotation.x = 0.22;
      addBox(group, 0.052, 0.2, 0.08, 0, 0.055, 0.018, GUNMETAL());
      addCylinder(group, 0.019, 0.019, 0.52, 0, 0.4, 0.032, STEEL(), 10);
      addCylinder(group, 0.014, 0.014, 0.36, 0, 0.25, 0.004, GUNMETAL(), 8);
      addBox(group, 0.062, 0.15, 0.058, 0, 0.26, -0.03, WOOD_LIGHT());
      addBox(group, 0.02, 0.05, 0.02, 0, 0.67, 0.05, BRASS());
      break;
    }
    case 'smg': {
      addBox(group, 0.052, 0.32, 0.078, 0, 0.12, 0.02, GUNMETAL());
      addCylinder(group, 0.014, 0.014, 0.17, 0, 0.36, 0.028, STEEL(), 8);
      addBox(group, 0.036, 0.16, 0.05, 0, -0.07, 0.008, GUNMETAL());
      const grip = addBox(group, 0.034, 0.075, 0.04, 0, -0.02, -0.05, mat(0x202327, 0.85));
      grip.rotation.x = -0.2;
      addBox(group, 0.03, 0.065, 0.16, 0, 0.09, -0.085, mat(0x2c3137, 0.55, 0.45));
      addBox(group, 0.03, 0.09, 0.05, 0, 0.24, -0.06, mat(0x202327, 0.85));
      addBox(group, 0.012, 0.025, 0.02, 0, 0.3, 0.065, STEEL());
      break;
    }
    default:
      buildFallback(group);
  }

  group.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.castShadow = false;
      node.receiveShadow = false;
    }
  });
  group.userData.weaponId = weaponId;
  return group;
}

/**
 * Alijo visible en el suelo: maletín abierto con el arma y un aro dorado que
 * señala que se puede recoger con `F`.
 */
export function createWeaponPickupModel(weaponId: string): THREE.Group {
  const root = new THREE.Group();
  root.name = `pickup-${weaponId}`;

  const caseMat = mat(0x22282b, 0.86);
  const trim = mat(0x454c52, 0.5, 0.35);
  const foam = mat(0x15181b, 0.92);

  const markerMat = new THREE.MeshBasicMaterial({
    color: 0xd9a441,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 28), markerMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  root.add(ring);

  // Maletín rígido abierto.
  addBox(root, 0.64, 0.035, 0.36, 0, 0.018, 0, trim);
  addBox(root, 0.62, 0.13, 0.34, 0, 0.1, 0, caseMat);
  addBox(root, 0.55, 0.03, 0.27, 0, 0.165, 0, foam);
  addBox(root, 0.09, 0.035, 0.03, 0, 0.1, 0.18, trim);

  const lid = addBox(root, 0.62, 0.04, 0.34, 0, 0.3, -0.24, caseMat);
  lid.rotation.x = -1.12;
  addBox(lid, 0.55, 0.012, 0.27, 0, 0, 0.02, foam).position.set(0, -0.026, 0);

  // Arma tumbada sobre la espuma, con el cañón hacia +X.
  const weapon = createWeaponModel(weaponId);
  weapon.rotation.z = -Math.PI / 2;
  weapon.position.set(-0.05, 0.2, 0.01);
  weapon.scale.setScalar(1.22);
  root.add(weapon);

  // Munición suelta junto al arma.
  for (let i = 0; i < 3; i += 1) {
    addCylinder(root, 0.012, 0.012, 0.05, 0.24 + i * 0.035, 0.2, 0.08, BRASS(), 6);
  }

  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.castShadow = node !== ring && node !== lid;
      node.receiveShadow = false;
    }
  });
  return root;
}
