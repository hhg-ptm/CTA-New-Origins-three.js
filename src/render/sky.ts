import * as THREE from 'three';
import { mulberry32 } from '../core/rng';

const SIDE = 512;
let shared: THREE.DataTexture | null = null;

/** Ruido que se repite sin costuras: en rojo, los bultos grandes de las nubes; en verde, el rizo de los bordes. */
function puffs(): THREE.DataTexture {
  if (shared) return shared;
  const rnd = mulberry32(8123);
  /** Bolas: 1 en el centro de cada una y 0 lejos. Amontonadas dan el perfil de coliflor. */
  const balls = (cells: number): Float32Array => {
    const at = Float32Array.from({ length: cells * cells * 2 }, () => rnd());
    const out = new Float32Array(SIDE * SIDE);
    for (let y = 0; y < SIDE; y += 1) for (let x = 0; x < SIDE; x += 1) {
      const [u, v] = [(x / SIDE) * cells, (y / SIDE) * cells];
      const [cu, cv] = [Math.floor(u), Math.floor(v)];
      let near = 9;
      for (let j = -1; j <= 1; j += 1) for (let i = -1; i <= 1; i += 1) {
        const k = (((cv + j + cells) % cells) * cells + ((cu + i + cells) % cells)) * 2;
        const [dx, dy] = [cu + i + at[k]! - u, cv + j + at[k + 1]! - v];
        near = Math.min(near, dx * dx + dy * dy);
      }
      out[y * SIDE + x] = Math.max(0, 1 - Math.sqrt(near));
    }
    return out;
  };
  const smooth = (cells: number): Float32Array => {
    const at = Float32Array.from({ length: cells * cells }, () => rnd());
    const out = new Float32Array(SIDE * SIDE);
    for (let y = 0; y < SIDE; y += 1) for (let x = 0; x < SIDE; x += 1) {
      const [u, v] = [(x / SIDE) * cells, (y / SIDE) * cells];
      const [cu, cv] = [Math.floor(u), Math.floor(v)];
      const [fu, fv] = [u - cu, v - cv].map((f) => f * f * f * (f * (f * 6 - 15) + 10)) as [number, number];
      const corner = (i: number, j: number): number => at[((cv + j) % cells) * cells + ((cu + i) % cells)]!;
      out[y * SIDE + x] = (corner(0, 0) * (1 - fu) + corner(1, 0) * fu) * (1 - fv) + (corner(0, 1) * (1 - fu) + corner(1, 1) * fu) * fv;
    }
    return out;
  };
  const mix = (parts: readonly (readonly [Float32Array, number])[]): Float32Array => {
    const out = new Float32Array(SIDE * SIDE);
    for (const [part, weight] of parts) for (let i = 0; i < out.length; i += 1) out[i]! += part[i]! * weight;
    // De 0 a 1 según cuánto hay por debajo: así el corte dice qué parte del cielo se cubre.
    const order = Float32Array.from(out).sort();
    const [lo, hi] = [order[Math.floor(out.length * 0.002)]!, order[Math.floor(out.length * 0.998)]!];
    return out.map((v) => Math.min(1, Math.max(0, (v - lo) / (hi - lo))));
  };
  const big = mix([[smooth(5), 0.5], [smooth(11), 0.3], [balls(9), 0.42], [balls(19), 0.24], [balls(41), 0.12]]);
  const curl = mix([[balls(13), 0.5], [balls(29), 0.3], [balls(61), 0.2]]);
  const data = new Uint8Array(SIDE * SIDE * 4);
  for (let i = 0; i < SIDE * SIDE; i += 1) data.set([big[i]! * 255, curl[i]! * 255, 0, 255], i * 4);
  shared = new THREE.DataTexture(data, SIDE, SIDE);
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  shared.magFilter = THREE.LinearFilter;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.generateMipmaps = true;
  shared.needsUpdate = true;
  return shared;
}

const VERTEX_DOME = `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = p.xyww;
  }`;
/** Medidas de la capa de nubes, en kilómetros. */
const LAYER = `
  const float BASE = 1.3;
  const float DEEP = 1.0;
  /** Kilómetros hasta una capa a esa altura; la curva de la Tierra, exagerada, la hace bajar al fondo. */
  float reach(float y, float high) {
    const float R = 90.0;
    float b = R * y;
    return sqrt(b * b + 2.0 * R * high + high * high) - b;
  }`;
/** Lo que avanzan las nubes, en km por segundo. */
const BLOW = 'vec2(0.0100, 0.0038)';

const MAP = 2048;
const TILES = 8;

