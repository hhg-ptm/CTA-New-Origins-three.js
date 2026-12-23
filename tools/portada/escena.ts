/**
 * Foto de la pantalla de carga: alguien sentado en las letras del mirador de la
 * Montaña mirando Cáceres al atardecer. Usa los materiales, la niebla, el cielo y
 * las personas del juego. Se abre con el servidor de desarrollo en
 * `tools/portada/index.html` (antes, `node tools/portada/datos.mjs`).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mulberry32 } from '../../src/core/rng';
import { installGrade } from '../../src/render/grade';
import { bakeMetricUv, Materials } from '../../src/render/materials';
import { installMist, mistUniforms } from '../../src/render/mist';
import { dressFigure, PLAYER_OUTFIT } from '../../src/render/outfit';
import { roundedBox } from '../../src/render/roundedBox';
import { createSky } from '../../src/render/sky';
import { distantTrees, scatterGrass } from '../../src/world/vegetation';

interface Data {
  grid: { cols: number; rows: number; e0: number; n0: number; de: number; dn: number };
  heights: number[];
  eye: number;
  buildings: { p: [number, number][]; y: number; h: number; s: number; id: number; old?: 1; church?: 1; tower?: 1; name?: string }[];
}

const RAD = Math.PI / 180;
/** Rumbo al que mira la cámara y rumbo del sol, en grados desde el norte. */
const VIEW = 295;
const SUN = 302;
const SUN_UP = 3.6;
/** La luz entra algo más alta que el disco, para que las sombras no lo cubran todo. */
const LIGHT_UP = 11;
/** Como un teleobjetivo: la ciudad se acerca un poco para que llene la vista. */
const NEARER = 0.42;
const OUT = { w: 1920, h: 1080 };

const data = await (await fetch('/CTA-New-Origins-three.js/tools/cache/mirador.json')).json() as Data;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(OUT.w * 2, OUT.h * 2, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
installGrade(renderer);
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);
installMist();

const scene = new THREE.Scene();
const HORIZON = new THREE.Color(0xe99a68);
const ZENITH = new THREE.Color(0x35509c);
scene.fog = new THREE.Fog(HORIZON, 25, 75);
const toSun = new THREE.Vector3(Math.sin((SUN - VIEW) * RAD) * Math.cos(SUN_UP * RAD), Math.sin(SUN_UP * RAD), -Math.cos((SUN - VIEW) * RAD) * Math.cos(SUN_UP * RAD));
const sky = createSky(HORIZON, toSun);
const skyLook = (sky.material as THREE.ShaderMaterial).uniforms;
skyLook.zenith!.value = ZENITH;
skyLook.drift!.value = 26;
const skyOnly = new THREE.Scene();
skyOnly.add(createSky(HORIZON, toSun));
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(skyOnly).texture;
scene.environmentIntensity = 0.55;
scene.add(sky);
mistUniforms.uMistFocus.value.set(0, 0, 0, 40);
mistUniforms.uMistAir.value.set(0.00026, 0, 0);
mistUniforms.uMistSunDir.value.copy(toSun);
mistUniforms.uMistSunColor.value.set(1, 0.72, 0.42);

scene.add(new THREE.HemisphereLight(0x9aa6e6, 0x5b4038, 1.5));
const sun = new THREE.DirectionalLight(0xff9a4e, 4.6);
sun.position.set(toSun.x, Math.tan(LIGHT_UP * RAD), toSun.z).setLength(60);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 9, bottom: -9, near: 1, far: 120 });
scene.add(sun, sun.target);

const mats = new Materials();

// ------------------------------------------------------------------- relieve

