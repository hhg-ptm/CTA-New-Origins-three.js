/**
 * Postura de quien va en cada moto: brazos y piernas que llevan las manos a los
 * puños y los pies a las estriberas. Se ejecuta en una página servida por Vite:
 *
 *   const m = await import('/CTA-New-Origins-three.js/tools/motos.js'); m.solve(); await m.draw();
 *
 * `solve()` devuelve lo que hay que copiar en `RIDERS` (src/core/ride.ts) y
 * `draw()` lo pinta de lado y de frente.
 */
import * as THREE from 'three';
import { loadModel } from '../src/render/model.ts';

/** Asiento (alto, z), inclinación del tronco y de la cabeza, puño y tobillo izquierdos en ejes de la moto. */
export const spec = {
  scooter: { seat: [0.81, -0.2], lean: -0.28, head: 0.2, grip: [0.275, 1.0, 0.225], foot: [0.11, 0.42, 0.14] },
  naked: { seat: [0.85, -0.22], lean: -0.55, head: 0.4, grip: [0.315, 1.065, 0.315], foot: [0.21, 0.47, -0.2] },
  racer: { seat: [0.83, -0.27], lean: -0.95, head: 0.75, grip: [0.28, 0.875, 0.345], foot: [0.2, 0.53, -0.3] },
  trail: { seat: [0.93, -0.2], lean: -0.42, head: 0.32, grip: [0.355, 1.195, 0.3], foot: [0.21, 0.51, -0.16] },
  cruiser: { seat: [0.675, -0.34], lean: 0.02, head: 0, grip: [0.36, 1.15, 0.06], foot: [0.25, 0.43, 0.28] },
  retro: { seat: [0.81, -0.2], lean: -0.2, head: 0.14, grip: [0.275, 1.01, 0.18], foot: [0.11, 0.42, 0.14] },
  cafe: { seat: [0.85, -0.25], lean: -0.78, head: 0.6, grip: [0.29, 0.94, 0.35], foot: [0.21, 0.47, -0.2] },
  tourer: { seat: [0.675, -0.34], lean: 0, head: 0, grip: [0.36, 1.16, 0.12], foot: [0.25, 0.43, 0.28] },
};
const LEG_Y = 0.87;
/** Lo que queda la cadera por encima del asiento. */
const SIT = 0.07;

const person = await loadModel('person');
const bones = {};
person.updateMatrixWorld(true);
person.traverse((n) => { if (/^(Hips|TorsoPivot|HeadPivot|(Arm|Elbow|Leg|Knee|Foot)(Left|Right))$/.test(n.name)) bones[n.name] ??= { n, rest: n.quaternion.clone() }; });

function pose(turns) {
  for (const [name, { n, rest }] of Object.entries(bones)) n.quaternion.copy(rest).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(turns[name] ?? [0, 0, 0]))));
  person.updateMatrixWorld(true);
}
const at = (name, y = 0) => bones[name].n.localToWorld(new THREE.Vector3(0, y, 0));

/** Busca por coordenadas, cada vez con pasos más cortos. */
function least(cost, x) {
  let best = cost(x);
  for (let step = 0.4; step > 1e-4;) {
    let better = false;
    for (let k = 0; k < x.length; k += 1) for (const d of [-step, step]) {
      const y = x.with(k, x[k] + d);
      const c = cost(y);
      if (c < best - 1e-9) { best = c; x = y; better = true; }
    }
    if (!better) step /= 2;
  }
  return [x, best];
}

export const found = {};
export function solve(kinds = Object.keys(spec)) {
  for (const kind of kinds) {
    const { seat: [top, z], lean, head, grip, foot } = spec[kind];
    const y = top + SIT - LEG_Y;
    const local = ([a, b, c]) => new THREE.Vector3(-a, b - y, z - c);
    const turns = { TorsoPivot: [lean, 0, 0], HeadPivot: [head, 0, 0] };
    const [arm, missA] = least(([x, o, e]) => { pose({ ...turns, ArmLeft: [x, 0, o], ElbowLeft: [e, 0, 0] }); return at('ElbowLeft', 0.255).distanceTo(local(grip)) + (e < 0.05 || e > 2 ? 1 : 0); }, [1, 0.1, 0.6]);
    const [leg, missL] = least(([x, o, k]) => { pose({ ...turns, LegLeft: [x, 0, o], KneeLeft: [k, 0, 0] }); return at('FootLeft').distanceTo(local(foot)) + (k > 0 ? 1 : 0); }, [1.3, 0.2, -1.2]);
    Object.assign(turns, { ArmLeft: [arm[0], 0, arm[1]], ElbowLeft: [arm[2], 0, 0], LegLeft: [leg[0], 0, leg[1]], KneeLeft: [leg[2], 0, 0] });
    // La planta, casi llana y con la punta hacia delante.
    let sole = [9, 0];
    for (let x = -2.4; x < 1.4; x += 0.02) {
      pose({ ...turns, FootLeft: [x, 0, 0] });
      const toe = at('FootLeft', 0.1).sub(at('FootLeft'));
      const c = Math.abs(toe.y + 0.045) + (toe.z > 0 ? 1 : 0);
      if (c < sole[0]) sole = [c, x];
    }
    turns.FootLeft = [sole[1], 0, 0];
    for (const n of ['Arm', 'Elbow', 'Leg', 'Knee', 'Foot']) turns[`${n}Right`] = [turns[`${n}Left`][0], 0, -turns[`${n}Left`][2]];
    const n = (v) => Number(v.toFixed(2));
    found[kind] = { seat: [Number(y.toFixed(3)), z], miss: [n(missA), n(missL)], torso: n(lean), head: n(head), arm: [n(arm[0]), n(arm[1])], elbow: n(arm[2]), leg: [n(leg[0]), n(leg[1])], knee: n(leg[2]), foot: n(sole[1]), turns };
  }
  return Object.fromEntries(Object.entries(found).map(([k, { turns, ...rest }]) => [k, rest]));
}

export async function draw(kinds = Object.keys(spec), w = 300, h = 400) {
  document.body.innerHTML = '';
  document.body.style.margin = '0';
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(w * kinds.length, h * 2);
  document.body.append(renderer.domElement);
  renderer.setScissorTest(true);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xaab4bd);
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(3, 6, 4);
  const rider = new THREE.Group();
  rider.rotation.y = Math.PI;
  rider.add(person);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x777766, 2.2), sun, rider);
  for (const [i, kind] of kinds.entries()) {
    const bike = await loadModel(kind);
    scene.add(bike);
    rider.position.set(0, ...found[kind].seat);
    pose(found[kind].turns);
    for (const [j, from] of [[3.6, 1.1, 0], [2, 2.1, 2.7]].entries()) {
      const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 50);
      camera.position.set(...from);
      camera.lookAt(0, 0.8, 0);
      renderer.setViewport(i * w, (1 - j) * h, w, h);
      renderer.setScissor(i * w, (1 - j) * h, w, h);
      renderer.render(scene, camera);
    }
    scene.remove(bike);
  }
}
