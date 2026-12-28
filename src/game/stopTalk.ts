import { FARE, inService, LAST_BUS, MINUTE_S } from './timetable';

/** Lo que se sabe en una parada de lo que pasa por ella. */
export interface StopNews {
  /** Líneas que paran aquí. */
  lines: readonly string[];
  /** El primero que viene de camino y los segundos que tardará. */
  next: { ref: string; seconds: number } | null;
  /** Lo que le falta al próximo de cada línea, por orden de llegada. */
  coming?: readonly { ref: string; seconds: number }[];
  /** El último que se ha ido, si acaba de hacerlo. */
  gone: string | null;
}

type Rnd = () => number;
const pick = <T>(list: readonly T[], rnd: Rnd): T => list[Math.floor(rnd() * list.length)]!;

const clock = (hour: number): string => (hour === 23 ? 'las once de la noche' : `las ${hour}`);
const LAST = clock(LAST_BUS);

/** Lo que pone el panel de la parada. */
export const minutesTo = (seconds: number): string => (seconds < MINUTE_S * 0.75 ? 'llegando' : `${Math.max(1, Math.round(seconds / MINUTE_S))} min`);

/** Cuánto le falta al próximo, dicho de viva voz. */
export function wait({ next }: StopNews): string {
  if (!next) return 'Ni idea, hace rato que no veo ninguno.';
  if (next.seconds < 9) return `El ${next.ref} ya está aquí.`;
  const minutes = Math.round(next.seconds / MINUTE_S);
  if (minutes <= 1) return `El ${next.ref}, en un minuto.`;
  return minutes <= 3 ? `El ${next.ref}, en un par de minutos.` : `El ${next.ref}, en unos ${minutes < 8 ? 'cinco' : 'diez'} minutos.`;
}

const closed = (hour: number): boolean => !inService(hour);

/** Lo que alguien dice para sí mientras espera. */
export function stopLine(news: StopNews, hour: number, rnd: Rnd): string {
  if (closed(hour)) return pick(['Ya no pasa ninguno: acaban a las once.', 'Se acabaron los buses. Me toca andar.', 'Las once pasadas… A casa a pata.'], rnd);
  const lines = [
    'A ver si no tarda mucho.', 'Siempre viene cuando no lo espero.', 'En coche ya habría llegado.', '¿Llevo suelto? Sí, un euro.', '¿Cuándo pasará el próximo?', 'Seguro que viene lleno.',
    ...(news.gone ? [`Justo he llegado y se me ha ido el ${news.gone}.`, '¡Por un minuto! Lo he perdido.', 'Se me ha escapado en las narices.'] : []),
    ...(news.next && news.next.seconds < 14 ? [`Ahí viene el ${news.next.ref}.`, `Mira, el ${news.next.ref}. Ya era hora.`] : []),
    ...(hour >= 21 ? ['Que a las once dejan de pasar…', 'Como se me escape este, me toca andar.', 'Uno de los últimos, supongo.'] : []),
    ...(hour < 9.5 ? ['Hoy llego tarde, ya verás.', 'Todas las mañanas igual.'] : []),
  ];
  // Lo recién ocurrido se comenta antes que lo de siempre.
  return news.gone && rnd() < 0.5 ? pick(lines.slice(6, 9), rnd) : pick(lines, rnd);
}

/** Conversación entre dos que esperan. */
export function stopTalk(news: StopNews, hour: number, rnd: Rnd): readonly string[] {
  const ref = pick(news.lines, rnd) ?? 'L1';
  if (closed(hour)) return ['¿Queda algún autobús?', `Qué va, hasta ${LAST}.`, '¡Vaya por Dios!', 'Pues a caminar, como yo.'];
  const talks: (readonly string[])[] = [
    ['Perdone, ¿cuándo pasa el próximo?', wait(news), news.next ? 'Ah, pues espero.' : 'Pues sí que estamos bien.', 'Aquí, paciencia.'],
    ['¿Hasta qué hora hay autobuses?', `Hasta ${LAST}.`, hour >= 21 ? 'Uf, entonces voy justo.' : 'Entonces me da tiempo.', 'Después, taxi o andando.'],
    [`¿El ${ref} para aquí?`, 'Sí, lo pone en el poste.', '¿Y es puntual?', 'A ratos. Más bien tirando a no.'],
    ['¿Cuánto cuesta el billete?', FARE === 1 ? 'Un euro.' : `${FARE} euros.`, '¿Se paga al subir?', 'Sí, y mejor con suelto.'],
    ['¿Lleva mucho esperando?', 'Lo que no está escrito.', '¿Y si vamos andando?', 'Quite, quite, que hay cuesta.'],
  ];
  if (news.gone) {
    const missed = [`¿Ha pasado ya el ${news.gone}?`, 'Ahora mismo se ha ido.', '¡Si acabo de llegar!', news.next ? wait(news) : 'Habrá que esperar al siguiente.'] as const;
    if (rnd() < 0.6) return missed;
  }
  return pick(talks, rnd);
}

/** Respuesta a quien pregunta en la parada: primero por el próximo y luego por el último. */
export function stopAnswer(news: StopNews, hour: number, times: number): string {
  if (closed(hour)) return `Ya no pasan. Acaban a ${LAST} y vuelven por la mañana.`;
  return times % 2 === 1 ? wait(news) : hour >= 21 ? `El servicio acaba a ${LAST}. No se despiste.` : `Hay autobuses hasta ${LAST}.`;
}
