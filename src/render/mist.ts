import * as THREE from 'three';

/**
 * Niebla con profundidad: aire azulado que crece detrás del jugador, bancos bajos
 * que derivan con el viento y un halo cálido hacia el sol. Sustituye al bloque
 * de niebla de Three.js, así que vale para todos los materiales con `fog`.
 */
/** Donde el aire se cierra del todo: más allá no hace falta dibujar nada. */
export const MIST_END_M = 3200;
/** Coches cuyos faros alumbran a la vez lo que tienen delante. */
export const BEAMS = 6;

export const mistUniforms = {
  /** Punto que siempre se ve limpio y distancia de la cámara a ese punto. */
  uMistFocus: { value: new THREE.Vector4(0, 0, 0, 20) },
  /** Inversa de los metros a los que el aire se come casi dos tercios del color, fuerza de los bancos bajos y tiempo. */
  uMistAir: { value: new THREE.Vector3(0.02, 0.3, 0) },
  uMistSunDir: { value: new THREE.Vector3(0, 1, 0) },
  /** En el espacio de color de salida, como `fogColor`. */
  uMistSunColor: { value: new THREE.Vector3(1, 0.9, 0.75) },
  /** Faros cercanos: sitio y fuerza, y hacia dónde alumbran. */
  uBeams: { value: 0 },
  /** Cuántas luces puntuales hay que repasar en cada píxel: las que van detrás están todas apagadas. */
  uLitLamps: { value: 1000 },
  uBeamAt: { value: Array.from({ length: BEAMS }, () => new THREE.Vector4()) },
  /** Hasta dónde llega cada haz y medio ancho de lo que lo corta. */
  uBeamCut: { value: Array.from({ length: BEAMS }, () => new THREE.Vector3(99, 0, 0)) },
  /** Sombras de las nubes: por dónde van y cuánto oscurecen. */
  uClouds: { value: new THREE.Vector3(0, 0, 0) },
  uBeamWay: { value: Array.from({ length: BEAMS }, () => new THREE.Vector2(0, 1)) },
};

/** Conecta los uniforms compartidos; los `onBeforeCompile` propios deben llamarla. */
export function mist(shader: { uniforms: Record<string, THREE.IUniform> }): void {
  Object.assign(shader.uniforms, mistUniforms);
}

export function installMist(): void {
  THREE.Material.prototype.onBeforeCompile = mist;
  THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying float vFogDepth;
varying vec3 vMistWorld;
#endif`;
  THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogDepth = - mvPosition.z;
vMistWorld = (inverse(viewMatrix) * mvPosition).xyz;
#endif`;
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor;
varying float vFogDepth;
varying vec3 vMistWorld;
uniform float fogNear;
uniform float fogFar;
uniform vec4 uMistFocus;
uniform vec3 uMistAir;
uniform vec3 uMistSunDir;
uniform vec3 uMistSunColor;
uniform int uBeams;
uniform int uLitLamps;
uniform vec4 uBeamAt[${BEAMS}];
uniform vec2 uBeamWay[${BEAMS}];
uniform vec3 uBeamCut[${BEAMS}];
uniform vec3 uClouds;
#ifdef STANDARD
/** Luz de los faros sobre lo que está de pie: el suelo le da de refilón, y ese lo pinta el haz. */
vec3 beamsOn(vec3 facing) {
  float sum = 0.0;
  for (int i = 0; i < ${BEAMS}; i ++) {
    if (i >= uBeams) break;
    vec3 gap = vMistWorld - uBeamAt[i].xyz;
    float along = dot(gap.xz, uBeamWay[i]);
    if (along < 0.15 || along > 17.0) continue;
    float side = dot(gap.xz, vec2(-uBeamWay[i].y, uBeamWay[i].x));
    float aside = side / (0.75 + along * 0.3);
    float lift = (gap.y - along * uBeamCut[i].z) / (0.5 + along * 0.15);
    float cone = exp(-aside * aside - lift * lift) * (1.0 - along / 17.0) * uBeamAt[i].w;
    // Sombra de lo que tiene delante: se abre con la distancia.
    float shade = uBeamCut[i].y * max(1.0, along / uBeamCut[i].x);
    cone *= 1.0 - smoothstep(0.5, 1.1, along - uBeamCut[i].x) * (1.0 - smoothstep(shade * 0.85, shade * 1.25, abs(side)));
    sum += cone * max(0.0, dot(facing, -normalize((viewMatrix * vec4(gap, 0.0)).xyz)));
  }
  return vec3(1.0, 0.87, 0.64) * sum;
}
#endif
float mistHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float mistNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mistHash(i), mistHash(i + vec2(1, 0)), f.x), mix(mistHash(i + vec2(0, 1)), mistHash(i + vec2(1, 1)), f.x), f.y);
}
/** Lo que deja pasar del sol la nube que toca encima. */
float cloudShade() {
  if (uClouds.z <= 0.0) return 1.0;
  vec2 at = vMistWorld.xz * 0.021 + uClouds.xy;
  float veil = mistNoise(at) * 0.62 + mistNoise(at * 2.3 + 7.0) * 0.27 + mistNoise(at * 5.1 + 3.0) * 0.11;
  return 1.0 - uClouds.z * smoothstep(0.50, 0.68, veil);
}
#endif`;
  THREE.ShaderChunk.lights_fragment_end += `
#if defined( USE_FOG ) && defined( STANDARD )
if (uBeams > 0) reflectedLight.directDiffuse += diffuseColor.rgb * beamsOn(normal);
#endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
vec3 mistRay = vMistWorld - cameraPosition;
float mistLength = length(mistRay);
float mistRise = max(0.0, vMistWorld.y - uMistFocus.y);
// Limpio en la calle y cada vez más espeso al fondo, hasta cerrar donde acaba lo que se dibuja.
float mistFar = max(0.0, mistLength - uMistFocus.w - 6.0);
float mistAir = 1.0 - exp(-pow(uMistAir.x * mistFar, 1.35) * (0.7 + 0.3 * exp(-mistRise * 0.05))) * (1.0 - smoothstep(${(MIST_END_M * 0.72).toFixed(1)}, ${MIST_END_M.toFixed(1)}, mistFar));
vec2 mistAt = vMistWorld.xz * 0.055 + vec2(uMistAir.z * 0.035, uMistAir.z * 0.021);
float mistBank = mistNoise(mistAt) * 0.6 + mistNoise(mistAt * 2.7 - uMistAir.z * 0.02) * 0.4;
float mistAway = smoothstep(5.0, 26.0, distance(vMistWorld.xz, uMistFocus.xz));
float mistLow = uMistAir.y * smoothstep(0.32, 0.78, mistBank) * mistAway * exp(-mistRise * 0.38);
float mistSun = pow(max(0.0, dot(mistRay / max(mistLength, 0.001), uMistSunDir) * 0.5 + 0.5), 3.0);
gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uMistSunColor, mistSun * 0.75), 1.0 - (1.0 - mistAir) * (1.0 - mistLow));
#endif`;
}
