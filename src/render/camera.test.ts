import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CAMERA } from '../config';
import { IsoCamera } from './camera';

describe('IsoCamera', () => {
  it('«arriba» y «derecha» del teclado coinciden con la pantalla en cualquier giro', () => {
    const iso = new IsoCamera();
    iso.resize(1920, 1080);
    iso.snapTo(new THREE.Vector3());
    for (let yaw = 0; yaw < 360; yaw += 30) {
      iso.look(yaw, 42, 30);
      const up = iso.basis.forward.clone().project(iso.camera);
      const right = iso.basis.right.clone().project(iso.camera);
      expect(up.y).toBeGreaterThan(0.01);
      expect(Math.abs(up.x)).toBeLessThan(1e-6);
      expect(right.x).toBeGreaterThan(0.01);
    }
  });

  it('gira y hace zoom de forma suave y con límites', () => {
    const iso = new IsoCamera();
    const at = new THREE.Vector3();
    const start = iso.yaw;
    iso.rotateBy(200, 5000);
    iso.zoomBy(1e5);
    iso.follow(at, 1 / 60);
    expect(iso.yaw - start).toBeGreaterThan(0);
    expect(iso.yaw - start).toBeLessThan(0.5);
    for (let i = 0; i < 200; i += 1) iso.follow(at, 1 / 60);
    expect(iso.yaw - start).toBeCloseTo(1.2, 3);
    expect(iso.pitch).toBeCloseTo(THREE.MathUtils.degToRad(CAMERA.elevationMax), 3);
    expect(iso.distance).toBeCloseTo(CAMERA.distanceMax, 2);
  });
});
