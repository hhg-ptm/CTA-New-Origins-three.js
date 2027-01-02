import { BARRIOS } from '../empire/barrios';
import type { Business } from '../empire/business';
import { placeName } from '../empire/catalog';
import type { Empire } from '../empire/empire';
import { GANG_IDS } from '../empire/gangs';
import { fullName } from '../empire/people';
import { COMMISSION, moraleText, ROLES, skillOf, skillText, wageOf, type Role } from '../empire/staff';
import { personImage } from './premisesArt';
import type { Offer, ShopTab } from './shop';

const euros = (n: number): string => `${n.toLocaleString('es-ES')} €`;
const ROLE_LIST = Object.keys(ROLES) as Role[];

/** Lo que estorban en un barrio las bandas y los que ya vendan en él. */
const crowding = (empire: Empire, zone: string): number => Math.max(...GANG_IDS.map((id) => empire.war.turf.share(zone, id))) + empire.trade.staff.filter((e) => e.to === zone).length * 100;

/** Adónde va quien se contrata, si no se dice otra cosa: el conductor, donde haga falta; el distribuidor, al barrio menos disputado. */
function firstPost(empire: Empire, b: Business, role: Role): string | null {
  if (role === 'distribuidor') return BARRIOS.reduce((a, o) => (crowding(empire, o.name) < crowding(empire, a.name) ? o : a)).name;
  if (role !== 'conductor') return null;
  const others = empire.businesses.filter((o) => o !== b);
  return (others.find((o) => o.type.recipe?.from && o.type.recipe.from === b.type.recipe?.out) ?? others.find((o) => o.kind === 'centro') ?? others[0])?.site.id ?? null;
}

/** Sección «Gente» del ordenador: quién trabaja aquí y quién se ofrece esta jornada. */
export function staffTab(empire: Empire, b: Business, hooks: { money(): number; hire(who: number, role: Role, to: string | null): boolean }): ShopTab {
  const { trade } = empire;
  return {
    title: 'Gente', empty: 'Aquí no hace falta nadie más.', brief: () => String(trade.at(b.site.id).length),
    offers: () => [
      ...trade.at(b.site.id).map((e): Offer => ({
        id: `de-${e.who}`, name: `${ROLES[e.role].name[0]} · ${fullName(e.who)}`, image: personImage(e.who, fullName(e.who)), price: 0, tag: ROLES[e.role].name[0], verb: 'Despedir',
        text: `${ROLES[e.role].text} ${e.wage > 0 ? `Cobra ${euros(e.wage)} por jornada, de la caja.` : `Se queda el ${COMMISSION * 100} % de lo que vende.`}`,
        stats: [{ label: 'Ánimo', value: e.morale / 100, text: moraleText(e.morale) }, { label: 'Maña', value: skillOf(e.who) / 1.2, text: skillText(e.who) }],
        run() {
          trade.dismiss(e);
          return 'Se marcha.';
        },
      })),
      ...ROLE_LIST.filter((role) => trade.vacancies(b.site.id, role) > 0 && (role !== 'conductor' || empire.businesses.length > 1)).flatMap((role) => trade.candidates(role, empire.shift).map((who): Offer => {
        const wage = wageOf(who, role);
        const to = firstPost(empire, b, role);
        const where = role === 'distribuidor' ? ` Empieza en ${to}.` : role === 'conductor' && to ? ` Lleva las cosas a ${placeName(empire.of(to)!.site)}.` : '';
        return {
          id: `${role}-${who}`, name: `${ROLES[role].name[0]} · ${fullName(who)}`, image: personImage(who, fullName(who)), price: wage, tag: wage > 0 ? '' : `${COMMISSION * 100} %`, verb: 'Contratar',
          text: `${ROLES[role].text}${where} ${wage > 0 ? `${euros(wage)} por jornada; la primera, por adelantado.` : 'No cobra sueldo: va a comisión.'}`,
          stats: [{ label: 'Maña', value: skillOf(who) / 1.2, text: skillText(who) }],
          ...(hooks.money() < wage ? { blocked: 'No te llega' } : {}),
          run: () => (hooks.hire(who, role, to) ? 'Contratado. Ya viene para acá.' : 'No ha podido ser.'),
        };
      })),
    ],
  };
}
