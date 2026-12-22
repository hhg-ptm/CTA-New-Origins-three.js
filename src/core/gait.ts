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
