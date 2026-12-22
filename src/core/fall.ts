import type { BoneName } from './gait';

export interface FallPose {
  bones: Partial<Record<BoneName, readonly [number, number, number]>>;
  /** Inclinación del cuerpo entero: + cae de frente, − de espaldas. */
  lean: number;
  /** Altura de la raíz respecto al suelo. */
  y: number;
}

/**
 * Desplome: ceden las rodillas y el cuerpo cae. `t` va de 0 (de pie) a 1 (en el
 * suelo); recorrida al revés sirve para levantarse. `back` es 1 si cae de
 * frente y −1 de espaldas; `side`, hacia dónde se tuerce.
 */
export function fallPose(t: number, back: number, side: number): FallPose {
  const drop = t * t;
  const buckle = Math.sin(Math.min(1, t * 1.15) * Math.PI);
  const bones: FallPose['bones'] = {
    TorsoPivot: [-0.25 * buckle * back, side * 0.35 * drop, 0.1 * side * drop],
    HeadPivot: [0.35 * buckle, -side * 0.6 * drop, 0],
    Hips: [0, 0, 0],
  };
  for (const [name, s] of [['Left', 1], ['Right', -1]] as const) {
    const bent = name === 'Left' ? 0.55 : 0.2;
    bones[`Leg${name}`] = [0.5 * buckle + bent * 0.5 * drop, 0, s * 0.16 * drop];
    bones[`Knee${name}`] = [-0.9 * buckle - bent * drop, 0, 0];
    bones[`Foot${name}`] = [-0.5 * drop, 0, 0];
    bones[`Arm${name}`] = [0.6 * buckle - (back > 0 ? 0.1 : -0.3) * drop, 0, s * -(0.35 + bent) * drop];
    bones[`Elbow${name}`] = [0.7 * buckle + bent * 0.8 * drop, 0, 0];
  }
  return { bones, lean: drop * 1.5 * back, y: 0.11 * drop - 0.12 * buckle * (1 - drop) };
}
