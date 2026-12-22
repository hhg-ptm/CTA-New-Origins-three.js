import type { BoneName } from './gait';

/** Postura o gesto que se superpone a estar de pie o andar. */
export type Gesture =
  | 'pockets' | 'behind' | 'straps' | 'cane' | 'scratch' | 'watch' | 'knock' | 'photo'
  | 'read' | 'drink' | 'sweep' | 'stretch' | 'lean'
  | 'phone' | 'call' | 'film' | 'sit' | 'talk' | 'listen' | 'cower' | 'handsup' | 'point' | 'guard' | 'fist' | 'wave' | 'kneel' | 'hips';

export interface GesturePose {
  bones: Partial<Record<BoneName, readonly [number, number, number]>>;
  /** Cuánto baja la cadera en posturas que doblan las piernas. */
  drop: number;
}

const LEGS = (hip: number, knee: number, foot: number, open = 0): GesturePose['bones'] => ({
  LegLeft: [hip, 0, -open], LegRight: [hip, 0, open], KneeLeft: [knee, 0, 0], KneeRight: [knee, 0, 0], FootLeft: [foot, 0, 0], FootRight: [foot, 0, 0],
});

/**
 * Ángulos del gesto en el instante `t`. En brazos y piernas, positivo es
 * hacia delante, y el giro en Y lleva el antebrazo derecho hacia dentro si es
 * negativo (el izquierdo, positivo); en tronco y cabeza, negativo inclina hacia delante.
 * `strike` va de 0 a 1 durante un puñetazo.
 */
