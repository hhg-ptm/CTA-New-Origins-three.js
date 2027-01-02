import * as THREE from 'three';

/** Píxeles que se dibujan como mucho: en una pantalla enorme no se dobla lo que ya sobra. */
const MOST_PIXELS = 2880 * 1620;
/** Muestras por lado de cada píxel cuando la pantalla es corriente. */
const EXTRA = 1.5;

/** Cuántos píxeles se dibujan por cada uno de la ventana: de más, para que los bordes salgan limpios. */
export function drawScale(width: number, height: number, density: number, sharp: boolean): number {
  const native = Math.min(density, 2);
  if (!sharp) return Math.min(1, native);
  const room = Math.sqrt(MOST_PIXELS / Math.max(1, width * height));
  return Math.max(native, Math.min(native * EXTRA, 2, room));
}

/** Lo que cambia con la hora y el tiempo. */
export interface Mood {
  /** Fuerza del resplandor y brillo a partir del cual aparece. */
  glow: number;
  threshold: number;
  /** Sombra en los rincones y al pie de las cosas. */
  shade: number;
}

const VERTEX = `varying vec2 vAt;
void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** De la profundidad guardada a metros delante de la cámara. */
const DEPTH = `uniform sampler2D uDepth;
uniform vec2 uRange;
uniform vec2 uLens;
float away(vec2 at) { float d = texture2D(uDepth, at).x; return uRange.x * uRange.y / (uRange.y - d * (uRange.y - uRange.x)); }
vec3 spot(vec2 at) { float z = away(at); return vec3((at * 2.0 - 1.0) * uLens * z, -z); }`;

const SHADE = `${DEPTH}
uniform vec2 uTexel;
varying vec2 vAt;
const float REACH = 0.75;
void main() {
  vec3 p = spot(vAt);
  if (-p.z > 130.0) { gl_FragColor = vec4(1.0); return; }
  // De los dos vecinos, el que menos salta: así la normal no se tuerce en los bordes.
  vec3 r = spot(vAt + vec2(uTexel.x, 0.0)) - p, l = p - spot(vAt - vec2(uTexel.x, 0.0));
  vec3 u = spot(vAt + vec2(0.0, uTexel.y)) - p, d = p - spot(vAt - vec2(0.0, uTexel.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831;
  vec2 size = min(vec2(0.10), REACH / (uLens * 2.0 * -p.z));
  float sum = 0.0;
  for (int i = 0; i < 12; i ++) {
    float k = (float(i) + 0.5) / 12.0;
    float a = turn + float(i) * 2.3999632;
    vec3 v = spot(vAt + vec2(cos(a), sin(a)) * k * size) - p;
    float far = dot(v, v);
    sum += max(0.0, dot(v, n) - 0.012 - 0.0009 * -p.z) / (far + 0.02) * max(0.0, 1.0 - far / (REACH * REACH));
  }
  gl_FragColor = vec4(vec3(clamp(1.0 - sum * 0.17, 0.0, 1.0)), 1.0);
}`;

/** Quita el grano de la sombra sin que se salga de los bordes. */
const SMOOTH = `${DEPTH}
uniform sampler2D uFrom;
uniform vec2 uTexel;
varying vec2 vAt;
void main() {
  float here = away(vAt), sum = 0.0, all = 0.0;
  for (int y = -2; y <= 2; y ++) for (int x = -2; x <= 2; x ++) {
    vec2 at = vAt + vec2(float(x), float(y)) * uTexel;
    float w = max(0.0001, 1.0 - abs(away(at) - here) * 2.5);
    sum += texture2D(uFrom, at).x * w;
    all += w;
  }
  gl_FragColor = vec4(vec3(sum / all), 1.0);
}`;

const BRIGHT = `uniform sampler2D uFrom;
uniform vec2 uTexel;
uniform float uThreshold;
varying vec2 vAt;
void main() {
  vec3 sum = vec3(0.0);
  for (int y = 0; y < 2; y ++) for (int x = 0; x < 2; x ++) {
    vec3 c = texture2D(uFrom, vAt + (vec2(float(x), float(y)) - 0.5) * uTexel).rgb;
    float top = max(c.r, max(c.g, c.b));
    sum += c * c * smoothstep(uThreshold, 1.0, top);
  }
  gl_FragColor = vec4(sum * 0.25, 1.0);
}`;

const BLUR = `uniform sampler2D uFrom;
uniform vec2 uTexel;
varying vec2 vAt;
void main() {
  vec3 c = texture2D(uFrom, vAt).rgb * 0.227027;
  c += (texture2D(uFrom, vAt + uTexel * 1.384615).rgb + texture2D(uFrom, vAt - uTexel * 1.384615).rgb) * 0.316216;
  c += (texture2D(uFrom, vAt + uTexel * 3.230769).rgb + texture2D(uFrom, vAt - uTexel * 3.230769).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}`;

/**
 * Pixelado de una figura, de los hombros a los pies: cada casilla es la media de lo que tapa. Las casillas van con el
 * cuerpo, no con la pantalla, para que no bailen al mover la cámara.
 */
const VEIL = `uniform sampler2D uFrom;
uniform vec2 uTexel;
uniform float uCell;
/** En píxeles: dónde cae cada punto del cuerpo y cuánto tapa alrededor. Pecho, cadera, rodillas y pies. */
uniform vec3 uBody[6];
varying vec2 vAt;
float off(vec2 p, vec3 a, vec3 b) {
  vec2 d = b.xy - a.xy;
  float k = clamp(dot(p - a.xy, d) / max(dot(d, d), 0.001), 0.0, 1.0);
  return length(p - a.xy - d * k) - mix(a.z, b.z, k);
}
void main() {
  vec2 corner = uBody[1].xy + floor((gl_FragCoord.xy - uBody[1].xy) / uCell) * uCell;
  vec2 p = corner + uCell * 0.5;
  float far = min(off(p, uBody[0], uBody[1]), min(min(off(p, uBody[1], uBody[2]), off(p, uBody[2], uBody[4])), min(off(p, uBody[1], uBody[3]), off(p, uBody[3], uBody[5]))));
  if (far > 0.0) {
    gl_FragColor = vec4(texture2D(uFrom, vAt).rgb, 1.0);
    return;
  }
  vec3 sum = vec3(0.0);
  for (int y = 0; y < 4; y ++) for (int x = 0; x < 4; x ++) sum += texture2D(uFrom, (corner + (vec2(float(x), float(y)) + 0.5) * uCell * 0.25) * uTexel).rgb;
  gl_FragColor = vec4(sum / 16.0, 1.0);
}`;
/** Metros que se tapan alrededor de cada punto, y el lado de una casilla. */
const VEIL_M = [0.3, 0.34, 0.24, 0.24, 0.2, 0.2] as const;
const CELL_M = 0.085;

const JOIN = `uniform sampler2D uFrom;
uniform sampler2D uShade;
uniform sampler2D uNear;
uniform sampler2D uWide;
uniform sampler2D uDepth;
uniform vec2 uRange;
/** Un píxel de la pantalla, en la imagen dibujada. */
uniform vec2 uTexel;
uniform vec4 uMix;
varying vec2 vAt;
vec3 pick(vec2 at) {
  // Cuatro tomas repartidas por el píxel: reparte lo dibujado de más.
  vec2 q = uTexel * 0.25;
  return 0.25 * (texture2D(uFrom, at + vec2(q.x, q.y)).rgb + texture2D(uFrom, at + vec2(-q.x, q.y)).rgb + texture2D(uFrom, at + vec2(q.x, -q.y)).rgb + texture2D(uFrom, at - q).rgb);
}
void main() {
  vec3 c = pick(vAt);
  vec3 n = texture2D(uFrom, vAt + vec2(0.0, uTexel.y)).rgb, s = texture2D(uFrom, vAt - vec2(0.0, uTexel.y)).rgb;
  vec3 e = texture2D(uFrom, vAt + vec2(uTexel.x, 0.0)).rgb, w = texture2D(uFrom, vAt - vec2(uTexel.x, 0.0)).rgb;
  // Enfoque que respeta los bordes: donde ya hay mucho contraste apenas actúa.
  vec3 low = min(c, min(min(n, s), min(e, w))), high = max(c, max(max(n, s), max(e, w)));
  vec3 room = sqrt(clamp(min(low, 1.0 - high) / max(high, 0.001), 0.0, 1.0));
  vec3 k = -room * uMix.x;
  c = clamp((c + (n + s + e + w) * k) / (1.0 + 4.0 * k), 0.0, 1.0);
  if (uMix.y > 0.0) {
    float d = texture2D(uDepth, vAt).x;
    float z = uRange.x * uRange.y / (uRange.y - d * (uRange.y - uRange.x));
    // En lo muy claro y a lo lejos, donde manda el aire, la sombra se pierde.
    float dark = (1.0 - texture2D(uShade, vAt).x) * uMix.y * (1.0 - smoothstep(45.0, 120.0, z));
    c *= mix(vec3(1.0), vec3(0.20, 0.17, 0.26), clamp(dark, 0.0, 0.7));
  }
  if (uMix.z > 0.0) {
    vec3 glow = (texture2D(uNear, vAt).rgb * 0.55 + texture2D(uWide, vAt).rgb * 0.75) * uMix.z;
    c = 1.0 - (1.0 - c) * (1.0 - clamp(glow, 0.0, 1.0));
  }
  // Grano mínimo: evita los escalones de color en el cielo y la niebla.
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

/**
 * Último paso de la imagen. La escena se dibuja aparte, con más píxeles de los que tiene la
 * pantalla, y al reducirla se enfoca, se oscurecen los rincones y se le da resplandor a las luces.
 */
export class Finish {
  readonly mood: Mood = { glow: 0.2, threshold: 0.85, shade: 1 };
  /** Rincones y resplandor; sin ellos solo se reduce y se enfoca. */
  effects = true;
  private scale = 1;
  private readonly size = new THREE.Vector2();
  private readonly frame: THREE.WebGLRenderTarget;
  private readonly shade = target();
  private readonly shadeSoft = target();
  private readonly near = [target(), target()] as const;
  private readonly wide = [target(), target()] as const;
  private readonly quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
  private readonly stage = new THREE.Scene();
  private readonly flat = new THREE.Camera();
  private readonly passes = { shade: pass(SHADE), smooth: pass(SMOOTH), bright: pass(BRIGHT), blur: pass(BLUR), join: pass(JOIN), veil: pass(VEIL) };
  /** Cuerpo que hay que pixelar, en el mapa: pecho, cadera, rodillas y pies. Lo normal es que no haya ninguno. */
  veil: readonly THREE.Vector3[] | null = null;
  /** La imagen ya tapada; solo existe mientras hace falta. */
  private veiled: { frame: THREE.WebGLRenderTarget; shade: THREE.WebGLRenderTarget } | null = null;
  private readonly spots = VEIL_M.map(() => new THREE.Vector3());

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.frame = new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8', depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    // Three.js solo revela el color al dibujar en pantalla o en el destino de unas gafas: este hace de pantalla.
    (this.frame as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);
  }

  /** Compila los pasos sin pintar nada; sin esto se esperaban, de uno en uno, en el primer fotograma. */
  compile(): Promise<unknown> {
    const { renderer, passes, stage, flat } = this;
    const before = renderer.getRenderTarget();
    const done = Object.values(passes).map((material) => {
      renderer.setRenderTarget(material === passes.join ? null : this.shade);
      return renderer.compileAsync(new THREE.Mesh(this.quad.geometry, material), flat, stage);
    });
    renderer.setRenderTarget(before);
    return Promise.all(done);
  }

  /** Alto de la imagen que se dibuja, en píxeles. */
  get height(): number {
    return this.frame.height;
  }

  /** `scale`: píxeles dibujados por cada píxel de la pantalla. */
  resize(scale: number): void {
    this.scale = scale;
    this.fit();
  }

  private fit(): void {
    this.renderer.getDrawingBufferSize(this.size);
    const w = Math.max(4, Math.round(this.size.x * this.scale));
    const h = Math.max(4, Math.round(this.size.y * this.scale));
    if (this.frame.width === w && this.frame.height === h) return;
    this.frame.setSize(w, h);
    // Los efectos son manchas suaves: les basta una fracción de la pantalla.
    const part = (share: number, ...list: THREE.WebGLRenderTarget[]): void => list.forEach((t) => t.setSize(Math.max(2, Math.ceil(this.size.x * share)), Math.max(2, Math.ceil(this.size.y * share))));
    part(0.5, this.shade, this.shadeSoft);
    part(0.25, ...this.near);
    part(0.125, ...this.wide);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const { renderer, passes, frame, mood } = this;
    this.fit();
    renderer.setRenderTarget(frame);
    renderer.render(scene, camera);
    const lens = { uDepth: frame.depthTexture, uRange: [camera.near, camera.far], uLens: [camera.projectionMatrixInverse.elements[0]!, camera.projectionMatrixInverse.elements[5]!] };
    const { veil } = this;
    if (veil) this.veiled ??= { frame: target(), shade: target() };
    else if (this.veiled) {
      this.veiled.frame.dispose();
      this.veiled.shade.dispose();
      this.veiled = null;
    }
    const drawn = veil ? this.hide(veil, camera, frame, this.veiled!.frame) : frame.texture;
    if (this.effects) {
      this.run(passes.shade, this.shade, lens, this.shade);
      this.run(passes.smooth, this.shadeSoft, { ...lens, uFrom: this.shade.texture }, this.shade);
      // La sombra de los rincones dibujaría la figura por encima de lo tapado.
      if (veil) this.hide(veil, camera, this.shadeSoft, this.veiled!.shade);
      this.run(passes.bright, this.near[0], { uFrom: drawn, uThreshold: mood.threshold }, this.near[0]);
      this.blur(this.near, this.near[0]);
      this.blur(this.wide, this.near[0]);
    }
    const { x, y } = this.size;
    this.run(passes.join, null, {
      uFrom: drawn, uShade: (this.veiled?.shade ?? this.shadeSoft).texture, uNear: this.near[0].texture, uWide: this.wide[0].texture, uDepth: frame.depthTexture, uRange: lens.uRange,
      uMix: [0.13, this.effects ? mood.shade : 0, this.effects ? mood.glow : 0, 0],
    }, { width: x, height: y });
  }

  private hide(body: readonly THREE.Vector3[], camera: THREE.PerspectiveCamera, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget): THREE.Texture {
    const { spots } = this;
    const { width, height } = from;
    if (to.width !== width || to.height !== height) to.setSize(width, height);
    const [lensX, lensY] = [camera.projectionMatrix.elements[0]!, camera.projectionMatrix.elements[5]!];
    let scale = 0;
    spots.forEach((spot, i) => {
      spot.copy(body[i]!).applyMatrix4(camera.matrixWorldInverse);
      // Lo que queda a la espalda de la cámara no se ve: se deja justo delante, muy lejos del borde.
      const away = Math.max(0.05, -spot.z);
      const px = (lensY * height) / 2 / away;
      if (i === 1) scale = px;
      spot.set(((spot.x * lensX) / away + 1) * 0.5 * width, ((spot.y * lensY) / away + 1) * 0.5 * height, VEIL_M[i]! * px);
    });
    this.run(this.passes.veil, to, { uFrom: from.texture, uBody: spots, uCell: Math.min(height / 16, Math.max(height / 100, CELL_M * scale)) }, to);
    return to.texture;
  }

  /** A lo ancho y a lo alto; acaba en el primero de los dos. */
  private blur(pair: readonly [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget], from: THREE.WebGLRenderTarget): void {
    const [a, b] = pair;
    this.run(this.passes.blur, b, { uFrom: from.texture, uTexel: [1 / a.width, 0] });
    this.run(this.passes.blur, a, { uFrom: b.texture, uTexel: [0, 1 / a.height] });
  }

  private run(material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, values: Record<string, unknown>, texel?: { width: number; height: number }): void {
    if (texel) values = { ...values, uTexel: [1 / texel.width, 1 / texel.height] };
    for (const [name, value] of Object.entries(values)) (material.uniforms[name] ??= { value: null }).value = value;
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.stage, this.flat);
  }
}

function target(): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
}

function pass(fragmentShader: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
}
