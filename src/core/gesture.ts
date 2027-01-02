import type { BoneName } from './gait';

/** Postura o gesto que se superpone a estar de pie o andar. */
export type Gesture =
  | 'sign' | 'banner' | 'megaphone' | 'camera' | 'mic' | 'dance' | 'groove' | 'jump' | 'drum' | 'haul' | 'statue' | 'stall' | 'flourish'
  | 'pockets' | 'behind' | 'straps' | 'cane' | 'scratch' | 'watch' | 'knock' | 'photo'
  | 'clap' | 'guitar' | 'sway' | 'tile' | 'throw' | 'kick' | 'reach' | 'pick' | 'twist' | 'squat' | 'wipe' | 'mourn' | 'till' | 'snatch' | 'umbrella' | 'brolly'
  | 'tipsy' | 'pry' | 'read' | 'drink' | 'sweep' | 'stretch' | 'lean'
  | 'give' | 'comb' | 'yawn' | 'neck' | 'chin' | 'cuff' | 'tug' | 'push'
  | 'phone' | 'call' | 'film' | 'sit' | 'talk' | 'listen' | 'cower' | 'handsup' | 'point' | 'guard' | 'fist' | 'wave' | 'kneel' | 'pump' | 'hips' | 'huddle' | 'hug';

/** De la cara del muro al eje del cuerpo de quien se apoya en él. */
export const LEAN_M = 0.2;

export interface GesturePose {
  bones: Partial<Record<BoneName, readonly [number, number, number]>>;
  /** Cuánto baja la cadera en posturas que doblan las piernas. */
  drop: number;
}

/** Recorre una lista de posturas del brazo; `u` va de 0 a 1. */
function along(steps: readonly (readonly [number, number, number, number])[], u: number): [number, number, number, number] {
  const at = Math.min(0.9999, Math.max(0, u)) * (steps.length - 1);
  const i = Math.floor(at);
  const k = at - i;
  const f = k * k * (3 - 2 * k);
  const [a, b] = [steps[i]!, steps[i + 1]!];
  return [0, 1, 2, 3].map((n) => a[n]! + (b[n]! - a[n]!) * f) as [number, number, number, number];
}
/** De 0 a 1 y vuelta, con parada en los extremos. */
const dwell = (x: number, hold = 1.8): number => 0.5 + 0.5 * Math.min(1, Math.max(-1, Math.sin(x) * hold));

const LEGS = (hip: number, knee: number, foot: number, open = 0): GesturePose['bones'] => ({
  LegLeft: [hip, 0, -open], LegRight: [hip, 0, open], KneeLeft: [knee, 0, 0], KneeRight: [knee, 0, 0], FootLeft: [foot, 0, 0], FootRight: [foot, 0, 0],
});

