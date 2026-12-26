import * as THREE from 'three';

/** Cielo degradado con sol y nubes de bloques, dibujado siempre al fondo. El horizonte debe coincidir con la niebla. */
export function createSky(horizon: THREE.Color, sunDirection: THREE.Vector3): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: horizon },
      zenith: { value: new THREE.Color(0x3f78c4) },
      drift: { value: 0 },
      cover: { value: 0 },
      sunDir: { value: sunDirection.clone().normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 zenith;
      uniform float drift;
      uniform float cover;
      uniform vec3 sunDir;
      varying vec3 vDir;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      // Una celda es nube o no lo es: de ahí los bloques.
      float cloud(vec2 p) {
        vec2 cell = floor(p) + 0.5;
        return step(mix(0.63, 0.3, cover), noise(cell * vec2(0.11, 0.19)) * 0.7 + noise(cell * 0.43 + 9.0) * 0.3);
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 color = mix(horizon, zenith, pow(clamp(d.y, 0.0, 1.0), 0.6));
        float s = max(dot(d, sunDir), 0.0);
        color += vec3(1.0, 0.85, 0.6) * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.25) * (1.0 - cover);
        if (d.y > 0.03) {
          // Capa con grosor: la base se ve rosada y los cantos, claros.
          vec3 lit = mix(vec3(1.0, 0.93, 0.92), horizon, 0.25) * (0.06 + 0.94 * smoothstep(0.02, 0.45, dot(horizon, vec3(0.34))));
          // De noche solo se adivinan, con el color del cielo.
          lit = mix(horizon * 1.5 + 0.012, lit, smoothstep(0.02, 0.20, dot(horizon, vec3(0.34))));
          float hit = 0.0;
          float depth = 0.0;
          for (int i = 0; i < 20; i++) {
            float h = 1.0 + float(i) * 0.007;
            hit = cloud(d.xz / d.y * h * 11.0 + vec2(drift * 0.05, 0.0));
            depth = float(i);
            if (hit > 0.5) break;
          }
          vec3 shade = depth < 0.5 ? mix(lit, zenith, 0.16) : lit;
          color = mix(color, shade, hit * 0.88 * smoothstep(0.05, 0.24, d.y));
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
}
