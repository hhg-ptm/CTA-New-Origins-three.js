/**
 * Foto de la pantalla de carga: alguien sentado en las letras del mirador de la
 * Montaña mirando Cáceres al atardecer. La ciudad es la del juego, con sus fachadas,
 * tejados y árboles, vista desde el sitio de verdad. Se rehace con
 * `node tools/portada/foto.mjs`.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { installGrade } from '../../src/render/grade';
import { bakeMetricUv, Materials } from '../../src/render/materials';
import { installMist, mistUniforms } from '../../src/render/mist';
import { dressFigure, PLAYER_OUTFIT } from '../../src/render/outfit';
import { roundedBox } from '../../src/render/roundedBox';
import { CloudMap, createSky } from '../../src/render/sky';
import { painted } from '../../src/render/paintAhead';
import { Distance } from '../../src/world/distance';
import { buildHorizon } from '../../src/world/horizon';
import { scatterGrass } from '../../src/world/vegetation';
import { World } from '../../src/world/world';
import { CACERES } from '../../src/world/zones/caceres';

const RAD = Math.PI / 180;
/** Rumbo al que mira la cámara y rumbo del sol, en grados desde el norte: en invierno se pone a la izquierda y da de lado a las fachadas. */
const VIEW = 305;
const SUN = 246;
const SUN_UP = 13;
/** Desde dónde se ve la ciudad: el pretil de poniente de la explanada. */
const EYE = new THREE.Vector3(2259, 146, 787);
/** Como un teleobjetivo: ángulo de alto con el que se ve la ciudad. El primer plano va con el suyo. */
const TELE = 9;
/** Centro del casco y trozos a cada lado que se montan con sus fachadas de verdad. */
const TOWN = { x: 760, z: -190, reach: 21 };
const OUT = { w: 1920, h: 1080 };

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(OUT.w * 2, OUT.h * 2, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
installGrade(renderer);
renderer.toneMappingExposure = 1.25;
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);
installMist();
const scene = new THREE.Scene();
const HORIZON = new THREE.Color(0xf0b488);
const ZENITH = new THREE.Color(0x3f66b8);
scene.fog = new THREE.Fog(HORIZON, 25, 75);
const toSun = new THREE.Vector3(Math.sin((SUN - VIEW) * RAD) * Math.cos(SUN_UP * RAD), Math.sin(SUN_UP * RAD), -Math.cos((SUN - VIEW) * RAD) * Math.cos(SUN_UP * RAD));
const clouds = new CloudMap();
clouds.clock.value = 26;
while (!clouds.ready) clouds.update(renderer, 0, 0.12, toSun);
const sky = createSky(HORIZON, toSun, clouds);
const skyLook = (sky.material as THREE.ShaderMaterial).uniforms;
skyLook.zenith!.value = ZENITH;
(skyLook.sunColor!.value as THREE.Color).set(0xffa860);
const skyOnly = new THREE.Scene();
skyOnly.add(createSky(HORIZON, toSun));
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(skyOnly).texture;
scene.environmentIntensity = 0.55;
scene.add(sky);
mistUniforms.uMistFocus.value.set(0, 0, 0, 40);
mistUniforms.uMistAir.value.set(0.00026, 0, 0);
mistUniforms.uMistSunDir.value.copy(toSun);
mistUniforms.uMistSunColor.value.set(1, 0.8, 0.6);

scene.add(new THREE.HemisphereLight(0x9aa6e6, 0x5b4038, 1.5));
const sun = new THREE.DirectionalLight(0xff9a4e, 4.6);
sun.position.set(toSun.x, Math.tan(SUN_UP * RAD), toSun.z).setLength(60);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 9, bottom: -9, near: 1, far: 120 });
const fill = new THREE.DirectionalLight(0xffdcc8, 1.1);
fill.position.set(-3, 5, 9);
scene.add(sun, sun.target, fill);

const mats = new Materials(await painted);

// -------------------------------------------------------------------- ciudad

