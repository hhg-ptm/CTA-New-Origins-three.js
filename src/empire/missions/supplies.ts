import { GOODS, goodById } from '../catalog';
import { loudest, num, text, type Mission, type Turn } from './types';

const SPOTS = ['p', 'q', 'r'] as const;

/** Un bulto que se cayó de un reparto: está en uno de tres sitios y hay que dar con él antes que otros. */
export const perdida: Mission = {
  id: 'perdida', title: 'Mercancía perdida', from: 'Repartos Tajo', special: false, rest: 3,
  pitch: () => 'Se nos ha caído un bulto tuyo en una parada, y no sabemos en cuál de las tres. Dentro va mercancía. Date prisa.',
  reward: 'Lo que haya en el bulto: entre 8 y 14 unidades',
  open: ({ businesses }) => businesses.length > 0,
  begin(f) {
    const used: string[] = [];
    for (let i = 0; i < SPOTS.length; i += 1) {
      const at = f.place(used);
      if (at === null || used.includes(at)) return null;
      used.push(at);
    }
    const best = [...GOODS].reverse().find((g) => f.businesses.some((b) => b.type.recipe?.out === g.id)) ?? GOODS[0]!;
    return { p: used[0]!, q: used[1]!, r: used[2]!, right: Math.floor(f.rnd() * 3), good: best.id, qty: 8 + Math.floor(f.rnd() * 7), seen: 0 };
  },
  steps: [{
    seconds: 600, goal: (d) => `Busca el bulto en las paradas · ${[0, 1, 2].filter((i) => num(d, 'seen') & (1 << i)).length} de 3 miradas`,
    scenes: (d, f) => SPOTS.flatMap((key, i) => (num(d, 'seen') & (1 << i) ? [] : [{
      kind: 'parcel' as const, id: key, place: text(d, key), verb: 'Abrir el bulto',
      run(): Turn {
        if (i !== num(d, 'right')) {
          d.seen = num(d, 'seen') | (1 << i);
          return { go: 'stay', say: 'Solo hay ropa vieja. No es este.' };
        }
        const good = goodById(text(d, 'good'))!;
        const qty = Math.min(num(d, 'qty'), f.inventory.room(good));
        if (qty <= 0) return { go: 'stay', say: 'Es este, pero no te cabe nada más encima.' };
        f.inventory.add(good, qty);
        d.qty = num(d, 'qty') - qty;
        return num(d, 'qty') > 0 ? { go: 'stay', say: `Coges ${qty} de ${good.name.toLowerCase()}. Quedan ${num(d, 'qty')}: haz sitio y vuelve.` } : { go: 'done', say: `Es este: ${qty} de ${good.name.toLowerCase()}.` };
      },
    }])),
  }],
  lost(_, f) {
    const b = loudest(f);
    if (b) f.law.sign(b, 'arrest');
    return 'El bulto lo ha encontrado un barrendero y lo ha llevado a la policía. Ahora preguntan de quién era.';
  },
};

const DEBT = 600;
/** Lo que se ahorra en el material quien le resuelve el problema al proveedor. */
export const REBATE = 0.15;

/** El proveedor corta el suministro porque otro no le paga: se paga por él o se le convence. */
export const proveedor: Mission = {
  id: 'proveedor', title: 'El proveedor no cobra', from: 'Repartos Tajo', special: true, rest: 3,
  pitch: () => 'Un cliente nos debe dinero y vamos a dejar de servir a la zona. Si nos ayudas, lo tendremos en cuenta.',
  reward: 'Material un 15 % más barato y acceso al equipo de primera',
  open: ({ businesses }) => businesses.some((b) => b.type.recipe && b.made >= 24),
  begin(f) {
    const who = f.person();
    const other = who === null ? null : f.person([who]);
    const place = f.place();
    const there = place === null ? null : f.place([place]);
    return who === null || other === null || place === null || there === null ? null : { who, other, place, there, pushed: 0 };
  },
  steps: [
    {
      seconds: 600, goal: () => 'Habla con el proveedor',
      scenes: (d, f) => [{
        kind: 'talk', place: text(d, 'place'), who: num(d, 'who'), role: 'Proveedor', text: `Me deben ${DEBT} €, y quien me los debe no coge el teléfono. Así no puedo seguir sirviendo.`,
        replies: [
          { say: 'Lo pago yo y seguimos.', cost: DEBT, blocked: f.wallet.balance < DEBT, run: () => (f.wallet.spend(DEBT) ? thanks(f.trade) : { go: 'stay', say: 'No te llega.' }) },
          { say: 'Dime dónde está y voy a hablar.', run: () => ({ go: 'next', say: 'Te mando el sitio. Con cuidado, que se altera.' }) },
        ],
      }],
    },
    {
      seconds: 600, goal: () => 'Convence a quien debe el dinero',
      scenes: (d, f) => [{
        kind: 'talk', place: text(d, 'there'), who: num(d, 'other'), role: 'Debe dinero', text: num(d, 'pushed') ? 'A mí no me hables así. ¿Qué quieres ahora?' : 'Ya sé a qué vienes. Ahora mismo no tengo todo.',
        replies: [
          { say: 'Yo pongo 200 y tú el resto.', cost: 200, blocked: f.wallet.balance < 200, run: () => (f.wallet.spend(200) ? thanks(f.trade) : { go: 'stay', say: 'Tú tampoco tienes, por lo que veo.' }) },
          { say: 'Paga la mitad hoy y nadie se entera.', blocked: num(d, 'pushed') > 0, run: () => (f.rnd() < 0.55 ? thanks(f.trade) : { go: 'stay', say: (d.pushed = 1, 'Ni la mitad tengo.') }) },
          {
            say: 'O pagas, o vuelvo con más gente.',
            run(): Turn {
              if (f.rnd() < 0.5) return thanks(f.trade);
              const b = loudest(f);
              if (b) f.law.sign(b, 'deal');
              return { go: 'fail', say: '¿Me amenazas? Ahora mismo llamo a la policía.' };
            },
          },
        ],
      }],
    },
  ],
  lost: () => 'Seguimos sin cobrar. Te serviremos, pero al precio de siempre.',
};

function thanks(trade: { rebate: number }): Turn {
  trade.rebate = REBATE;
  return { go: 'done', say: 'Arreglado. El proveedor no lo olvidará.' };
}
