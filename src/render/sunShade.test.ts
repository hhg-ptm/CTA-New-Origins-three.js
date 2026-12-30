import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { installMist, mistUniforms } from './mist';
import { countLamps, installSunShade } from './sunShade';

describe('luces puntuales', () => {
  beforeAll(() => {
    installMist();
    installSunShade();
  });

  const lamps = (...powers: number[]): THREE.PointLight[] => powers.map((p) => new THREE.PointLight(0xffffff, p));

  it('se miran hasta la última encendida, y ninguna si están todas apagadas', () => {
    expect(countLamps(lamps(0, 0, 0))).toBe(0);
    expect(countLamps(lamps(5, 0, 0))).toBe(1);
    expect(countLamps(lamps(0, 3, 0))).toBe(2);
    expect(countLamps(lamps(0, 0, 0.01))).toBe(3);
    expect(mistUniforms.uLitLamps.value).toBe(3);
  });

  it('lo que queda de una luz que se ha ido apagando ya no cuenta', () => {
    expect(countLamps(lamps(0, 1e-7))).toBe(0);
    expect(countLamps([new THREE.PointLight(0x000000, 50)])).toBe(0);
  });

  it('el sombreador corta el repaso ahí, y solo donde existe ese dato', () => {
    const chunk = THREE.ShaderChunk.lights_fragment_begin;
    expect(chunk).toMatch(/#ifdef USE_FOG\s+if \( i >= uLitLamps \) break;\s+#endif/);
    expect(THREE.ShaderChunk.fog_pars_fragment).toContain('uniform int uLitLamps;');
    // Antes de copiar la luz entera se pregunta si llega.
    expect(chunk.indexOf('pointLights[ i ].distance')).toBeLessThan(chunk.indexOf('pointLight = pointLights[ i ];'));
  });
});