/**
 * Nubes con volumen de toda la bóveda, vistas desde el suelo. Calcularlas bien cuesta demasiado para hacerlo en cada
 * punto de la pantalla, así que se guardan en un mapa que se rehace a trozos: uno por fotograma. Se enseña la mezcla de
 * los dos últimos mapas terminados mientras se pinta el siguiente. Solo guarda cuánta nube hay y cuánto sol le da; el
 * color lo pone el cielo, así que un cambio de hora se nota al momento.
 */
export class CloudMap {
  /** Segundos que llevan moviéndose; se para mientras no se ve el cielo. */
  readonly clock = { value: 0 };
  readonly before: { value: THREE.Texture };
  readonly after: { value: THREE.Texture };
  /** De dónde a dónde va la mezcla y a qué hora del reloj se pintó cada mapa. */
  readonly blend = { value: new THREE.Vector3(1, 0, 0) };
  /** Ya hay un cielo entero que enseñar. */
  ready = false;
  private readonly maps: THREE.WebGLRenderTarget[];
  private readonly times = [0, 0, 0];
  private tile = 0;
  private rounds = 0;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material: THREE.ShaderMaterial;

  constructor() {
    this.maps = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(MAP, MAP, { format: THREE.RGFormat, depthBuffer: false, generateMipmaps: false }));
    this.before = { value: this.maps[0]!.texture };
    this.after = { value: this.maps[1]!.texture };
    this.material = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { puffs: { value: puffs() }, clock: { value: 0 }, cover: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, round: { value: 0 } },
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D puffs;
        uniform float clock;
        uniform float cover;
        uniform vec3 sunDir;
        varying vec2 vAt;
        uniform float round;
        const int STEPS = 44;
        ${LAYER}
        /** Cuánta nube hay en un punto: base plana, copa redonda y bordes rizados. */
        float dense(vec2 at, float h, float lod) {
          float mass = textureLod(puffs, at * 0.075, lod).r;
          float tall = (mass - mix(0.60, 0.10, cover)) * mix(3.0, 2.0, cover);
          if (tall <= 0.0) return 0.0;
          // Dos cortes inclinados del mismo rizo: con uno solo, los bultos serían columnas de abajo arriba.
          float slow = clock * 0.0009;
          float curl = max(textureLod(puffs, at * 0.27 + h * vec2(0.27, 0.08) - slow, lod + 0.4).g, textureLod(puffs, at.yx * 0.31 + h * vec2(-0.12, 0.30) + 0.4, lod + 0.4).g);
          float fine = textureLod(puffs, at * 0.83 + h * vec2(-0.55, 0.70), lod + 1.0).g;
          float body = pow(min(tall, 1.0), 0.38) * mix(0.5, 1.0, smoothstep(0.0, 0.32, tall)) - h * mix(1.08, 0.6, cover) - (1.0 - curl) * (0.22 + 0.42 * h) - (1.0 - fine) * (0.09 + 0.08 * h);
          return clamp(body * 3.0, 0.0, 1.0) * smoothstep(0.0, 0.07, h);
        }
        void main() {
          float r = dot(vAt, vAt);
          gl_FragColor = vec4(0.0);
          if (r > 1.0) return;
          vec3 d = vec3(2.0 * vAt.x, 1.0 - r, 2.0 * vAt.y) / (1.0 + r);
          if (d.y < 0.01) return;
          float from = reach(d.y, BASE);
          float each = min(reach(d.y, BASE + DEEP) - from, 9.0) / float(STEPS);
          float lod = clamp(log2(from * 0.16), 0.0, 3.0);
          vec2 blow = clock * ${BLOW};
          vec2 sunward = sunDir.xz / max(sunDir.y, 0.25);
          // Cada punto empieza en un sitio distinto, y cambia de un mapa a otro: la mezcla borra las rodajas.
          float first = fract(52.9829189 * fract(dot(gl_FragCoord.xy + round * 5.588238, vec2(0.06711056, 0.00583715))));
          float left = 1.0;
          float sum = 0.0;
          for (int i = 0; i < STEPS; i++) {
            float t = from + each * (float(i) + first);
            // Altura dentro de la capa, contando con la curva.
            float h = (t * d.y + t * t * (1.0 - d.y * d.y) / 180.0 - BASE) / DEEP;
            vec2 at = d.xz * t + blow;
            float here = dense(at, h, lod);
            if (here < 0.004) continue;
            float shade = dense(at + sunward * 0.07, h + 0.07, lod) * 0.8 + dense(at + sunward * 0.20, h + 0.20, lod) * 1.3 + dense(at + sunward * 0.45, h + 0.45, lod + 0.5) * 1.8;
            float sun = exp(-shade * 0.95) * (0.55 + 0.45 * smoothstep(0.0, 0.6, h));
            float gone = exp(-here * each * 14.0);
            sum += sun * left * (1.0 - gone);
            left *= gone;
            if (left < 0.02) break;
          }
          float solid = 1.0 - left;
          gl_FragColor = vec4(solid, sum, 0.0, 1.0);
        }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  /** Pinta el trozo que toca. `cover`, de 0 a 1, es lo tapado que está el cielo. */
  update(renderer: THREE.WebGLRenderer, dt: number, cover: number, sunDir: THREE.Vector3): void {
    this.clock.value += dt;
    const { uniforms } = this.material;
    if (this.tile === 0) {
      uniforms.clock!.value = this.times[2] = this.clock.value;
      uniforms.cover!.value = cover;
      uniforms.round!.value = this.rounds % 64;
      (uniforms.sunDir!.value as THREE.Vector3).copy(sunDir);
    }
    const target = this.maps[2]!;
    const side = MAP / TILES;
    const last = renderer.getRenderTarget();
    const { autoClear } = renderer;
    renderer.autoClear = false;
    target.scissorTest = true;
    // Al empezar no hay nada que enseñar: se va más deprisa.
    for (let n = this.ready ? 1 : 6; n > 0 && this.tile < TILES * TILES; n -= 1) {
      target.scissor.set((this.tile % TILES) * side, Math.floor(this.tile / TILES) * side, side, side);
      renderer.setRenderTarget(target);
      renderer.render(this.scene, this.camera);
      this.tile += 1;
    }
    renderer.setRenderTarget(last);
    renderer.autoClear = autoClear;
    const share = this.tile / (TILES * TILES);
    if (share >= 1) {
      this.maps.push(this.maps.shift()!);
      this.times.push(this.times.shift()!);
      this.tile = 0;
      this.rounds += 1;
      this.before.value = this.maps[this.rounds > 1 ? 0 : 1]!.texture;
      this.after.value = this.maps[1]!.texture;
      this.ready = true;
    }
    this.blend.value.set(this.tile / (TILES * TILES), this.times[this.rounds > 1 ? 0 : 1]!, this.times[1]!);
  }