const turn = VIEW * RAD;
/** Del este y el norte a la escena: la cámara mira hacia −Z. */
const place = (e: number, n: number): [number, number] => [(e * Math.cos(turn) - n * Math.sin(turn)) * NEARER, -(e * Math.sin(turn) + n * Math.cos(turn)) * NEARER];
const LIFT = 1.25;
const level = (h: number): number => (h - data.eye) * LIFT * NEARER;
const { cols, rows, e0, n0, de, dn } = data.grid;
const noise = (() => {
  const rnd = mulberry32(3);
  const g = Array.from({ length: 4096 }, () => rnd());
  const at = (i: number, j: number): number => g[(((i % 64) + 64) % 64) * 64 + (((j % 64) + 64) % 64)]!;
  return (x: number, z: number): number => {
    const i = Math.floor(x);
    const j = Math.floor(z);
    const u = (x - i) ** 2 * (3 - 2 * (x - i));
    const v = (z - j) ** 2 * (3 - 2 * (z - j));
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
})();
const PLATFORM = 13;
function heightAt(e: number, n: number): number {
  const i = THREE.MathUtils.clamp((e - e0) / de, 0, cols - 1.001);
  const j = THREE.MathUtils.clamp(rows - 1 - (n - n0) / dn, 0, rows - 1.001);
  const [a, b] = [Math.floor(i), Math.floor(j)];
  const [u, v] = [i - a, j - b];
  const h = (x: number, y: number): number => data.heights[y * cols + x]!;
  return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - v) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * v;
}
/** Lo mismo desde un punto de la escena. Bajo la explanada, hundido. */
function groundAt(x: number, z: number): number {
  const across = x / NEARER;
  const ahead = -z / NEARER;
  const e = across * Math.cos(turn) + ahead * Math.sin(turn);
  const n = -across * Math.sin(turn) + ahead * Math.cos(turn);
  const r = Math.hypot(x, z);
  const far = THREE.MathUtils.smoothstep(r, 3000, 9000);
  const hills = far * (30 + 70 * noise(x / 1900 + 5, z / 1500) + 18 * noise(x / 500, z / 500));
  const y = level(heightAt(e, n)) + hills;
  // Junto a la explanada el relieve, de 25 m, se la comería.
  return r > 160 ? y : Math.min(y, -1.6 - Math.max(0, r - PLATFORM) * 0.12);
}
{
  // Malla polar: fina cerca y larga hasta perderse.
  const spokes = 720;
  const rings = 420;
  const position: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const tone = new THREE.Color();
  const DRY = new THREE.Color(0x8f7c4c);
  const GREEN = new THREE.Color(0x49592f);
  const OAKS = new THREE.Color(0x2c3a22);
  const EARTH = new THREE.Color(0x8a6444);
  for (let j = 0; j <= rings; j += 1) {
    const r = 3 + 16000 * (j / rings) ** 3;
    for (let i = 0; i <= spokes; i += 1) {
      const a = -Math.PI / 2 + ((i / spokes) - 0.5) * 2.6;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      position.push(x, groundAt(x, z), z);
      const fields = noise(x / 90, z / 90) * 0.6 + noise(x / 27, z / 27) * 0.4;
      tone.copy(DRY).lerp(GREEN, THREE.MathUtils.smoothstep(fields, 0.35, 0.65)).lerp(EARTH, noise(x / 210 + 9, z / 160) * 0.5).multiplyScalar(0.75 + noise(x / 6, z / 6) * 0.4);
      // Las encinas de la dehesa, de lejos, son manchas.
      const grove = noise(x / 330 + 3, z / 260) * 0.6 + noise(x / 60, z / 45) * 0.4;
      tone.lerp(OAKS, THREE.MathUtils.smoothstep(r, 300, 1500) * THREE.MathUtils.smoothstep(grove, 0.4, 0.6) * 0.8);
      color.push(tone.r, tone.g, tone.b);
      if (i < spokes && j < rings) {
        const k = j * (spokes + 1) + i;
        index.push(k, k + 1, k + spokes + 1, k + 1, k + spokes + 2, k + spokes + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  scene.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.6 })));
}

// -------------------------------------------------------------------- ciudad

/** Fachada de 3 × 3 m con una ventana; `lit`, encendida. */
function facade(lit: boolean): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = lit ? '#000' : '#fff';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = lit ? '#ffb45a' : '#6b6a70';
  g.fillRect(20, 18, 24, 32);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}
