import type { Business } from '../empire/business';
import { PREMISES } from '../empire/catalog';
import type { Empire } from '../empire/empire';
import { LAWYER_EASES, suspicionText } from '../empire/law';
import { fits, levelsOf, noticeS, UPGRADE_LIST, UPGRADES, upgradePrice, type UpgradeId } from '../empire/upgrades';
import type { Wallet } from '../game/economy';
import { deskImage, upgradeImage } from './premisesArt';
import type { Offer, ShopTab, Stat } from './shop';

export interface UpgradeHooks {
  wallet: Pick<Wallet, 'balance'>;
  /** Por qué ahora no se puede traer la furgoneta. */
  vanBlock(): string | null;
  improve(id: UpgradeId): string;
  advise(): string;
}

export const suspicionStat = (b: Business): Stat => ({ label: 'Sospecha', value: b.suspicion / 100, text: suspicionText(b) });

/** Lo que cambia en números con el siguiente nivel. */
function effect(b: Business, id: UpgradeId): Stat[] {
  const next = { ...b.levels, [id]: (b.levels[id] ?? 0) + 1 };
  const after = Object.assign(Object.create(Object.getPrototypeOf(b) as object) as Business, b, { levels: next });
  const jump = (label: string, was: number, now: number, most: number, unit = ''): Stat => ({ label, value: now / most, text: was === now ? `${now}${unit}` : `${was} → ${now}${unit}` });
  const big = PREMISES[b.kind].room * 1.8;
  if (id === 'almacen' || id === 'ampliacion') return [jump('Almacén', b.room, after.room, big), ...(b.type.feed && id === 'ampliacion' ? [jump('Material', b.feedRoom, after.feedRoom, PREMISES[b.kind].feedRoom * 1.5)] : [])];
  if (id === 'gestion') return [jump('Gasto por jornada', b.upkeep, after.upkeep, PREMISES[b.kind].upkeep, ' €')];
  if (id === 'camaras') return [jump('Aviso', noticeS(b.levels), noticeS(next), 240, ' s')];
  return [];
}

/** Pestaña de mejoras: todas a la vista, con lo que cambia cada una. */
export function upgradesTab(empire: Empire, b: Business, hooks: UpgradeHooks): ShopTab {
  const ids = UPGRADE_LIST.filter((id) => fits(id, b.kind));
  return {
    title: 'Mejoras', empty: '', brief: () => `${ids.reduce((n, id) => n + (b.levels[id] ?? 0), 0)} / ${ids.reduce((n, id) => n + levelsOf(id), 0)}`,
    offers: () => ids.map((id): Offer => {
      const def = UPGRADES[id];
      const had = b.levels[id] ?? 0;
      const level = Math.min(had + 1, levelsOf(id));
      const done = had >= levelsOf(id);
      const blocked = empire.improveBlock(b, id, hooks.wallet) ?? (id === 'furgoneta' ? hooks.vanBlock() : null);
      return {
        id: `mejora-${id}`, name: levelsOf(id) > 1 ? `${def.name} ${level}/${levelsOf(id)}` : def.name, image: upgradeImage(id), price: done ? 0 : upgradePrice(id, level, b.kind), text: def.text[level - 1]!, verb: 'Poner la mejora',
        ...(done ? { tag: 'Puesta' } : {}), ...(blocked ? { blocked } : {}), stats: done ? [] : effect(b, id), run: () => hooks.improve(id),
      };
    }),
  };
}

/** Pestaña de la puerta: solo sale cuando la han reventado. */
export function doorTab(empire: Empire, b: Business, hooks: Pick<UpgradeHooks, 'wallet'> & { repair(): string }): ShopTab {
  return {
    title: 'Puerta', empty: 'La puerta está como debe.', brief: () => (b.broken > 0 ? 'Rota' : 'Arreglada'),
    offers: () => (b.broken <= 0 ? [] : [{
      id: 'puerta', name: 'Llamar al cerrajero', image: deskImage('work'), price: empire.repairCost(b), verb: 'Que la arregle ya',
      text: 'Sin puerta aquí no entra nadie a trabajar. Si no lo llamas, la dejan arreglada en la próxima jornada.', ...(hooks.wallet.balance < empire.repairCost(b) ? { blocked: 'No te llega' } : {}), run: hooks.repair,
    }]),
  };
}

/** Pestaña de la policía: cuánto se sabe del local y la abogada. */
export function lawTab(empire: Empire, b: Business, hooks: UpgradeHooks): ShopTab {
  return {
    title: 'Policía', empty: '', brief: () => suspicionText(b),
    offers: () => {
      const price = empire.law.lawyerPrice(b);
      const drift = empire.law.drift(b);
      const blocked = empire.law.lawyerBusy(b) ?? (hooks.wallet.balance < price ? 'No te llega' : null);
      return [{
        id: 'abogada', name: 'Llamar a la abogada', image: deskImage('work'), price, verb: 'Que se encargue',
        text: `Habla con quien haga falta y baja la sospecha ${LAWYER_EASES} puntos. ${b.sealed > 0 ? 'El local está precintado.' : drift > 0 ? 'Ahora mismo sube: con el local lleno y trabajando se habla más.' : 'Ahora mismo baja sola.'} Si llega a 75, piden una orden y lo registran; con el local vacío no encuentran nada.`,
        stats: [{ label: 'Sospecha', value: b.suspicion / 100, text: `${Math.round(b.suspicion)} / 100` }], ...(blocked ? { blocked } : {}), run: hooks.advise,
      }];
    },
  };
}
