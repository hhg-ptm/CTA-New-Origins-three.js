/** Ruido y ondas de lluvia en GLSL, comunes al suelo mojado y al agua. */
export const RIPPLES = /* glsl */ `
float die2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float lattice(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(die2(i), die2(i + vec2(1, 0)), f.x), mix(die2(i + vec2(0, 1)), die2(i + vec2(1, 1)), f.x), f.y);
}
/** Ondas de las gotas: anillos que se abren en cada casilla, cada uno a su tiempo. */
vec2 drops(vec2 p, float t) {
  vec2 sum = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (k == 0 ? 3.1 : 4.3) + float(k) * 17.0;
    vec2 cell = floor(q);
    float when = t * 1.6 + die2(cell) * 9.0;
    vec2 off = fract(q) - 0.5 - (vec2(die2(cell + floor(when)), die2(cell + floor(when) + 5.0)) - 0.5) * 0.5;
    float r = length(off);
    float age = fract(when);
    sum += off / max(r, 0.01) * sin((r - age * 0.45) * 60.0) * smoothstep(0.09, 0.0, abs(r - age * 0.45)) * (1.0 - age);
  }
  return sum;
}`;
