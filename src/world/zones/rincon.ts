import type { Reply, Stage, Talk } from '../../game/corners';

/** Lo que comparten todos los rincones: rumbo, despedidas y preguntas. */
export const FACING = 0.8;
export const bye = (text: string) => (): string => text;
export const no = (say = 'Otro día.', answer = 'Pues con Dios.'): Reply => ({ say, then: bye(answer) });
export const any = <T>(c: Stage, list: readonly T[]): T => list[Math.floor(c.rnd() * list.length)]!;
/** Una respuesta buena y dos malas, barajadas. */
export const quiz = (c: Stage, text: string, good: string, bad: readonly string[], right: (c: Stage) => Talk | string, wrong: (c: Stage) => Talk | string): Talk => {
  const replies: Reply[] = [{ say: good, then: right }, ...bad.map((say) => ({ say, then: wrong }))];
  return { text, replies: replies.map((r) => ({ r, k: c.rnd() })).sort((a, b) => a.k - b.k).map(({ r }) => r) };
};
