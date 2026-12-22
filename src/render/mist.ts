import * as THREE from 'three';

/**
 * Niebla con profundidad: aire azulado que crece detrás del jugador, bancos bajos
 * que derivan con el viento y un halo cálido hacia el sol. Sustituye al bloque
 * de niebla de Three.js, así que vale para todos los materiales con `fog`.
 */
export const mistUniforms = {
  /** Punto que siempre se ve limpio y distancia de la cámara a ese punto. */
  uMistFocus: { value: new THREE.Vector4(0, 0, 0, 20) },
  /** Densidad del aire, fuerza de los bancos bajos y tiempo. */
  uMistAir: { value: new THREE.Vector3(0.02, 0.3, 0) },
  uMistSunDir: { value: new THREE.Vector3(0, 1, 0) },
  /** En el espacio de color de salida, como `fogColor`. */
  uMistSunColor: { value: new THREE.Vector3(1, 0.9, 0.75) },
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
#endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
vec3 mistRay = vMistWorld - cameraPosition;
float mistLength = length(mistRay);
float mistRise = max(0.0, vMistWorld.y - uMistFocus.y);
float mistAir = 1.0 - exp(-uMistAir.x * max(0.0, mistLength - uMistFocus.w - 1.5) * (0.55 + 0.45 * exp(-mistRise * 0.09)));
vec2 mistAt = vMistWorld.xz * 0.055 + vec2(uMistAir.z * 0.035, uMistAir.z * 0.021);
float mistBank = mistNoise(mistAt) * 0.6 + mistNoise(mistAt * 2.7 - uMistAir.z * 0.02) * 0.4;
float mistAway = smoothstep(5.0, 26.0, distance(vMistWorld.xz, uMistFocus.xz));
float mistLow = uMistAir.y * smoothstep(0.32, 0.78, mistBank) * mistAway * exp(-mistRise * 0.38);
float mistSun = pow(max(0.0, dot(mistRay / max(mistLength, 0.001), uMistSunDir) * 0.5 + 0.5), 3.0);
gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uMistSunColor, mistSun * 0.75), 1.0 - (1.0 - mistAir) * (1.0 - mistLow));
#endif`;
}