/**
 * Ángulos del gesto en el instante `t`. En brazos y piernas, positivo es
 * hacia delante, y el giro en Y lleva el antebrazo derecho hacia dentro si es
 * negativo (el izquierdo, positivo); en tronco y cabeza, negativo inclina hacia delante.
 * `strike` va de 0 a 1 durante un puñetazo; los gestos más largos siguen contando.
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
    case 'sign': {
      // Las dos manos en el palo, que sube y baja con el paso.
      const lift = 0.05 * Math.sin(t * 3.1);
      return { drop: 0, bones: { ArmRight: [0.38 + lift * 0.4, -0.71, -0.05], ElbowRight: [1.42, 0, 0], ArmLeft: [0.1 + lift * 0.4, 0.11, -0.49], ElbowLeft: [0.82, 0, 0], HeadPivot: [0.05, 0.1 * slow, 0] } };
    }
    case 'banner':
      return { drop: 0, bones: { ArmLeft: [0.5, 0, 0.12], ArmRight: [0.5, 0, -0.12], ElbowLeft: [1.5, 0, 0], ElbowRight: [1.5, 0, 0], HeadPivot: [0.04, 0.08 * slow, 0] } };
    case 'megaphone':
      return { drop: 0, bones: { ArmRight: [0.93 + 0.01 * slow, -0.2, 0.08], ElbowRight: [2.07, 0, 0], ArmLeft: [0.5 + 0.3 * Math.sin(t * 5), 0, -0.2], ElbowLeft: [1.1, 0, 0], HeadPivot: [0.06, 0, 0] } };
    case 'camera':
      return { drop: 0, bones: { ArmRight: [0.71, 0.24, 0.05], ElbowRight: [2.35, 0, 0], ArmLeft: [1.57, 0.08, -0.56], ElbowLeft: [1.05, 0, 0], HeadPivot: [0, -0.06, -0.06], TorsoPivot: [0, 0.03 * slow, 0] } };
    case 'mic':
      return { drop: 0, bones: { ArmRight: [0.82 + 0.03 * slow, -0.2, 0], ElbowRight: [1.72, 0, 0], ArmLeft: [0.2, 0, 0.02], ElbowLeft: [0.9 + 0.2 * Math.sin(t * 2.7), 0, 0] } };
    case 'haul':
      // Saco al hombro, sujeto con una mano; la otra, a la cadera.
      return { drop: 0, bones: { ArmRight: [0.49, 0.56, -0.56], ElbowRight: [2.16, 0, 0], ArmLeft: [-0.5, 0.35, 0.55], ElbowLeft: [1.35, 0, 0], TorsoPivot: [-0.12, 0, 0.05], HeadPivot: [0.08, 0, 0.16] } };
    case 'dance': {
      // Al compás: caderas, hombros y brazos en alto por turnos.
      const w = Math.sin(t * 6.2);
      const up = 0.5 + 0.5 * Math.sin(t * 1.55);
      return {
        drop: 0.035 * Math.abs(w),
        bones: {
          TorsoPivot: [0.03, 0.2 * w, 0.09 * w], HeadPivot: [0.08 * Math.abs(w), -0.1 * w, -0.08 * w], ArmLeft: [0.7 + 1.5 * up, 0.1, -0.25 - 0.1 * w], ArmRight: [0.7 + 1.5 * (1 - up), -0.1, 0.25 - 0.1 * w],
          ElbowLeft: [1.35 + 0.25 * w, 0, 0], ElbowRight: [1.35 - 0.25 * w, 0, 0], LegLeft: [0.14 * Math.max(0, w), 0, 0.04], KneeLeft: [-0.4 * Math.max(0, w), 0, 0], LegRight: [0.14 * Math.max(0, -w), 0, -0.04], KneeRight: [-0.4 * Math.max(0, -w), 0, 0],
        },
      };
    }
    case 'groove': {
      // Paso a un lado y a otro, con los codos doblados y la cabeza al compás.
      const w = Math.sin(t * 5.4);
      const nod = Math.abs(Math.sin(t * 5.4));
      return {
        drop: 0.03 + 0.03 * nod,
        bones: {
          TorsoPivot: [-0.05 * nod, 0.28 * w, -0.07 * w], HeadPivot: [-0.16 * nod, -0.16 * w, 0.05 * w], ArmLeft: [0.35 + 0.4 * w, 0, -0.22], ArmRight: [0.35 - 0.4 * w, 0, 0.22],
          ElbowLeft: [1.55 + 0.2 * w, 0.25, 0], ElbowRight: [1.55 - 0.2 * w, -0.25, 0], LegLeft: [0.12 + 0.1 * Math.max(0, w), 0, -0.1 - 0.05 * w], LegRight: [0.12 + 0.1 * Math.max(0, -w), 0, 0.1 - 0.05 * w],
          KneeLeft: [-0.24 - 0.25 * Math.max(0, w), 0, 0], KneeRight: [-0.24 - 0.25 * Math.max(0, -w), 0, 0], FootLeft: [0.12, 0, 0], FootRight: [0.12, 0, 0],
        },
      };
    }
    case 'jump': {
      // Un brazo arriba y botando: dobla las rodillas y se estira sin despegar los pies.
      const bend = 0.5 + 0.5 * Math.cos(t * 12.4);
      const w = Math.sin(t * 6.2);
      return {
        drop: 0.075 * bend,
        bones: {
          TorsoPivot: [-0.05 * bend, 0.1 * w, 0.03 * w], HeadPivot: [0.14 - 0.12 * bend, 0, -0.04 * w], ArmRight: [2.72 - 0.22 * bend, -0.05, 0.12], ElbowRight: [0.35 + 0.35 * bend, 0, 0], ArmLeft: [0.5 + 0.12 * w, 0, -0.2], ElbowLeft: [1.6 - 0.2 * bend, 0.2, 0],
          ...LEGS(0.12 + 0.36 * bend, -0.24 - 0.72 * bend, 0.12 + 0.36 * bend, 0.06),
        },
      };
    }
    case 'flourish': {
      // Baile flamenco: brazos arriba que giran, espalda recta y un taconeo.
      const w = Math.sin(t * 2.2);
      const tap = Math.max(0, Math.sin(t * 13)) * (Math.sin(t * 1.1) > 0 ? 1 : 0);
      return {
        drop: 0.015 * tap,
        bones: {
          TorsoPivot: [0.1, 0.35 * w, 0.06 * w], HeadPivot: [0.04, -0.4 * w, 0.05], ArmLeft: [2.35 + 0.25 * w, 0.2, 0.15], ArmRight: [1.7 - 0.45 * w, -0.35, -0.2], ElbowLeft: [0.95, 0, 0], ElbowRight: [1.05 + 0.3 * w, 0, 0],
          LegRight: [0.3 * tap, 0, 0], KneeRight: [-0.55 * tap, 0, 0], FootRight: [0.2 * tap, 0, 0],
        },
      };
    }
    case 'drum': {
      // Sentado sobre el cajón, las manos golpean por turnos entre las rodillas.
      const l = Math.max(0, Math.sin(t * 9));
      const right = Math.max(0, Math.sin(t * 9 + 2.4));
      return { drop: 0, bones: { ArmLeft: [0.34 + 0.12 * l, 0.42, 0], ArmRight: [0.34 + 0.12 * right, -0.42, 0], ElbowLeft: [0.55 + 0.35 * l, 0, 0], ElbowRight: [0.55 + 0.35 * right, 0, 0], TorsoPivot: [-0.24, 0.04 * slow, 0], HeadPivot: [0.1 + 0.05 * Math.sin(t * 4.5), 0.1 * slow, 0] } };
    }
    case 'statue':
      return { drop: 0, bones: { ArmRight: [1.5, -0.35, 0], ElbowRight: [0.9, 0, 0], ArmLeft: [-0.95, 0.58, 1], ElbowLeft: [1.68, 0, 0], HeadPivot: [0.06, 0.25, 0], TorsoPivot: [0.03, 0.1, 0] } };
    case 'stall': {
      // Enseña género del puesto con la palma hacia arriba.
      const u = 0.5 + 0.5 * Math.sin(t * 1.7);
      return { drop: 0, bones: { ArmRight: [0.75 + 0.3 * u, 0, -0.1 - 0.3 * u], ElbowRight: [0.7, 0, 0], ArmLeft: [0.5, 0.2, 0], ElbowLeft: [1.1, 0, 0], TorsoPivot: [-0.08, 0.14 - 0.28 * u, 0], HeadPivot: [0.04, 0.1 * slow, 0] } };
    }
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
        bones: { ArmRight: [1.2 + 0.02 * slow, -0.3, 0.05], ElbowRight: [0.95, 0, 0], ArmLeft: [1.16 + 0.02 * slow, -0.1, -0.45], ElbowLeft: [0.73, 0, 0], HeadPivot: [0.02, 0, 0] },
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
      // La espalda en la pared, a `LEAN_M`, y la suela de un pie de plano en el zócalo.
      return {
        drop: 0.03,
        bones: {
          LegLeft: [0.24, 0, -0.03], KneeLeft: [-0.06, 0, 0], FootLeft: [-0.18, 0, 0], LegRight: [0.89, 0, 0.03], KneeRight: [-1.92, 0, 0], FootRight: [-0.49, 0, 0],
          TorsoPivot: [0.13, 0, 0], HeadPivot: [-0.15, 0.1 * slow, 0],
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
          ArmRight: [0.12, -1.04, -0.49], ElbowRight: [1.65, 0, 0], ArmLeft: [0.5, 0.12, -0.38], ElbowLeft: [0.15, 0, 0],
        },
      };
    }
    case 'stretch': {
      // Manos juntas delante, arriba del todo con la espalda arqueada, y a un lado y a otro.
      const up = dwell(t * 1.15 + 0.6, 2.4);
      const side = 0.2 * Math.sin(t * 0.9) * up;
      const [x, y, z, elbow] = along([[1.5, -0.72, 0.1, 0.72], [2.2, -0.78, -0.1, 0.62], [2.91, -0.74, -0.24, 0.14]], up);
      return {
        drop: -0.012 * up,
        bones: {
          ArmLeft: [x, -y, -z], ArmRight: [x, y, z], ElbowLeft: [elbow, 0, 0], ElbowRight: [elbow, 0, 0],
          TorsoPivot: [-0.06 + 0.17 * up, 0, side], HeadPivot: [-0.08 + 0.26 * up, 0, side * 0.5], FootLeft: [-0.05 * up, 0, 0], FootRight: [-0.05 * up, 0, 0],
        },
      };
    }
    case 'comb': {
      // Pasa los dedos de la frente a la nuca y vuelve por el aire.
      const c = (t * 0.62) % 1;
      const back = c > 0.62;
      const u = back ? 1 - (c - 0.62) / 0.38 : c / 0.62;
      const [x, y, z, elbow] = along([[1.93, -0.56, -0.65, 1.31], [2.25, -0.63, -0.8, 1.06], [2.39, -0.49, -0.93, 1.44]], u);
      const air = back ? Math.sin(((c - 0.62) / 0.38) * Math.PI) : 0;
      return { drop: 0, bones: { ArmRight: [x, y, z - 0.12 * air], ElbowRight: [elbow - 0.32 * air, 0, 0], HeadPivot: [-0.12 + 0.16 * u, -0.05, -0.07], TorsoPivot: [0.02, 0, -0.03] } };
    }
    case 'yawn': {
      // El puño delante de la boca, la cabeza atrás y el pecho que se llena.
      const u = dwell(t * 1.2 + 0.4, 2);
      return { drop: 0, bones: { ArmRight: [1.2 + 0.15 * u, -0.4, 0.12], ElbowRight: [1.93, 0, 0], ArmLeft: [-0.12 * u, 0, -0.16 * u], ElbowLeft: [0.3 + 0.2 * u, 0, 0], HeadPivot: [0.2 * u, 0, 0.05], TorsoPivot: [0.08 * u, 0, 0] } };
    }
    case 'neck': {
      // Se frota la nuca y gira el cuello, agarrotado.
      const rub = 0.5 + 0.5 * Math.sin(t * 5.2);
      const [x, y, z, elbow] = along([[2.31, -0.34, -0.82, 2.17], [2.2, -0.15, -0.88, 2.39]], rub);
      return { drop: 0, bones: { ArmRight: [x, y, z], ElbowRight: [elbow, 0, 0], HeadPivot: [-0.16 + 0.07 * Math.cos(t * 1.4), 0.16 * Math.sin(t * 1.4), 0.12 * Math.sin(t * 1.4 + 0.8)], TorsoPivot: [-0.02, 0, 0] } };
    }
    case 'chin':
      // Mano en la barbilla y el otro brazo de apoyo: pensando.
      return { drop: 0, bones: { ArmRight: [1.15, -0.46, 0.43], ElbowRight: [2.11 + 0.05 * Math.sin(t * 2.6), 0, 0], ArmLeft: [0.09, 1.14, 0.09], ElbowLeft: [1.67, 0, 0], HeadPivot: [-0.05, 0.1 * slow, 0.06] } };
    case 'cuff': {
      // Se coloca el puño de la otra manga a tironcitos.
      const pull = Math.max(0, Math.sin(t * 4.4));
      return { drop: 0, bones: { ArmLeft: [0.03, 0.78, 0.19], ElbowLeft: [1.54, 0, 0], ArmRight: [0.28, -1.05 + 0.07 * pull, -0.04], ElbowRight: [1.56, 0, 0], HeadPivot: [-0.34, 0.08, 0] } };
    }
    case 'push':
      // Las dos manos en los manillares de la camilla, a la altura de la cintura.
      return { drop: 0, bones: { ArmLeft: [0.52, 0, 0.06], ArmRight: [0.52, 0, -0.06], ElbowLeft: [0.72, 0, 0], ElbowRight: [0.72, 0, 0], TorsoPivot: [-0.13, 0, 0], HeadPivot: [0.08, 0, 0] } };
    case 'tug': {
      // Se estira la ropa hacia abajo con las dos manos.
      const pull = Math.max(0, Math.sin(t * 2.9));
      const [x, y, z, elbow] = along([[-0.57, -0.78, -0.66, 1.53], [-0.44, -0.87, -0.55, 1.24]], pull);
      return { drop: 0, bones: { ArmRight: [x, y, z], ElbowRight: [elbow, 0, 0], ArmLeft: [x, -y, -z], ElbowLeft: [elbow, 0, 0], HeadPivot: [-0.3, 0, 0], TorsoPivot: [-0.03 + 0.04 * pull, 0, 0] } };
    }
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
    case 'huddle': {
      // Sentado y encogido, con los brazos sobre la cabeza.
      const shake = 0.03 * Math.sin(t * 21);
      return {
        drop: 0,
        bones: {
          TorsoPivot: [-0.5 + shake, 0, 0], HeadPivot: [-0.4, shake * 2, 0],
          ArmLeft: [2.3, 0, -0.25], ArmRight: [2.3, 0, 0.25], ElbowLeft: [2.05 + shake, 0, 0], ElbowRight: [2.05 - shake, 0, 0],
        },
      };
    }
    case 'hug':
      return {
        drop: 0,
        bones: {
          TorsoPivot: [-0.1, 0.06 * slow, 0], HeadPivot: [-0.08, 0.3, 0.12],
          ArmLeft: [1.35, 0.1, -0.1], ArmRight: [1.05, -0.1, 0.1], ElbowLeft: [0.75 + 0.06 * slow, 0, 0], ElbowRight: [0.95 - 0.06 * slow, 0, 0],
        },
      };
    case 'kneel':
      return {
        drop: 0.4,
        bones: {
          LegLeft: [1.5, 0, 0], KneeLeft: [-1.95, 0, 0], FootLeft: [0.45, 0, 0], LegRight: [0.72, 0, 0], KneeRight: [-2.05, 0, 0], FootRight: [0.2, 0, 0],
          TorsoPivot: [-0.42, 0.05 * slow, 0], HeadPivot: [-0.2, 0, 0], ArmLeft: [0.95, 0, 0], ArmRight: [0.85 + 0.08 * slow, 0, 0.1], ElbowLeft: [0.5, 0, 0], ElbowRight: [0.6, 0, 0],
        },
      };
    case 'pump': {
      // Masaje cardiaco: brazos rectos y todo el peso encima, a dos golpes por segundo.
      const press = Math.max(0, Math.sin(t * 12)) ** 1.5;
      return {
        drop: 0.42 + 0.02 * press,
        bones: {
          LegLeft: [1.05, 0, 0.1], KneeLeft: [-2.35, 0, 0], FootLeft: [-0.5, 0, 0], LegRight: [1.05, 0, -0.1], KneeRight: [-2.35, 0, 0], FootRight: [-0.5, 0, 0],
          TorsoPivot: [-0.72 - 0.1 * press, 0, 0], HeadPivot: [0.05, 0, 0], ArmLeft: [1.12 - 0.05 * press, 0, 0.3], ArmRight: [1.12 - 0.05 * press, 0, -0.3], ElbowLeft: [0.06, 0, 0], ElbowRight: [0.06, 0, 0],
        },
      };
    }
    case 'handsup': {
      const shake = 0.03 * Math.sin(t * 17);
      return { drop: 0, bones: { ArmLeft: [2.45 + shake, 0, 0.4], ArmRight: [2.45 - shake, 0, -0.4], ElbowLeft: [0.7, 0, 0], ElbowRight: [0.7, 0, 0], TorsoPivot: [0.06, 0, 0] } };
    }
    case 'give':
      // La mano adelante, a la altura del pecho: para dar algo o cogerlo.
      return { drop: 0, bones: { ArmRight: [1.05 + 0.04 * slow, -0.12, 0], ElbowRight: [0.5, 0, 0], ArmLeft: [0.08, 0, 0.05], ElbowLeft: [0.2, 0, 0], TorsoPivot: [-0.07, 0.1, 0], HeadPivot: [-0.12, 0, 0] } };
    case 'point':
      return { drop: 0, bones: { ArmRight: [1.45 + 0.05 * Math.sin(t * 8), 0, 0.05], ElbowRight: [0.08, 0, 0], TorsoPivot: [-0.05, 0.18, 0] } };
    case 'fist':
      return { drop: 0, bones: { ArmRight: [1.75 + 0.18 * Math.sin(t * 13), 0, -0.12], ElbowRight: [1.25, 0, 0], TorsoPivot: [-0.1, 0.1, 0] } };
    case 'wave':
      return { drop: 0, bones: { ArmRight: [1.95, 0, -0.35 + 0.2 * Math.sin(t * 9)], ElbowRight: [1.0, 0, 0] } };
    case 'clap': {
      const c = 0.13 * Math.sin(t * 15);
      return { drop: 0, bones: { ArmLeft: [0.62, 0.42 + c, 0.02], ArmRight: [0.62, -0.42 - c, -0.02], ElbowLeft: [1.42, 0, 0], ElbowRight: [1.42, 0, 0], HeadPivot: [0.03, 0.05 * slow, 0] } };
    }
    case 'guitar': {
      const strum = Math.sin(t * 9.5);
      // Cambia de acorde cada pocos compases.
      const fret = 0.5 + 0.5 * Math.min(1, Math.max(-1, Math.sin(t * 1.2) * 5));
      return {
        drop: 0,
        bones: {
          // Una mano va y viene por el mástil; la otra barre las cuerdas. Van con la guitarra de `props.ts`.
          ArmLeft: [-0.225 + 0.139 * fret, 0.059 - 0.367 * fret, 0.251 - 0.156 * fret], ElbowLeft: [1.7 - 0.1 * fret, 0, 0],
          ArmRight: [-0.109 - 0.065 * strum, -0.978 + 0.071 * strum, -0.61 - 0.08 * strum], ElbowRight: [1.338 + 0.175 * strum, 0, 0],
          HeadPivot: [-0.2 + 0.05 * Math.sin(t * 4.7), 0.22, 0], TorsoPivot: [0.03, 0.05 * Math.sin(t * 2.4), 0.03 * Math.sin(t * 2.4)],
        },
      };
    }
    case 'sway': {
      const w = Math.sin(t * 3.4);
      return { drop: 0, bones: { TorsoPivot: [0, 0.07 * w, 0.05 * w], HeadPivot: [0.04 * Math.sin(t * 6.8), 0, -0.05 * w], ArmLeft: [0.2 + 0.1 * w, 0, -0.08], ArmRight: [0.2 - 0.1 * w, 0, 0.08], ElbowLeft: [0.7, 0, 0], ElbowRight: [0.7, 0, 0] } };
    }
    case 'tile': {
      // Alarga la mano, deja la ficha y la recoge.
      const u = Math.sin(Math.min(1, strike / 3.4) * Math.PI);
      return { drop: 0, bones: { ArmRight: [0.42 + 0.52 * u, -0.3, 0], ElbowRight: [1.28 - 0.62 * u, 0, 0], ArmLeft: [0.42, 0.32, 0], ElbowLeft: [1.3, 0, 0], TorsoPivot: [-0.05 - 0.13 * u, 0, 0], HeadPivot: [-0.26, 0.05 * slow, 0] } };
    }
    case 'throw': {
      // Balanceo atrás y suelta por debajo.
      const u = Math.min(1, strike / 1.7);
      const arm = u < 0.42 ? -0.95 * Math.sin((u / 0.42) * (Math.PI / 2)) : -0.95 + 2.45 * Math.sin(((u - 0.42) / 0.58) * (Math.PI / 2));
      return {
        drop: 0.05,
        bones: {
          ArmRight: [arm, 0, 0.05], ElbowRight: [0.12, 0, 0], ArmLeft: [-0.2, 0, -0.2], ElbowLeft: [0.4, 0, 0], TorsoPivot: [-0.3 + 0.2 * u, 0, 0], HeadPivot: [0.12, 0, 0],
          LegLeft: [0.42, 0, 0], KneeLeft: [-0.6, 0, 0], FootLeft: [0.18, 0, 0], LegRight: [-0.1, 0, 0], KneeRight: [-0.4, 0, 0], FootRight: [0.45, 0, 0],
        },
      };
    }
    case 'kick': {
      const u = Math.min(1, strike);
      const leg = u < 0.4 ? -0.6 * (u / 0.4) : -0.6 + 1.5 * Math.sin(((u - 0.4) / 0.6) * Math.PI * 0.75);
      const on = strike < 1.4 ? 1 : 0;
      return {
        drop: 0.015,
        bones: { LegRight: [leg * on, 0, 0], KneeRight: [-0.7 * Math.max(0, 1 - u * 1.6) * on, 0, 0], ArmLeft: [0.45 * on, 0, -0.35], ArmRight: [-0.3 * on, 0, 0.3], ElbowLeft: [0.4, 0, 0], ElbowRight: [0.4, 0, 0], TorsoPivot: [0.08 * on, -0.12 * on, 0] },
      };
    }
    // Tabla de gimnasia: el reloj es el del grupo.
    case 'reach': {
      const u = 0.5 - 0.5 * Math.cos(t * 2.1);
      return { drop: 0, bones: { ArmLeft: [2.9 * u, 0, 0.12 + 0.2 * u], ArmRight: [2.9 * u, 0, -0.12 - 0.2 * u], ElbowLeft: [0.12, 0, 0], ElbowRight: [0.12, 0, 0], HeadPivot: [0.14 * u, 0, 0], TorsoPivot: [0.05 * u, 0, 0] } };
    }
    case 'pick': {
      // Alarga un brazo a la balda, coge algo y se lo acerca para mirarlo.
      const u = 0.5 - 0.5 * Math.cos(t * 1.3);
      return { drop: 0, bones: { ArmRight: [0.55 + 0.95 * u, 0, -0.05], ElbowRight: [1.35 - 1.2 * u, 0, 0], ArmLeft: [0.1, 0, 0.06], ElbowLeft: [0.25, 0, 0], TorsoPivot: [-0.05 - 0.07 * u, 0.12 * u, 0], HeadPivot: [-0.2 + 0.18 * u, 0.1 * u, 0] } };
    }
    case 'twist': {
      const u = Math.sin(t * 2.1);
      return { drop: 0, bones: { TorsoPivot: [0, 0.62 * u, 0], HeadPivot: [0, 0.2 * u, 0], ArmLeft: [0.1, 0, 1.45], ArmRight: [0.1, 0, -1.45], ElbowLeft: [0.1, 0, 0], ElbowRight: [0.1, 0, 0] } };
    }
    case 'squat': {
      const u = 0.5 - 0.5 * Math.cos(t * 2.1);
      return { drop: 0.24 * u, bones: { ...LEGS(1.0 * u, -1.62 * u, 0.6 * u, 0.12), ArmLeft: [1.45 * u, 0, 0.05], ArmRight: [1.45 * u, 0, -0.05], ElbowLeft: [0.1, 0, 0], ElbowRight: [0.1, 0, 0], TorsoPivot: [-0.3 * u, 0, 0], HeadPivot: [0.2 * u, 0, 0] } };
    }
    case 'wipe':
      return { drop: 0.02, bones: { ArmRight: [0.92 + 0.14 * Math.sin(t * 5), -0.1 + 0.4 * Math.cos(t * 5), 0], ElbowRight: [0.5, 0, 0], ArmLeft: [0.35, 0, -0.1], ElbowLeft: [0.6, 0, 0], TorsoPivot: [-0.3, 0.1 * Math.cos(t * 5), 0], HeadPivot: [-0.12, 0, 0] } };
    case 'mourn':
      return { drop: 0, bones: { ArmLeft: [2.35, 0.35, 0.3], ArmRight: [2.35, -0.35, -0.3], ElbowLeft: [2.1, 0, 0], ElbowRight: [2.1, 0, 0], HeadPivot: [-0.18, 0.12 * Math.sin(t * 2.2), 0], TorsoPivot: [-0.08, 0, 0] } };
    case 'till': {
      // Saca billetes de la caja a dos manos, deprisa.
      const a = Math.sin(t * 8);
      return { drop: 0, bones: { ArmLeft: [0.72 + 0.2 * a, 0.25, 0], ArmRight: [0.72 - 0.2 * a, -0.25, 0], ElbowLeft: [1.0 - 0.25 * a, 0, 0], ElbowRight: [1.0 + 0.25 * a, 0, 0], TorsoPivot: [-0.14, 0, 0], HeadPivot: [-0.2 + 0.25 * Math.max(0, Math.sin(t * 1.7)), 0, 0] } };
    }
    case 'snatch': {
      const u = Math.sin(Math.min(1, strike) * Math.PI);
      return { drop: 0, bones: { ArmRight: [0.4 + 1.1 * u, -0.2, 0], ElbowRight: [0.9 - 0.7 * u, 0, 0], TorsoPivot: [-0.16 * u, 0.3 * u, 0] } };
    }
    case 'tipsy': {
      // Se le va el cuerpo a un lado y los brazos lo compensan tarde.
      const w = Math.sin(t * 1.9);
      const late = Math.sin(t * 1.9 - 0.9);
      return {
        drop: 0.02,
        bones: {
          TorsoPivot: [-0.12 + 0.1 * Math.sin(t * 1.3), 0.12 * late, 0.2 * w], HeadPivot: [-0.18 + 0.08 * late, 0.1 * w, -0.16 * late],
          ArmLeft: [0.25 + 0.2 * late, 0, 0.35 + 0.25 * w], ArmRight: [0.2 - 0.2 * late, 0, -0.35 + 0.25 * w], ElbowLeft: [0.5, 0, 0], ElbowRight: [0.6, 0, 0],
        },
      };
    }
    case 'pry': {
      // Encorvado sobre la cerradura, con las dos manos juntas.
      const jig = Math.sin(t * 14) * (Math.sin(t * 1.7) > -0.3 ? 1 : 0);
      return {
        drop: 0.1,
        bones: {
          ...LEGS(0.5, -0.85, 0.35, 0.06), TorsoPivot: [-0.38, 0.02 * slow, 0], HeadPivot: [-0.12, 0.05 * slow, 0],
          ArmLeft: [0.75, 0.3, 0], ArmRight: [0.75 + 0.04 * jig, -0.3, 0], ElbowLeft: [0.95, 0, 0], ElbowRight: [0.95 - 0.07 * jig, 0, 0],
        },
      };
    }
    case 'umbrella':
      return { drop: 0, bones: { ArmRight: [0.95 + 0.03 * slow, 0, -0.05], ElbowRight: [0.85, 0, 0] } };
    case 'brolly':
      return { drop: 0, bones: { ArmRight: [0.52 + 0.02 * slow, 0, -0.02], ElbowRight: [1.68, 0, 0], HeadPivot: [-0.05, 0, 0] } };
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
export const STILL_GESTURES: ReadonlySet<Gesture> = new Set(['pry', 'throw', 'kick', 'squat', 'twist', 'wipe', 'till', 'guitar', 'dance', 'groove', 'jump', 'flourish', 'drum', 'statue', 'sit', 'lean', 'sweep', 'stretch', 'read', 'cower', 'kneel', 'pump', 'guard']);
