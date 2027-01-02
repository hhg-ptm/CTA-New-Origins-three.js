import { placeName, PREMISES } from '../catalog';
import { SHIFT_S } from '../clock';
import { fullName } from '../people';
import { num, text, type Field, type Mission, type Turn } from './types';

const BAIL = 400;
/** A quien tiene una banda no lo saca una abogada. */
const jailed = (trade: Field['trade']) => trade.held.find((h) => h.by === undefined);

/** Alguien de la plantilla está detenido tras un registro. */
export const rescate: Mission = {
  id: 'rescate', title: 'Sacar a los tuyos', from: 'Abogada', special: false, rest: 0,
  pitch: ({ trade }) => `${jailed(trade) ? fullName(jailed(trade)!.employee.who) : 'Alguien de los tuyos'} sigue en comisaría. Te espero en la puerta con los papeles.`,
  reward: 'Vuelve a su puesto, y con ganas',
  open: ({ trade }) => jailed(trade) !== undefined,
  begin(f) {
    const who = f.person();
    const one = jailed(f.trade);
    return who === null || !one ? null : { who, held: one.employee.who, tried: 0 };
  },
  steps: [{
    seconds: 2 * SHIFT_S, goal: (d) => `Saca a ${fullName(num(d, 'held'))} de comisaría`,
    scenes(d, f) {
      const out = (say: string): Turn => ({ go: 'done', say: f.trade.free(num(d, 'held')) ? say : `${say} Pero su puesto ya no está libre: se va a casa.` });
      return [{
        kind: 'talk', place: 'comisaria', who: num(d, 'who'), role: 'Abogada', text: num(d, 'tried') ? 'Lo han pensado mejor: o fianza, o se queda.' : `Con ${BAIL} € de fianza sale hoy. También puedo pedir que lo suelten sin cargos, pero si dicen que no, no hay segunda vez.`,
        replies: [
          { say: 'Paga la fianza.', cost: BAIL, blocked: f.wallet.balance < BAIL, run: () => (f.wallet.spend(BAIL) ? out('Ya sale por esa puerta.') : { go: 'stay', say: 'Con eso no llega.' }) },
          { say: 'Inténtalo sin cargos.', blocked: num(d, 'tried') > 0, run: () => (f.rnd() < 0.4 ? out('Ha colado. Ya sale.') : { go: 'stay', say: (d.tried = 1, 'No ha colado. Queda la fianza.') }) },
        ],
      }];
    },
  }],
  lost: () => 'No has venido. Ya no puedo retrasarlo más: lo que pase ahora no depende de mí.',
};

const sealed = (f: Field) => f.businesses.find((b) => b.sealed > SHIFT_S / 2);
const feeOf = (f: Field, site: string): number => {
  const b = f.businesses.find((o) => o.site.id === site);
  return b ? Math.max(150, Math.round((PREMISES[b.kind].price * 0.03) / 10) * 10) : 150;
};

/** Recuperar un local precintado antes de tiempo: el papel, y quitar la cinta. */
export const precinto: Mission = {
  id: 'precinto', title: 'Recuperar el local', from: 'Gestoría Encina', special: false, rest: 0,
  pitch: (f) => `Se puede levantar el precinto de ${sealed(f) ? placeName(sealed(f)!.site) : 'tu local'} antes de tiempo. Hay que hablar con quien lleva el expediente.`,
  reward: 'El local vuelve a funcionar ya',
  open: (f) => sealed(f) !== undefined,
  begin(f) {
    const [who, place, b] = [f.person(), f.place(), sealed(f)];
    return who === null || place === null || !b ? null : { who, place, site: b.site.id, tried: 0 };
  },
  steps: [
    {
      seconds: 720, goal: () => 'Habla con quien lleva el expediente',
      scenes(d, f) {
        const fee = feeOf(f, text(d, 'site'));
        return [{
          kind: 'talk', place: text(d, 'place'), who: num(d, 'who'), role: 'Funcionario', text: num(d, 'tried') ? 'Le he dicho que así no. La tasa, o esperar.' : 'El expediente lo tengo yo. Por lo normal son tres jornadas.',
          replies: [
            { say: 'Pago la tasa de urgencia.', cost: fee, blocked: f.wallet.balance < fee, run: () => (f.wallet.spend(fee) ? { go: 'next', say: 'Firmado. Ya puede quitar la cinta usted mismo.' } : { go: 'stay', say: 'Aquí falta dinero.' }) },
            { say: 'Hay un error en el acta. Mírelo.', blocked: num(d, 'tried') > 0, run: () => (f.rnd() < 0.35 ? { go: 'next', say: 'Pues tiene razón: la fecha está mal. Queda anulado.' } : { go: 'stay', say: (d.tried = 1, 'El acta está perfecta.') }) },
          ],
        }];
      },
    },
    {
      seconds: 720, goal: (d, f) => `Quita el precinto de ${placeName(f.businesses.find((b) => b.site.id === text(d, 'site'))?.site ?? { name: 'tu local' })}`,
      scenes: (d, f) => [{
        kind: 'seal', id: 'cinta', place: `puerta:${text(d, 'site')}`, verb: 'Quitar el precinto',
        run(): Turn {
          const b = f.businesses.find((o) => o.site.id === text(d, 'site'));
          if (b) b.sealed = 0;
          return { go: 'done', say: 'Abierto otra vez.' };
        },
      }],
    },
  ],
  lost: () => 'Se ha pasado el plazo. Toca esperar a que lo levanten ellos.',
};