/** La ciudad va en su propia escena, con las medidas y el norte del juego. */
const city = new THREE.Scene();
city.fog = new THREE.Fog(HORIZON, 25, 75);
city.environment = scene.environment;
city.environmentIntensity = 0.5;
const bearing = (degrees: number, up: number): THREE.Vector3 => new THREE.Vector3(Math.sin(degrees * RAD) * Math.cos(up * RAD), Math.sin(up * RAD), -Math.cos(degrees * RAD) * Math.cos(up * RAD));
const cityHemi = new THREE.HemisphereLight(0xa9b2e6, 0x6b4a3c, 1.5);
const citySun = new THREE.DirectionalLight(0xffa860, 5);
const world = new World(mats, CACERES);
world.view = TOWN.reach;
world.updateChunks(TOWN.x, TOWN.z);
const ground = (x: number, z: number): number => world.terrain.baseHeightAt(x, z);
const distance = new Distance(CACERES.trees, [], ground, new THREE.Texture());
city.add(world.root, distance.root, buildHorizon(mats, world.terrain, CACERES.bounds, true), cityHemi, citySun, citySun.target);
{
  /** Montado de una vez y sin prisa: aquí no hay fotogramas que cuidar. */
  const all = (2 * TOWN.reach + 1) ** 2;
  let calm = 0;
  let before = -1;
  while (calm < 12) {
    world.prefetch(TOWN.x, TOWN.z, 400);
    world.updateChunks(TOWN.x, TOWN.z);
    let made = 0;
    for (let i = -TOWN.reach; i <= TOWN.reach; i += 1) for (let j = -TOWN.reach; j <= TOWN.reach; j += 1) if (world.detailed(TOWN.x + i * 32, TOWN.z + j * 32)) made += 1;
    calm = made === before ? calm + 1 : 0;
    before = made;
    document.title = `Montando ${made} de ${all}`;
    await new Promise((done) => setTimeout(done));
  }
  distance.grow(Infinity);
  // Con el teleobjetivo se verían las ocho caras de los árboles del fondo: copas redondas y abolladas.
  const crown = new THREE.IcosahedronGeometry(1, 2);
  const at = crown.getAttribute('position');
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const k = 0.9 + Math.sin(x * 7 + y * 5) * 0.12 + Math.cos(z * 8 - y * 3) * 0.1;
    at.setXYZ(i, x * k, y * k, z * k);
  }
  crown.computeVertexNormals();
  distance.root.traverse((node) => { if (node instanceof THREE.InstancedMesh && node.geometry instanceof THREE.OctahedronGeometry) node.geometry = crown; });
  distance.update(TOWN.x, TOWN.z, true, (x, z) => world.detailed(x, z));
}
citySun.castShadow = true;
citySun.shadow.mapSize.set(8192, 8192);
citySun.shadow.bias = -0.0006;
citySun.shadow.normalBias = 0.35;
Object.assign(citySun.shadow.camera, { left: -760, right: 760, top: 420, bottom: -420, near: 10, far: 3000 });
citySun.target.position.set(TOWN.x + 120, ground(TOWN.x, TOWN.z), TOWN.z + 60);
const sunFrom = (degrees: number, up: number): void => { citySun.position.copy(citySun.target.position).addScaledVector(bearing(degrees, up), 1500); };
sunFrom(226, 21);
/** El cielo de levante, a la espalda de quien mira: sin él las fachadas de este lado quedan en sombra. */
const cityFill = new THREE.DirectionalLight(0xffd9c4, 1.5);
cityFill.position.copy(citySun.target.position).addScaledVector(bearing(VIEW + 170, 35), 1000);
cityFill.target = citySun.target;
city.add(cityFill);
world.root.traverse((node) => { if (node instanceof THREE.Mesh && node.name !== 'terrain') node.castShadow = node.receiveShadow = true; });

// ----------------------------------------------------------------- explanada

