import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { KeptShaders } from './keptShaders';

const watched = (key: string, freed: string[], id: string): THREE.Material => {
  const material = new THREE.MeshStandardMaterial();
  material.customProgramCacheKey = () => key;
  material.addEventListener('dispose', () => freed.push(id));
  return material;
};

describe('KeptShaders', () => {
  it('guarda uno de cada clase y libera el anterior', () => {
    const kept = new KeptShaders();
    const freed: string[] = [];
    kept.retire('Head', watched('face', freed, 'a'));
    expect(freed).toEqual([]);
    kept.retire('Head', watched('face', freed, 'b'));
    expect(freed).toEqual(['a']);
    kept.retire('Shirt', watched('cloth:1', freed, 'c'));
    kept.retire('Shirt', watched('cloth:2', freed, 'd'));
    expect(freed).toEqual(['a']);
    expect(kept.size).toBe(3);
  });

  it('suelta lo que recuerda de la figura', () => {
    const material = watched('face', [], 'a');
    material.onBeforeCompile = () => { throw new Error('no debería usarse'); };
    new KeptShaders().retire('Head', material);
    expect(material.onBeforeCompile).toBe(THREE.Material.prototype.onBeforeCompile);
  });
});
