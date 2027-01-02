import type { Wallet } from '../game/economy';
import type { Outfit } from '../render/outfit';
import { MOST_OUTFITS } from '../estate/estate';
import { clothesTabs, type Closet } from './counters';
import type { Offer, ShopTab } from './shop';

/** Lo que es de la persona y no de la ropa: no cambia al ponerse un conjunto guardado. */
const BODY = ['female', 'hair', 'skin', 'beard', 'hairStyle', 'beardStyle', 'build', 'face'] as const satisfies readonly (keyof Outfit)[];

/** Un conjunto guardado, sobre la cara y el pelo de ahora. */
export function dressedAs(now: Outfit, saved: Outfit): Outfit {
  const next: Record<string, unknown> = { ...saved };
  for (const key of BODY) {
    if (now[key] === undefined) delete next[key];
    else next[key] = now[key];
  }
  return next as unknown as Outfit;
}

const same = (a: Outfit, b: Outfit): boolean => {
  const bare = (o: Outfit): string => JSON.stringify(Object.entries(o).filter(([, v]) => v !== undefined).sort(([p], [q]) => (p < q ? -1 : 1)));
  return bare(a) === bare(b);
};

/** El armario de casa: conjuntos guardados y la ropa que ya se tiene. No vende nada. */
export function wardrobeTabs(closet: Closet, wallet: Wallet, outfits: { name: string; outfit: Outfit }[], image: string): ShopTab[] {
  const free = (): string => {
    for (let i = 1; ; i += 1) if (!outfits.some((o) => o.name === `Conjunto ${i}`)) return `Conjunto ${i}`;
  };
  const sets = (): Offer[] => [
    {
      id: 'guardar', name: 'Guardar lo que llevas', image, price: 0, tag: `${outfits.length} de ${MOST_OUTFITS}`, verb: 'Guardarlo', text: 'Se queda en el armario para ponértelo otro día de una vez.',
      preview: () => closet.show(closet.outfit),
      ...(outfits.length >= MOST_OUTFITS ? { blocked: 'No caben más. Olvida alguno.' } : outfits.some((o) => same(dressedAs(closet.outfit, o.outfit), closet.outfit)) ? { blocked: 'Ya lo tienes guardado' } : {}),
      run() {
        const name = free();
        outfits.push({ name, outfit: { ...closet.outfit } });
        return `${name}: guardado.`;
      },
    },
    ...outfits.map((one): Offer => {
      const next = dressedAs(closet.outfit, one.outfit);
      const worn = same(next, closet.outfit);
      return {
        id: one.name, name: one.name, image, price: 0, tag: worn ? 'Puesto' : 'Tuyo', verb: 'Ponértelo', text: 'Guardado en el armario. El pelo y la barba se quedan como los lleves.', ...(worn ? { blocked: 'Ya lo llevas puesto' } : {}),
        preview: () => closet.show(next),
        run() {
          closet.outfit = next;
          closet.show(next);
          return `Te pones: ${one.name.toLowerCase()}.`;
        },
        also: { verb: 'Olvidarlo', run() {
          outfits.splice(outfits.indexOf(one), 1);
          closet.show(closet.outfit);
          return `${one.name}: olvidado.`;
        } },
      };
    }),
  ];
  const mine = clothesTabs(closet, wallet).map((tab): ShopTab => ({ ...tab, empty: 'No tienes nada de esto. Se compra en las tiendas de ropa.', offers: () => tab.offers().filter((o) => closet.owned.has(o.id)) }));
  return [{ title: 'Conjuntos', empty: '', offers: sets }, ...mine];
}