const near = new THREE.Group();
const block = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, soft = 0.03): void => {
  const m = new THREE.Mesh(roundedBox(w, h, d, 2, soft), material);
  // Las copias comparten las notas de la plantilla, y la ciudad ya la ha marcado como medida.
  m.geometry.userData = {};
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  near.add(m);
};
const EDGE = -3.1;
const paved = new THREE.DataTexture(new Uint8Array([255, 0, 0, 0]), 1, 1);
paved.needsUpdate = true;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 16).rotateX(-Math.PI / 2).translate(0, 0, EDGE + 8), mats.terrain(paved, new THREE.Vector2(-20, -20), 40));
floor.receiveShadow = true;
scene.add(floor);
// Pretil bajo de mampuesto con albardilla de granito.
block(40, 2.4, 0.46, 0, -0.88, EDGE, mats.surface('rubble'));
for (let x = -19.4; x < 20; x += 1.24) block(1.22, 0.1, 0.58, x, 0.37, EDGE, mats.surface('granite'), 0.015);
bakeMetricUv(near);
scene.add(near);
scatterGrass(scene, mats, { x0: -14, z0: EDGE - 7, x1: 14, z1: EDGE - 0.4 }, 7, 7, () => -0.55, () => 0.7, 0xe8c98a, 0.85);

// -------------------------------------------------------------------- letras

const SIDE = 0.84;
type Pts = readonly (readonly [number, number])[];
const EYELET: Pts = [[0.34, 0.6], [0.66, 0.6], [0.66, 0.73], [0.34, 0.73]];
const GLYPHS: Record<string, { out: Pts; hole?: Pts }> = {
  C: { out: [[0, 0], [1, 0], [1, 0.37], [0.4, 0.37], [0.4, 0.63], [1, 0.63], [1, 1], [0, 1]] },
  A: { out: [[0, 0], [0.38, 0], [0.38, 0.34], [0.62, 0.34], [0.62, 0], [1, 0], [1, 1], [0, 1]], hole: EYELET },
  E: { out: [[0, 0], [1, 0], [1, 0.26], [0.38, 0.26], [0.38, 0.38], [1, 0.38], [1, 0.62], [0.38, 0.62], [0.38, 0.74], [1, 0.74], [1, 1], [0, 1]] },
  R: { out: [[0, 0], [0.36, 0], [0.36, 0.34], [0.5, 0.34], [0.64, 0], [1, 0], [1, 0.3], [0.84, 0.43], [1, 0.54], [1, 1], [0, 1]], hole: EYELET },
  S: { out: [[0, 0], [1, 0], [1, 0.62], [0.4, 0.62], [0.4, 0.74], [1, 0.74], [1, 1], [0, 1], [0, 0.38], [0.6, 0.38], [0.6, 0.26], [0, 0.26]] },
};
const blue = new THREE.MeshStandardMaterial({ color: 0x1f86d0, roughness: 0.5 });
const STEP = SIDE + 0.17;
const letterX = (i: number): number => (i - 3) * STEP + 0.35;
[...'CACERES'].forEach((ch, i) => {
  const { out, hole } = GLYPHS[ch]!;
  const inset = 0.018;
  const v = ([x, y]: readonly [number, number]): THREE.Vector2 => new THREE.Vector2((x - 0.5) * (SIDE - inset * 2), y * (SIDE - inset * 2) + inset);
  const shape = new THREE.Shape(out.map(v));
  if (hole) shape.holes.push(new THREE.Path(hole.map(v)));
  const depth = SIDE - inset * 2;
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: inset, bevelThickness: inset, bevelSegments: 3, curveSegments: 1 }).translate(0, 0.05, -depth / 2), blue);
  m.position.set(letterX(i), 0, 0);
  m.rotation.y = [0.02, -0.03, 0.015, 0.03, -0.02, 0.01, -0.03][i]!;
  m.castShadow = m.receiveShadow = true;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(SIDE * 0.86, 0.06, SIDE * 0.86), mats.solid(0x26282c, 0.9));
  foot.position.set(letterX(i), 0.03, 0);
  foot.castShadow = true;
  scene.add(m, foot);
});

