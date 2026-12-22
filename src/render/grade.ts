import * as THREE from 'three';

/**
 * Revelado de color, en el paso de tonos de cada material (sin pase extra):
 * contraste suave, color vivo, sombras hacia el azul violeta y luces cálidas.
 */
export function installGrade(renderer: THREE.WebGLRenderer): void {
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure * 1.16;
  // Curva por canal mezclada con curva por luminancia: conserva el color en las luces.
  float luma = max(dot(color, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  float curved = luma * (2.51 * luma * 0.6 + 0.03) / (luma * 0.6 * (2.43 * luma * 0.6 + 0.59) + 0.14) * 0.6;
  vec3 c = color * 0.6;
  vec3 each = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  color = mix(each, color * (curved / luma), 0.45);
  float tone = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(vec3(tone), color, 1.16);
  color += mix(vec3(0.000, 0.001, 0.012), vec3(0.010, 0.002, 0.000), smoothstep(0.02, 0.55, tone));
  return clamp(color, 0.0, 1.0);
}`,
  );
  renderer.toneMapping = THREE.CustomToneMapping;
}
