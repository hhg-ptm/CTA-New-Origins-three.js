import { GOODS } from '../catalog';
import { clientsMost } from '../clients';
import { SHIFT_S } from '../clock';
import { num, text, type Mission, type Turn } from './types';

const LOAN = 2500;
const OWED = 3250;
const OWED_LESS = 2900;
/** Lo que hay que haber ingresado para que alguien se fíe, y para poder regatear. */
const KNOWN = 300;
const SOLID = 1200;

/** Dinero para abrir el primer local, y hay que devolverlo en mano. */
export const prestamo: Mission = {
  id: 'prestamo', title: 'Dinero para empezar', from: 'Número oculto', special: true, rest: 2,
  pitch: () => 'Sé que buscas local. Tengo dinero parado y no hago preguntas. Hablamos en persona.',
  reward: `${LOAN.toLocaleString('es-ES')} € ahora, a devolver con intereses en seis jornadas`,
  open: ({ businesses, trade }) => businesses.length === 0 && trade.income >= KNOWN,
  begin(f) {
    const [who, place] = [f.person(), f.place()];
    return who === null || place === null ? null : { who, place, owed: OWED, asked: 0 };
  },
  steps: [
    {
      seconds: 600, goal: () => 'Habla con quien presta el dinero',
      scenes: (d, f) => [{
        kind: 'talk', place: text(d, 'place'), who: num(d, 'who'), role: 'Prestamista',
        text: num(d, 'asked') ? `Te dejo ${LOAN} € y me devuelves ${num(d, 'owed')}. No hay más que hablar.` : `Son ${LOAN} € ahora y ${OWED} dentro de seis jornadas. Si no apareces, me cobro yo.`,
        replies: [
          { say: 'Trato hecho.', run: (): Turn => { f.wallet.earn(LOAN); return { go: 'next', say: 'Cuéntalo si quieres. Está todo. Seis jornadas.' }; } },
          {
            say: 'Es mucho. Bájame los intereses.', blocked: num(d, 'asked') > 0,
            run(): Turn {
              d.asked = 1;
              if (f.trade.income < SOLID) return { go: 'stay', say: 'Con lo poco que mueves, no. Lo que he dicho.' };
              d.owed = OWED_LESS;
              return { go: 'stay', say: `He preguntado por ti y vendes. ${OWED_LESS}, y es lo último.` };
            },
          },
          { say: 'Paso.', run: (): Turn => ({ go: 'fail', say: 'Tú sabrás. No lo vuelvo a ofrecer tan barato.' }) },
        ],
      }],
    },
    {
      seconds: 6 * SHIFT_S, goal: (d) => `Devuelve ${num(d, 'owed').toLocaleString('es-ES')} €`,
      scenes: (d, f) => [{
        kind: 'talk', place: text(d, 'place'), who: num(d, 'who'), role: 'Prestamista', text: '¿Traes lo mío?',
        replies: [{ say: 'Aquí está todo.', cost: num(d, 'owed'), blocked: f.wallet.balance < num(d, 'owed'), run: (): Turn => (f.wallet.spend(num(d, 'owed')) ? { go: 'done', say: 'Da gusto tratar contigo.' } : { go: 'stay', say: 'Aquí falta dinero.' }) }],
      }],
    },
  ],
  lost(d, f) {
    // Si no llegó a cobrar, no debe nada.
    if (num(d, 'step') === 0) return 'Ya no me interesa.';
    const owed = Math.round(num(d, 'owed') * 1.2);
    const taken = Math.min(f.wallet.balance, owed);
    if (taken > 0) f.wallet.spend(taken);
    let left = owed - taken;
    for (const b of f.businesses) { const some = Math.min(b.cash, left); b.cash -= some; left -= some; }
    for (const c of f.trade.clients) c.trust = Math.max(5, c.trust - 10);
    return 'Me he cobrado lo mío, con recargo. Y he contado por ahí cómo pagas.';
  },
};

/** Dos conocidos de un cliente a los que convencer, uno detrás de otro. */
export const contactos: Mission = {
  id: 'contactos', title: 'Gente nueva', from: 'Un cliente', special: false, rest: 4,
  pitch: () => 'Tengo dos amigos que quieren conocerte. Lleva algo para que lo prueben: una unidad para cada uno.',
  reward: 'Hasta dos clientes que ya se fían un poco',
  open: ({ trade, businesses }) => trade.clients.some((c) => c.trust >= 25) && trade.clients.length + 2 <= clientsMost(businesses.length),
  begin(f) {
    const a = f.person();
    const b = a === null ? null : f.person([a]);
    const p = f.place();
    const q = p === null ? null : f.place([p]);
    return a === null || b === null || p === null || q === null ? null : { a, b, p, q, won: 0 };
  },
  steps: (['a', 'b'] as const).map((key, i) => ({
    seconds: 480, goal: () => (i === 0 ? 'Conoce a la primera persona' : 'Conoce a la segunda persona'),
    scenes: (d, f) => {
      const sample = GOODS.find((g) => f.inventory.count(g.id) > 0);
      const end = (won: boolean, say: string): Turn => {
        if (won && f.trade.welcome(20)) d.won = num(d, 'won') + 1;
        return { go: i === 0 ? 'next' : num(d, 'won') > 0 ? 'done' : 'fail', say };
      };
      return [{
        kind: 'talk', place: text(d, i === 0 ? 'p' : 'q'), who: num(d, key), role: 'Interesado', text: i === 0 ? 'Me han dicho que lo tuyo es bueno. ¿Por qué iba a cambiar?' : 'Ya compro a otro. A ver qué me cuentas.',
        replies: [
          { say: sample ? `Pruébala: 1 de ${sample.name.toLowerCase()}.` : 'Pruébala. (No llevas nada)', blocked: !sample, run: () => (sample && f.inventory.remove(sample.id, 1) ? end(true, 'Pues sí que es otra cosa. Apunta mi número.') : { go: 'stay', say: '¿Y la muestra?' }) },
          { say: 'Pregunta por ahí. Nadie se queja.', run: () => (f.rnd() < Math.min(0.85, 0.25 + f.trade.sales / 200) ? end(true, 'Eso he oído. Te escribo.') : end(false, 'He preguntado, y nadie te conoce.')) },
        ],
      }];
    },
  })),
  lost: () => 'Mis amigos se han cansado de esperar. Otra vez será.',
};