// ------------------------------------------------------------------- persona

const person = cloneSkinned((await new GLTFLoader().loadAsync('/CTA-New-Origins-three.js/models/person.glb')).scene);
const HOODIE = 0xa23a3a;
const { backpack: _bag, vest: _vest, hat: _hat, cap: _cap, beanie: _beanie, scarf: _scarf, ...plain } = PLAYER_OUTFIT;
dressFigure(person, { ...plain, shirt: HOODIE, jacket: HOODIE, hood: true, pants: 0x86a9d2, boots: 0xf4f0ea });
const joint = (name: string): THREE.Object3D => person.getObjectByName(name)!;
const spot = (name: string): THREE.Vector3 => joint(name).getWorldPosition(new THREE.Vector3());
person.updateMatrixWorld(true);
const rest = new Map(['Leg', 'Knee', 'Foot', 'Arm', 'Elbow'].flatMap((n) => [n + 'Left', n + 'Right']).map((n) => [n, joint(n).getWorldQuaternion(new THREE.Quaternion())]));
const restDir = new Map([['Leg', 'Knee'], ['Knee', 'Foot'], ['Arm', 'Elbow']].flatMap(([a, b]) => ['Left', 'Right'].map((s) => [a! + s, spot(b! + s).sub(spot(a! + s)).normalize()] as const)));
/** Hueso a lo largo de `dir` con el frente hacia `front`; en reposo cuelga y mira a −Z. */
function aim(name: string, dir: THREE.Vector3, front: THREE.Vector3): void {
  const frame = (d: THREE.Vector3, f: THREE.Vector3): THREE.Matrix4 => {
    const y = d.clone().normalize();
    const x = new THREE.Vector3().crossVectors(y, f).normalize();
    return new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y));
  };
  const swing = frame(dir, front).multiply(frame(restDir.get(name) ?? restDir.get(name.replace('Elbow', 'Arm'))!, new THREE.Vector3(0, 0, -1)).invert());
  const bone = joint(name);
  const world = new THREE.Quaternion().setFromRotationMatrix(swing).multiply(rest.get(name)!);
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  person.updateMatrixWorld(true);
}
/** Lleva el extremo a `to` con la articulación del medio hacia `pole`; `knee`, si dobla como una rodilla. */
function reach(upper: string, lower: string, a: number, b: number, to: THREE.Vector3, pole: THREE.Vector3, knee: boolean): void {
  const from = spot(upper);
  const line = to.clone().sub(from);
  const d = Math.min(line.length(), a + b - 0.002);
  line.normalize();
  const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const mid = from.clone().addScaledVector(line, along).addScaledVector(side, Math.sqrt(Math.max(0, a * a - along * along)));
  const front = side.multiplyScalar(knee ? 1 : -1);
  aim(upper, mid.clone().sub(from), front);
  aim(lower, from.clone().addScaledVector(line, d).sub(mid), front);
}
const at = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** Altura del asiento con la figura en su sitio de reposo. */
const SEAT = 0.78;
joint('TorsoPivot').rotation.set(-0.2, 0, 0);
joint('HeadPivot').rotation.set(0.12, -0.95, 0);
person.updateMatrixWorld(true);
// Una pierna recogida en el suelo y la otra con la rodilla en alto.
reach('LegLeft', 'KneeLeft', 0.38, 0.38, at(0.04, SEAT + 0.07, -0.24), at(-1, 0.15, -0.9), true);
reach('LegRight', 'KneeRight', 0.38, 0.38, at(0.13, SEAT + 0.11, -0.47), at(0, 1, 0), true);
joint('FootRight').quaternion.copy(joint('KneeRight').getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rest.get('FootRight')!));
// Un brazo descansa sobre la rodilla y el otro cae hasta el tobillo.
reach('ArmRight', 'ElbowRight', 0.236, 0.235, at(0.1, 1.2, -0.42), at(1, 0.3, 0.3), false);
reach('ArmLeft', 'ElbowLeft', 0.236, 0.235, at(0, SEAT + 0.2, -0.36), at(-1, 0, 0.5), false);
person.rotation.y = 62 * RAD;
person.position.set(letterX(5) + 0.25, SIDE + 0.05 - SEAT, 0.12);
person.traverse((node) => { node.frustumCulled = false; });
scene.add(person);