const covered = new Set<string>();
const lamps: number[] = [];
{
  const WALLS = [0xf1e9da, 0xece0c8, 0xe9d6b4, 0xf4efe6, 0xd9b98c, 0xe2cdb0, 0xcf9f7a, 0xf0e6d2];
  const STONE = [0xc2a57c, 0xb79a72, 0xcbb08a, 0xe9dcc2];
  const ROOFS = [0xa85a3c, 0xb5663f, 0x9a5038, 0xc07a50];
  const FLAT = [0xb8a99a, 0xa8705a, 0xc4b6a4, 0x9d8f84];
  const walls = { p: [] as number[], c: [] as number[], u: [] as number[] };
  const roofs = { p: [] as number[], c: [] as number[] };
  const tone = new THREE.Color();
  const box = (poly: readonly (readonly [number, number])[], y0: number, y1: number, wall: number, roof: number, rise: number, tint = 1): void => {
    const flip = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0;
    const ring = flip ? [...poly].reverse() : poly;
    tone.setHex(wall).multiplyScalar(tint);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const len = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / NEARER / 3));
      const tall = Math.max(1, Math.round((y1 - y0) / NEARER / LIFT / 3));
      for (const [q, y, u, v] of [[a, y0, 0, 0], [b, y0, len, 0], [b, y1, len, tall], [a, y0, 0, 0], [b, y1, len, tall], [a, y1, 0, tall]] as const) {
        walls.p.push(q[0], y, q[1]);
        walls.c.push(tone.r, tone.g, tone.b);
        walls.u.push(u, v);
      }
    });
    tone.setHex(roof).multiplyScalar(tint);
    const put = (...pts: (readonly [number, number, number])[]): void => { for (const p of pts) { roofs.p.push(...p); roofs.c.push(tone.r, tone.g, tone.b); } };
    if (rise > 0) {
      const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
      const cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!; put([a[0], y1, a[1]], [b[0], y1, b[1]], [cx, y1 + rise, cz]); });
    } else {
      const flat = ring.map((p) => new THREE.Vector2(p[0], p[1]));
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(flat, []) as [number, number, number][]) put([ring[i]![0], y1, ring[i]![1]], [ring[k]![0], y1, ring[k]![1]], [ring[j]![0], y1, ring[j]![1]]);
    }
  };
  const unit = NEARER * LIFT;
  for (const b of data.buildings) {
    const poly = b.p.map(([e, n]) => place(e, n));
    const base = level(b.y);
    const top = base + b.h * unit;
    const luck = b.id / 9973;
    const pick = <T>(list: readonly T[]): T => list[Math.floor(luck * 97) % list.length]!;
    const stone = b.old && (luck < 0.55 || b.church || b.tower);
    const wall = stone || b.church ? pick(STONE) : pick(WALLS);
    const tiled = !b.tower && (b.old || b.church || b.s < 260);
    const side = Math.sqrt(b.s) * NEARER;
    box(poly, base - 6, top, wall, tiled ? pick(ROOFS) : b.tower ? pick(STONE) : b.s > 1500 ? 0x8d7f78 : pick(FLAT), tiled ? side * 0.16 : 0, 0.9 + luck * 0.16);
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    const cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    covered.add(`${Math.round(cx / 14)},${Math.round(cz / 14)}`);
    if (luck < 0.5) lamps.push(cx + side * 0.7, base + 5 * unit, cz + side * 0.7);
    // Campanarios: es lo que asoma del casco antiguo.
    const belfry = (x: number, z: number, h: number, w: number, c: number): void => {
      const s = (w / 2) * NEARER;
      const sq = [[x - s, z - s], [x + s, z - s], [x + s, z + s], [x - s, z + s]] as const;
      box(sq, base - 4, base + h * unit, c, 0xa85a3c, w * 0.45 * unit);
    };
    if (b.church && b.s > 220) {
      const [x, z] = poly[0]!;
      if (/Javier/.test(b.name ?? '')) for (const s of [-1, 1]) belfry(cx + s * 9 * NEARER, cz + 8 * NEARER, 33, 7.5, 0xf6f1e6);
      else belfry(x + (cx - x) * 0.25, z + (cz - z) * 0.25, b.old ? 27 : 19, 7.5, b.old ? 0xc2a57c : 0xe9dcc2);
    }
  }
  const mesh = (m: { p: number[]; c: number[]; u?: number[] }, material: THREE.Material): void => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(m.c, 3));
    if (m.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(m.u, 2));
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, material));
  };
  mesh(walls, new THREE.MeshStandardMaterial({ vertexColors: true, map: facade(false), roughness: 0.95, side: THREE.DoubleSide }));
  mesh(roofs, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
}
{
  // Las primeras luces de la tarde.
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3));
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const p = c.getContext('2d')!;
  const glow = p.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, 'rgba(255,240,200,1)');
  glow.addColorStop(0.25, 'rgba(255,190,100,0.8)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  p.fillStyle = glow;
  p.fillRect(0, 0, 32, 32);
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 11, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })));
}