export function gesturePose(name: Gesture, t: number, strike = 0): GesturePose {
  const slow = Math.sin(t * 1.3);
  switch (name) {
    case 'phone':
      return {
        drop: 0,
        bones: { ArmRight: [0.62, 0, 0.34], ElbowRight: [1.5 + 0.03 * Math.sin(t * 7), 0, 0], HeadPivot: [-0.42, 0.05 * slow, 0] },
      };
    // Maneras de llevar los brazos: valen también andando.
    case 'pockets':
      return { drop: 0, bones: { ArmLeft: [-0.54, 0.67, 0.43], ArmRight: [-0.54, -0.67, -0.43], ElbowLeft: [1.02, 0, 0], ElbowRight: [1.02, 0, 0] } };
    case 'behind':
      return { drop: 0, bones: { ArmLeft: [-1.51, 1.16, 1.13], ArmRight: [-1.51, -1.16, -1.13], ElbowLeft: [1.2, 0, 0], ElbowRight: [1.2, 0, 0] } };
    case 'straps':
      return { drop: 0, bones: { ArmLeft: [-0.33, 0.44, 0.38], ArmRight: [-0.33, -0.44, -0.38], ElbowLeft: [2.24, 0, 0], ElbowRight: [2.24, 0, 0] } };
    case 'cane':
      return { drop: 0, bones: { ArmRight: [-0.15 + 0.12 * Math.sin(t * 4), -0.33, -0.26], ElbowRight: [0.85, 0, 0] } };
    case 'scratch':
      return { drop: 0, bones: { ArmRight: [1.9, -0.18, -0.62], ElbowRight: [1.72 + 0.07 * Math.sin(t * 15), 0, 0], HeadPivot: [-0.1, 0.05 * slow, -0.12] } };
    case 'watch':
      return { drop: 0, bones: { ArmLeft: [0.18, 0.8, 0.33], ElbowLeft: [1.59, 0, 0], HeadPivot: [-0.42, 0.12, 0] } };
    case 'knock': {
      // Tres golpes y espera.
      const beat = t % 2.4 < 0.9 ? Math.abs(Math.sin(t * 11)) : 0;
      return { drop: 0, bones: { ArmRight: [0.61 + 0.1 * beat, -0.03, 0.05], ElbowRight: [1.6 - 0.28 * beat, 0, 0], HeadPivot: [0.05, 0.1 * slow, 0] } };
    }
    case 'photo':
      return { drop: 0, bones: { ArmLeft: [1.2, 0.16, -0.02], ArmRight: [1.2, -0.16, 0.02], ElbowLeft: [1.71, 0, 0], ElbowRight: [1.71, 0, 0], TorsoPivot: [0.06 * slow, 0, 0] } };
    case 'call':
      return {
        drop: 0,
        bones: { ArmRight: [1.28, 0.02, -0.12], ElbowRight: [2.3, 0, 0], HeadPivot: [-0.06, 0.12 * slow, 0.1], ArmLeft: [0.25 + 0.1 * slow, 0, -0.12], ElbowLeft: [0.7 + 0.25 * Math.sin(t * 2.6), 0, 0] },
      };
    case 'film':
      return {
        drop: 0,
        bones: { ArmRight: [1.2 + 0.02 * slow, -0.3, 0.05], ElbowRight: [0.95, 0, 0], ArmLeft: [1.12 + 0.02 * slow, 0.42, -0.05], ElbowLeft: [1.0, 0, 0], HeadPivot: [0.02, 0, 0] },
      };
    case 'sit':
      return {
        drop: 0.35,
        bones: {
          ...LEGS(1.5, -1.42, -0.08, 0.07), TorsoPivot: [0.05 + 0.015 * slow, 0, 0],
          // Las manos, sobre los muslos.
          ArmLeft: [0.09, 0.48, 0.05], ArmRight: [0.09, -0.48, -0.05], ElbowLeft: [1.06, 0, 0], ElbowRight: [1.06, 0, 0],
        },
      };
    case 'lean':
      // La espalda en la pared y un pie apoyado en ella.
      return {
        drop: 0.03,
        bones: {
          LegLeft: [0.2, 0, -0.03], KneeLeft: [-0.04, 0, 0], FootLeft: [-0.14, 0, 0], LegRight: [0.66, 0, 0.03], KneeRight: [-1.5, 0, 0], FootRight: [0.35, 0, 0],
          TorsoPivot: [0.09, 0, 0], HeadPivot: [-0.06, 0.1 * slow, 0],
        },
      };
    case 'read':
      return {
        drop: 0,
        bones: {
          ArmLeft: [0.37, 0.29, 0.03], ArmRight: [0.37 + 0.02 * slow, -0.29, -0.03], ElbowLeft: [1.28, 0, 0], ElbowRight: [1.28, 0, 0],
          HeadPivot: [-0.32, 0.14 * Math.sin(t * 0.8), 0],
        },
      };
    case 'drink': {
      // Un sorbo de vez en cuando.
      const sip = Math.min(1, Math.max(0, Math.sin(t * 0.9) * 4 - 2.6));
      const mix = (a: number, b: number): number => a + (b - a) * sip;
      return {
        drop: 0,
        bones: { ArmRight: [mix(0.32, 0.96), -0.35, mix(0, 0.37)], ElbowRight: [mix(1.35, 2.14), 0, 0], HeadPivot: [0.14 * sip, 0.06 * slow, 0] },
      };
    }
    case 'sweep': {
      const swing = Math.sin(t * 2.6);
      return {
        drop: 0.02,
        bones: {
          TorsoPivot: [-0.16, 0.34 * swing, 0], HeadPivot: [-0.3, -0.2 * swing, 0],
          ArmRight: [0.52, -0.77, -0.07], ElbowRight: [1.5, 0, 0], ArmLeft: [0.49, 0.2, -0.34], ElbowLeft: [0.3, 0, 0],
        },
      };
    }
    case 'stretch':
      return {
        drop: 0,
        bones: {
          ArmLeft: [2.21, -1.24, -0.66], ArmRight: [2.21, 1.24, 0.66], ElbowLeft: [0.46, 0, 0], ElbowRight: [0.46, 0, 0], TorsoPivot: [0.04, 0, 0.26 * Math.sin(t * 1.1)],
        },
      };
    case 'talk': {
      const a = Math.sin(t * 3.1);
      const b = Math.sin(t * 2.3 + 1.2);
      return {
        drop: 0,
        bones: {
          ArmRight: [0.4 + 0.24 * a, 0, -0.06 + 0.12 * b], ElbowRight: [1.25 + 0.4 * b, 0, 0], ArmLeft: [0.22 + 0.16 * b, 0, 0.04], ElbowLeft: [0.95 + 0.3 * a, 0, 0],
          HeadPivot: [0.05 * a, 0.08 * b, 0.03 * a], TorsoPivot: [-0.03, 0.06 * b, 0],
        },
      };
    }
    case 'listen':
      return {
        drop: 0,
        bones: {
          // Brazos cruzados; asiente de vez en cuando.
          ArmLeft: [0.68, 1.2, 0.1], ArmRight: [0.56, -1.2, -0.1], ElbowLeft: [1.6, 0, 0], ElbowRight: [1.6, 0, 0],
          HeadPivot: [-0.07 * Math.max(0, Math.sin(t * 5)) * (Math.sin(t * 0.7) > 0.2 ? 1 : 0), 0.06 * slow, 0.04],
        },
      };
    case 'hips':
      return { drop: 0, bones: { ArmLeft: [-0.95, 0.58, 1], ArmRight: [-0.95, -0.58, -1], ElbowLeft: [1.68, 0, 0], ElbowRight: [1.68, 0, 0], HeadPivot: [0.04, 0.15 * slow, 0] } };
    case 'cower': {
      const shake = 0.025 * Math.sin(t * 23);
      return {
        drop: 0.42,
        bones: {
          ...LEGS(1.62, -2.25, 0.63, 0.12), TorsoPivot: [-0.62 + shake, 0, 0], HeadPivot: [-0.45, shake, 0],
          ArmLeft: [2.3, 0, -0.25], ArmRight: [2.3, 0, 0.25], ElbowLeft: [2.05 + shake, 0, 0], ElbowRight: [2.05 - shake, 0, 0],
        },
      };
    }
    case 'kneel':
      return {
        drop: 0.4,
        bones: {
          LegLeft: [1.5, 0, 0], KneeLeft: [-1.95, 0, 0], FootLeft: [0.45, 0, 0], LegRight: [0.72, 0, 0], KneeRight: [-2.05, 0, 0], FootRight: [0.2, 0, 0],
          TorsoPivot: [-0.42, 0.05 * slow, 0], HeadPivot: [-0.2, 0, 0], ArmLeft: [0.95, 0, 0], ArmRight: [0.85 + 0.08 * slow, 0, 0.1], ElbowLeft: [0.5, 0, 0], ElbowRight: [0.6, 0, 0],
        },
      };
    case 'handsup': {
      const shake = 0.03 * Math.sin(t * 17);
      return { drop: 0, bones: { ArmLeft: [2.45 + shake, 0, 0.4], ArmRight: [2.45 - shake, 0, -0.4], ElbowLeft: [0.7, 0, 0], ElbowRight: [0.7, 0, 0], TorsoPivot: [0.06, 0, 0] } };
    }
    case 'point':
      return { drop: 0, bones: { ArmRight: [1.45 + 0.05 * Math.sin(t * 8), 0, 0.05], ElbowRight: [0.08, 0, 0], TorsoPivot: [-0.05, 0.18, 0] } };
    case 'fist':
      return { drop: 0, bones: { ArmRight: [1.75 + 0.18 * Math.sin(t * 13), 0, -0.12], ElbowRight: [1.25, 0, 0], TorsoPivot: [-0.1, 0.1, 0] } };
    case 'wave':
      return { drop: 0, bones: { ArmRight: [1.95, 0, -0.35 + 0.2 * Math.sin(t * 9)], ElbowRight: [1.0, 0, 0] } };
    case 'guard': {
      const jab = Math.sin(Math.min(1, strike) * Math.PI);
      return {
        drop: 0.03,
        bones: {
          ArmLeft: [0.85, 0, -0.2], ElbowLeft: [2.0, 0, 0], ArmRight: [0.75 + 0.85 * jab, 0, 0.2], ElbowRight: [2.05 - 1.95 * jab, 0, 0],
          TorsoPivot: [-0.14, -0.15 + 0.55 * jab, 0], HeadPivot: [-0.05, 0.1 - 0.4 * jab, 0],
          LegLeft: [0.26, 0, 0], KneeLeft: [-0.3, 0, 0], LegRight: [-0.12, 0, 0], KneeRight: [-0.28, 0, 0], FootRight: [0.4, 0, 0],
        },
      };
    }
  }
}

/** Gestos que necesitan las piernas: no se pueden hacer andando. */
export const STILL_GESTURES: ReadonlySet<Gesture> = new Set(['sit', 'lean', 'sweep', 'stretch', 'read', 'cower', 'kneel', 'guard']);