// ------------------------------------------------------------------- cámaras

const camera = new THREE.PerspectiveCamera(33, OUT.w / OUT.h, 0.1, 30000);
camera.position.set(0.1, 2.75, 7.9);
camera.lookAt(0.1, 1.86, 0);
const tele = new THREE.PerspectiveCamera(TELE, OUT.w / OUT.h, 5, 3700);
const skyCamera = camera.clone();
/** Encuadre de la ciudad; `horizon`, a qué altura de la foto cae el horizonte, de −1 a 1, y `sky`, dónde empieza el cielo. */
const frame = { view: VIEW, tele: TELE, horizon: 0.87, sky: 0.33 };
/** Recta y descentrada, para que las fachadas no se tumben. */
function aimCity(): void {
  tele.position.copy(EYE);
  tele.lookAt(EYE.clone().add(bearing(frame.view, 0)));
  tele.fov = frame.tele;
  tele.updateProjectionMatrix();
  tele.projectionMatrix.elements[9] = -frame.horizon;
  tele.projectionMatrixInverse.copy(tele.projectionMatrix).invert();
}
/** Densidad de la calima sobre la ciudad y cerca. */
const air = { far: 0.00015, near: 0.00026 };

/** Dibuja y entrega la foto reducida a la mitad, con el mismo filtro de color que el juego. */
function shoot(): HTMLCanvasElement {
  aimCity();
  renderer.clear();
  // De atrás adelante: el cielo, la ciudad y el mirador.
  const near = scene.children.filter((o) => o !== sky && !(o instanceof THREE.Light) && o.visible);
  for (const o of near) o.visible = false;
  skyCamera.rotation.set(0, 0, 0);
  skyCamera.updateProjectionMatrix();
  skyCamera.projectionMatrix.elements[9] = -frame.sky;
  skyCamera.projectionMatrixInverse.copy(skyCamera.projectionMatrix).invert();
  renderer.render(scene, skyCamera);
  for (const o of near) o.visible = true;
  renderer.clearDepth();
  mistUniforms.uMistFocus.value.set(TOWN.x, ground(TOWN.x, TOWN.z), TOWN.z, 500);
  mistUniforms.uMistAir.value.x = air.far;
  mistUniforms.uMistSunDir.value.copy(bearing(SUN, SUN_UP));
  world.cull(tele, TOWN.x, TOWN.z);
  renderer.render(city, tele);
  renderer.clearDepth();
  mistUniforms.uMistFocus.value.set(0, 0, 0, 40);
  mistUniforms.uMistAir.value.x = air.near;
  mistUniforms.uMistSunDir.value.copy(toSun);
  sky.visible = false;
  renderer.render(scene, camera);
  sky.visible = true;
  const c = document.createElement('canvas');
  c.width = OUT.w;
  c.height = OUT.h;
  const g = c.getContext('2d')!;
  g.filter = 'saturate(1.14) contrast(1.07)';
  g.imageSmoothingQuality = 'high';
  g.drawImage(renderer.domElement, 0, 0, OUT.w, OUT.h);
  return c;
}
shoot();
// Las texturas se pintan en un hilo aparte: se repite cuando ya están.
setTimeout(shoot, 2500);
Object.assign(window, { portada: { THREE, city, tele, world, citySun, cityHemi, EYE, air, frame, bearing, cityFill, fill, skyCamera, sunFrom, TOWN, distance, scene, camera, renderer, person, sun, shoot, clouds, mist: mistUniforms, sky: skyLook, HORIZON, ZENITH, blue,
} });
document.title = 'Portada lista';