// ---------------------------------------------------------------- vegetación

scene.add(distantTrees(mats, 26000, (rnd) => {
  const a = -Math.PI / 2 + (rnd() - 0.5) * 2;
  const r = 60 + 2300 * rnd() ** 1.5;
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;
  if (covered.has(`${Math.round(x / 14)},${Math.round(z / 14)}`)) return null;
  // Ninguno tapa la ciudad.
  if (r < 380 && groundAt(x, z) + 5.5 > 2.9 - r * 0.15) return null;
  if (noise(x / 70, z / 70) < 0.42) return null;
  return { x, y: groundAt(x, z) - 0.2, z };
}));

// ----------------------------------------------------------------- explanada

const near = new THREE.Group();
const block = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, soft = 0.03): void => {
  const m = new THREE.Mesh(roundedBox(w, h, d, 2, soft), material);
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
scatterGrass(scene, mats, { x0: -14, z0: EDGE - 7, x1: 14, z1: EDGE - 0.4 }, 7, 7, () => -0.55, () => 0.7, 0xe8c98a, 1.5);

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
dressFigure(person, { ...PLAYER_OUTFIT, shirt: HOODIE, pants: 0x86a9d2, boots: 0xf4f0ea });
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
{
  // Capucha caída sobre la espalda.
  const cloth = new THREE.MeshStandardMaterial({ color: HOODIE, roughness: 0.95 });
  const hood = new THREE.Group();
  const roll = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.032, 10, 24).rotateX(Math.PI / 2), cloth);
  roll.position.set(0, 0.45, 0.015);
  roll.rotation.x = 0.35;
  const sack = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), cloth);
  sack.scale.set(0.125, 0.105, 0.06);
  sack.position.set(0, 0.395, 0.07);
  sack.rotation.x = 0.2;
  hood.add(roll, sack);
  hood.traverse((m) => { m.castShadow = m.receiveShadow = true; });
  joint('TorsoPivot').add(hood);
}
person.rotation.y = 62 * RAD;
person.position.set(letterX(5) + 0.25, SIDE + 0.05 - SEAT, 0.12);
person.traverse((node) => { node.frustumCulled = false; });
scene.add(person);

// -------------------------------------------------------------------- cámara

const camera = new THREE.PerspectiveCamera(33, OUT.w / OUT.h, 0.1, 30000);
camera.position.set(0.1, 2.75, 7.9);
camera.lookAt(0.1, 1.62, 0);

/** Dibuja y entrega la foto reducida a la mitad, con el mismo filtro de color que el juego. */
function shoot(): HTMLCanvasElement {
  renderer.render(scene, camera);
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
Object.assign(window, { portada: { THREE, scene, camera, renderer, person, sun, shoot, mist: mistUniforms, sky: skyLook, HORIZON, ZENITH, blue,
  async save(quality = 0.82): Promise<string> {
    const blob = await new Promise<Blob>((done) => { shoot().toBlob((b) => done(b!), 'image/webp', quality); });
    return `${blob.size} ${await (await fetch('http://127.0.0.1:5198/', { method: 'POST', body: new Blob([blob]) })).text()}`;
  } } });
document.title = 'Portada lista';
