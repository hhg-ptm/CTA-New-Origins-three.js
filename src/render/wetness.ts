import * as THREE from 'three';

/** Agua en la calle, de 0 (seca) a 1 (encharcada), y cuánto llueve ahora; las comparten el suelo, los tejados y lo pintado en la calzada. */
export const wetness = {
  uWet: { value: 0 },
  uRain: { value: 0 },
  uRainClock: { value: 0 },
  /** Lo que reflejan los charcos. */
  uPondSky: { value: new THREE.Color(0, 0, 0) },
};