  /** Se ha perdido lo que había en la gráfica: se empieza de cero. */
  forget(): void {
    this.tile = this.rounds = 0;
    this.ready = false;
  }
}

/**
 * Cielo con sol, luna, estrellas, velos altos y, si se le da su mapa, nubes con volumen.
 * El horizonte debe coincidir con la niebla.
 */
export function createSky(horizon: THREE.Color, sunDirection: THREE.Vector3, clouds?: CloudMap): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    defines: clouds ? { CLOUDS: '' } : {},
    uniforms: {
      horizon: { value: horizon },
      zenith: { value: new THREE.Color(0x3f78c4) },
      sunColor: { value: new THREE.Color(0xfff1d8) },
      cover: { value: 0 },
      night: { value: 0 },
      /** 1 si lo que alumbra es la luna. */
      moon: { value: 0 },
      sunDir: { value: sunDirection.clone().normalize() },
      puffs: { value: puffs() },
      clock: clouds?.clock ?? { value: 0 },
      ...(clouds ? { before: clouds.before, after: clouds.after, blend: clouds.blend } : {}),
    },
    vertexShader: VERTEX_DOME,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 zenith;
      uniform vec3 sunColor;
      uniform float clock;
      uniform float cover;
      uniform float night;
      uniform float moon;
      uniform vec3 sunDir;
      uniform sampler2D puffs;
      varying vec3 vDir;
      ${LAYER}
      #ifdef CLOUDS
      uniform sampler2D before;
      uniform sampler2D after;
      uniform vec3 blend;
      /** Lo que había en el mapa en esa dirección, corrido lo que se han movido las nubes desde que se pintó. */
      vec2 clouds(sampler2D map, vec3 d, float then) {
        vec2 at = d.xz * reach(d.y, BASE + 0.3) + (clock - then) * ${BLOW};
        // Se deshace la curva: basta con girar la dirección lo que corresponde.
        vec3 q = normalize(vec3(at.x, d.y * reach(d.y, BASE + 0.3), at.y));
        return texture2D(map, q.xz / (1.0 + q.y) * 0.5 + 0.5).rg;
      }
      #endif
      float hash(vec3 q) {
        q = fract(q * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        float s = max(dot(d, sunDir), 0.0);
        float clear = 1.0 - cover;
        float day = 1.0 - night;
        float low = 1.0 - smoothstep(0.12, 0.5, sunDir.y);
        vec3 color = mix(horizon, zenith, 1.0 - exp(-up * 3.0));
        // El aire se aclara alrededor del sol, y con el sol bajo se tiñe todo ese lado.
        color += sunColor * (pow(s, 8.0) * 0.12 + pow(s, 64.0) * 0.18) * clear * day * smoothstep(-0.02, 0.10, d.y);
        color = mix(color, sunColor * 0.8, low * (1.0 - moon) * (1.0 - night * 0.6) * clear * 0.7 * pow(s, 2.0) * exp(-up * 4.0) * smoothstep(-0.01, 0.05, d.y));
        vec3 orb = sunColor * smoothstep(0.99955, 0.99975, s) * 9.0 * (1.0 - moon) * clear;
        float dark = smoothstep(0.5, 1.0, night);
        if (dark > 0.0 && d.y > 0.0) {
          // Estrellas: una por celda, si toca, y cada una con su brillo.
          vec3 q = d * 130.0;
          vec3 cell = floor(q);
          float luck = hash(cell);
          if (luck > 0.965) {
            vec3 at = cell + 0.3 + 0.4 * vec3(hash(cell + 7.0), hash(cell + 17.0), hash(cell + 29.0));
            float beat = 0.8 + 0.2 * sin(clock * 2.0 + luck * 900.0);
            orb += mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.86, 0.7), hash(cell + 41.0)) * smoothstep(0.20, 0.0, length(q - at)) * beat * (0.25 + 1.3 * hash(cell + 3.0)) * dark * clear * smoothstep(0.02, 0.3, d.y);
          }
          // Luna, con sus manchas y un cerco de claridad.
          vec3 side = normalize(cross(sunDir, vec3(0.0, 1.0, 0.0)));
          vec2 disc = vec2(dot(d, side), dot(d, cross(side, sunDir))) / 0.026;
          float r = length(disc);
          if (r < 1.1 && s > 0.9) {
            float seas = textureLod(puffs, disc * 0.09 + 0.37, 1.0).r;
            orb = mix(orb, vec3(1.0, 0.97, 0.88) * mix(0.62, 1.05, smoothstep(0.35, 0.65, seas)) * (1.0 - 0.25 * r * r) * 1.5, (1.0 - smoothstep(0.93, 1.03, r)) * moon * dark * clear);
          }
          orb += vec3(0.5, 0.6, 0.85) * (pow(s, 700.0) * 0.22 + pow(s, 40.0) * 0.05) * moon * dark * clear;
        }
        color += orb;
        if (d.y > 0.012) {
          // Las nubes siguen encendidas un rato después de que se oscurezca la calle.
          float dusk = smoothstep(0.55, 1.0, night);
          vec3 lit = mix(mix(sunColor, vec3(1.0), 0.45) * mix(1.15, 0.66, cover), zenith * 2.6 + 0.03, dusk);
          vec3 dim = mix(mix(zenith, horizon, 0.62) * mix(0.80, 0.66, cover), horizon * 0.7, night);
          lit = mix(lit * 0.8 + dim * 0.2, mix(dim, lit, 0.5), dusk);
          // Velos altos, deshilachados por el viento.
          vec2 high = d.xz * reach(d.y, 6.0) + clock * vec2(0.012, 0.004);
          float bend = textureLod(puffs, high * 0.011, 3.0).r;
          vec2 comb = vec2(high.x * 0.010 + high.y * 0.004, high.y * 0.030 - high.x * 0.007) + bend * 0.12;
          float veil = textureLod(puffs, comb, 2.0).r * 0.7 + textureLod(puffs, comb * vec2(3.1, 3.7), 2.0).r * 0.3;
          color = mix(color, mix(lit, horizon, 0.3), smoothstep(0.42, 0.95, veil) * smoothstep(0.35, 0.7, bend) * 0.5 * clear * smoothstep(0.03, 0.35, d.y));
          #ifdef CLOUDS
          vec2 cloud = mix(clouds(before, d, blend.y), clouds(after, d, blend.z), blend.x);
          if (cloud.x > 0.002) {
            float sun = min(1.0, cloud.y / cloud.x * 1.35);
            // Canto encendido: donde la nube es fina y el sol queda detrás.
            float edge = (1.0 - cloud.x) * pow(s, 10.0) * clear * day;
            vec3 tone = mix(dim, lit, sun) + sunColor * edge * 0.9;
            // Las del fondo se pierden en el aire.
            tone = mix(horizon, tone, smoothstep(0.0, 0.28, d.y) * 0.8 + 0.2);
            color = mix(color, tone, cloud.x * smoothstep(0.012, 0.13, d.y));
          }
          #endif
        }
        // Medio nivel de grano: sin él, el degradado sale a franjas.
        color += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 400.0 * (0.2 + color);
        gl_FragColor = vec4(max(color, 0.0), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  sky.frustumCulled = false;
  // Va detrás de lo opaco: así solo se pintan los puntos que se ven.
  sky.renderOrder = 1;
  return sky;
}
