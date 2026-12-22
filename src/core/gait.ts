/** Marcha sin patinaje, compartida por el jugador y los NPCs. */
export const LEG_M = 0.75;

/** Distancia que avanza cada paso (media fase) con una apertura `amp`. */
export const stepLength = (amp: number): number => 2 * LEG_M * Math.sin(amp);

/**
 * Pose de una pierna. `phase` es la del lado izquierdo; el derecho usa `phase + π`.
 * Ángulo positivo = pie adelante. El pie apoyado retrocede a velocidad constante,
 * igual que el suelo, y solo dobla la rodilla la pierna que avanza.
 */
export function legPose(phase: number, amp: number): { hip: number; knee: number; foot: number; drop: number } {
  const triangle = (2 / Math.PI) * Math.asin(Math.sin(phase));
  const hip = Math.asin(Math.sin(amp) * triangle);
  const knee = -Math.max(0, Math.cos(phase)) * amp * 1.6;
  // `foot` mantiene la suela plana; `drop` baja la cadera para que el pie apoyado toque el suelo.
  return { hip, knee, foot: -(hip + knee), drop: LEG_M * (1 - Math.cos(hip)) };
}

/** Zancada de carrera: incluye el tramo en el aire, por eso es mucho más larga. */
export const RUN_STEP = 1.45;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export const gaitStep = (walkAmp: number, run: number): number => mix(stepLength(walkAmp), RUN_STEP, run);

/** Acerca `value` a `target` de forma suave e independiente de los FPS. */
export const approach = (value: number, target: number, rate: number, dt: number): number =>
  value + (target - value) * (1 - Math.exp(-rate * dt));

/** Carrera: cadera más abierta, talón que se recoge atrás y rebote en el aire. */
function runPose(phase: number): ReturnType<typeof legPose> {
  const hip = 0.12 + 0.75 * Math.sin(phase);
  const knee = -(0.3 + 1.6 * Math.max(0, Math.cos(phase - 0.35)));
  // `drop` negativo eleva el cuerpo: máximo con las piernas abiertas.
  return { hip, knee, foot: -(hip + knee) * 0.35, drop: 0.07 - 0.12 * Math.abs(Math.sin(phase)) };
}

/** Mezcla marcha y carrera (`run` 0..1); `move` 0..1 la funde con estar quieto. */
export function gaitPose(phase: number, walkAmp: number, run: number, move: number): ReturnType<typeof legPose> {
  const walk = legPose(phase, walkAmp);
  const fast = runPose(phase);
  return {
    hip: mix(walk.hip, fast.hip, run) * move,
    knee: mix(walk.knee, fast.knee, run) * move,
    foot: mix(walk.foot, fast.foot, run) * move,
    drop: mix(walk.drop, fast.drop, run) * move,
  };
}
