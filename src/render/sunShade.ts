import * as THREE from 'three';
import { mistUniforms } from './mist';

/** Medio lado de cada mapa, en metros, y su resolución. */
export const SPAN = 30;
const STILL_SPAN = 38;
const MOVING_TEXELS = 2048;
const STILL_TEXELS = 2560;
/** Metros que se aleja el jugador antes de rehacer las sombras de lo quieto. */
const DRIFT = 6;

const UP = new THREE.Vector3(0, 1, 0);

/**
 * El sombreado de Three.js solo sabe de una luz por mapa. La segunda luz
 * direccional no alumbra: su sombra se suma a la del sol y se salta su cálculo.
 */
export function installSunShade(): void {
  // El paquete compilado de Three.js compacta espacios y saltos de línea.
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  const loop = /(#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_DIR_LIGHTS; i \+\+ \) \{)([\s\S]*?)(RE_Direct\([^;]*\);)(\s*\}\s*#pragma unroll_loop_end)/;
  if (!loop.test(chunk)) throw new Error('El sombreado de Three.js ha cambiado: revisa sunShade.ts');
  THREE.ShaderChunk.lights_fragment_begin = chunk.replace(loop, (_all, head: string, body: string, direct: string, tail: string) => `float stillShade = 1.0;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
if ( receiveShadow ) {
  directionalLightShadow = directionalLightShadows[ 1 ];
  stillShade = getShadow( directionalShadowMap[ 1 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 1 ] );
}
#endif
${head}
#if UNROLLED_LOOP_INDEX < 1
${body}
directLight.color *= stillShade;
#ifdef USE_FOG
directLight.color *= cloudShade();
#endif
${direct}
#endif
${tail}`);
  skipDarkLamps();
}

/**
 * Three.js hace todo el cálculo del brillo por cada luz puntual, también por las
 * apagadas y las que no llegan a ese píxel: con una por farola era la mitad del
 * trabajo de la gráfica.
 */
function skipDarkLamps(): void {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  const lamp = /(getPointLightInfo\([^;]*;[\s\S]*?)(RE_Direct\([^;]*\);)/;
  if (!lamp.test(chunk)) throw new Error('El sombreado de Three.js ha cambiado: revisa sunShade.ts');
  // Apagada o fuera de su alcance, ni siquiera se mide la distancia con raíces y potencias, ni se copia la luz entera.
  THREE.ShaderChunk.lights_fragment_begin = chunk.replace(lamp, (_all, info: string, direct: string) => `if ( pointLight.color.r > 0.0 && dot( pointLight.position - geometryPosition, pointLight.position - geometryPosition ) < pointLight.distance * pointLight.distance ) { ${info}if ( directLight.visible ) { ${direct} } }`);
  loopLamps();
}

/** Menos que esto no llega a mover ni un nivel de color. */
const DARK = 1e-4;

/**
 * Dice a los sombreadores hasta qué luz hay que mirar. De día están todas apagadas, y preguntárselo a las 22 en cada
 * píxel costaba hasta 3 ms en una gráfica integrada. `lights`, todas las de la escena y en su orden.
 */
export function countLamps(lights: readonly THREE.PointLight[]): number {
  let last = 0;
  lights.forEach(({ intensity, color }, i) => { if (intensity * Math.max(color.r, color.g, color.b) > DARK) last = i + 1; });
  mistUniforms.uLitLamps.value = last;
  return last;
}

/**
 * Three.js copia el cálculo entero una vez por cada luz puntual. Como bucle de verdad la imagen es la misma, y en
 * Windows cada sombreador se compila en una fracción del tiempo: eran segundos de carga y congelaciones al estrenar
 * un material.
 */
function loopLamps(): void {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  const loop = /#pragma unroll_loop_start\s+(for \( int i = 0; i < NUM_POINT_LIGHTS; i \+\+ \) \{[\s\S]*?\})\s*#pragma unroll_loop_end/;
  // Las farolas no dan sombra: su trozo solo vale desenrollado.
  const shadow = /#if defined\( USE_SHADOWMAP \) && \( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS \)[\s\S]*?#endif/;
  const body = loop.exec(chunk)?.[1];
  if (!body || !shadow.test(body)) throw new Error('El sombreado de Three.js ha cambiado: revisa sunShade.ts');
  const copy = 'pointLight = pointLights[ i ];';
  const asked = 'pointLight.color.r > 0.0 && dot( pointLight.position - geometryPosition, pointLight.position - geometryPosition ) < pointLight.distance * pointLight.distance ) {';
  if (!body.includes(copy) || !body.includes(asked)) throw new Error('El sombreado de Three.js ha cambiado: revisa sunShade.ts');
  THREE.ShaderChunk.lights_fragment_begin = chunk.replace(loop, () => body.replace(shadow, '')
    .replace(copy, '\n#ifdef USE_FOG\nif ( i >= uLitLamps ) break;\n#endif\n')
    .replace(asked, () => `${asked.replaceAll('pointLight.', 'pointLights[ i ].')} ${copy}`));
}

/**
 * Sombras del sol en dos mapas. El del barrio se rehace solo cuando cambia algo
 * o el jugador se aleja; el de gente, coches y objetos sueltos, siempre que se
 * mueven.
 */
export class SunShade {
  readonly sun = new THREE.DirectionalLight(0xffe2b8, 2.4);
  /** Sombras de lo quieto; no da luz. */
  private readonly still = new THREE.DirectionalLight(0x000000, 0);
  private readonly center = new THREE.Vector3(Infinity, 0, 0);
  private readonly at = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  /** Raíces de lo que no se mueve. */
  readonly fixed: THREE.Object3D[] = [];
  private readonly hidden: THREE.Object3D[] = [];

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene) {
    // El orden importa: el sol tiene que ser la primera luz direccional.
    for (const [light, span, texels] of [[this.sun, SPAN, MOVING_TEXELS], [this.still, STILL_SPAN, STILL_TEXELS]] as const) {
      light.castShadow = true;
      const { shadow } = light;
      shadow.mapSize.set(texels, texels);
      shadow.bias = -0.0005;
      shadow.normalBias = 0.02;
      shadow.autoUpdate = false;
      Object.assign(shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 120 });
      const update = shadow.updateMatrices.bind(shadow);
      // Justo antes de dibujar cada mapa se aparta lo que va en el otro; la
      // lista de lo que se ve en pantalla ya está hecha a estas alturas.
      shadow.updateMatrices = (...args: Parameters<typeof update>) => {
        this.restore();
        for (const root of this.scene.children) {
          if (!root.visible || this.fixed.includes(root) === (light === this.still)) continue;
          root.visible = false;
          this.hidden.push(root);
        }
        update(...args);
      };
      scene.add(light, light.target);
    }
    this.refresh();
  }

  /** Coloca el sol; true si el centro de las sombras ha cambiado. */
  follow(focus: THREE.Vector3, offset: THREE.Vector3): boolean {
    this.place(this.sun, focus, offset, (SPAN * 2) / MOVING_TEXELS);
    if (this.center.distanceTo(focus) > DRIFT) this.still.shadow.needsUpdate = true;
    if (this.still.shadow.needsUpdate) {
      this.center.copy(focus);
      this.place(this.still, focus, offset, (STILL_SPAN * 2) / STILL_TEXELS);
      this.renderer.shadowMap.needsUpdate = true;
    }
    const moved = !this.at.equals(this.sun.target.position);
    this.at.copy(this.sun.target.position);
    return moved;
  }

  /** Sombras estables: el centro se ajusta al texel en los ejes de la propia luz. */
  private place(light: THREE.DirectionalLight, focus: THREE.Vector3, offset: THREE.Vector3, texel: number): void {
    this.dir.copy(offset).normalize();
    this.right.crossVectors(UP, this.dir).normalize();
    this.up.crossVectors(this.dir, this.right);
    const across = focus.dot(this.right);
    const along = focus.dot(this.up);
    light.target.position.copy(focus)
      .addScaledVector(this.right, Math.round(across / texel) * texel - across)
      .addScaledVector(this.up, Math.round(along / texel) * texel - along);
    light.position.copy(light.target.position).add(offset);
  }

  /** Se ha movido alguien o algo suelto. */
  stir(): void {
    this.sun.shadow.needsUpdate = true;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Ha cambiado el barrio, la hora o la vista. */
  refresh(): void {
    this.still.shadow.needsUpdate = true;
    this.stir();
  }

  /** Vuelve a mostrar lo apartado: hay que llamarla después de dibujar. */
  restore(): void {
    for (const root of this.hidden) root.visible = true;
    this.hidden.length = 0;
  }
}
