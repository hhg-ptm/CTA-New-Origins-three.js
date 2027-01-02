import { LOCKUPS, priceOf, typeOf, type EstateSite, type LockupSite } from '../estate/catalog';
import type { Refusal } from '../estate/estate';
import type { OwnCar } from './counters';
import { estateImage } from './estateArt';
import type { ShopSign, ShopSpec } from './shop';

const euros = (n: number): string => `${n.toLocaleString('es-ES')} €`;

interface SaleHooks {
  money(): number;
  buy(): string;
  close(): void;
  /** Una casa en venta sigue cerrada con llave: también se puede entrar por las malas. */
  force?(): void;
}

/** El cartel de «se vende» de un garaje o una casa. */
export function estateSale(site: EstateSite, refusal: Refusal | null, hooks: SaleHooks, sign?: ShopSign): ShopSpec {
  const type = typeOf(site);
  const why = !refusal ? undefined : refusal.why === 'owned' ? 'Ya es tuya' : `Te faltan ${euros(refusal.missing)}`;
  return {
    name: site.name, line: `${type.name} en venta.`, money: hooks.money, onClose: hooks.close, ...(sign ? { sign } : {}),
    tabs: [{
      title: 'En venta', empty: '',
      offers: () => [{
        id: site.id, name: type.name, image: estateImage(site), price: priceOf(site), verb: 'Comprar', text: type.text,
        ...(site.class === 'lockup' ? { stats: [{ label: 'Plazas', value: LOCKUPS[site.kind].bays / 8, text: `${LOCKUPS[site.kind].bays}` }] } : {}),
        ...(why ? { blocked: why } : {}), run: hooks.buy,
        ...(hooks.force ? { also: { verb: 'Forzar la cerradura', run() { hooks.force!(); return ''; } } } : {}),
      }],
    }],
  };
}

interface KeyHooks {
  money(): number;
  close(): void;
  cars(): readonly OwnCar[];
  image(own: OwnCar): string;
  /** Por qué no se puede sacar ahora, o nada. */
  barred(own: OwnCar): string | null;
  take(own: OwnCar): string;
}

/** El cajetín de las llaves: qué coches hay guardados y cómo están. */
export function keyScreen(site: LockupSite, hooks: KeyHooks, sign?: ShopSign): ShopSpec {
  const { bays } = LOCKUPS[site.kind];
  return {
    name: site.name, line: 'Las llaves, cada una en su gancho.', money: hooks.money, onClose: hooks.close, ...(sign ? { sign } : {}),
    tabs: [{
      title: 'Guardados', empty: 'No hay ninguno. Entra con uno tuyo, párate y dale a guardar.', brief: () => `${hooks.cars().length} / ${bays}`,
      offers: () => hooks.cars().map((own, i) => {
        const { car } = own;
        const flat = car.flat.filter(Boolean).length;
        const why = hooks.barred(own);
        const upgrades = car.tuning ? (['engine', 'brakes', 'tyres', 'armour'] as const).reduce((n, k) => n + car.tuning![k], 0) : 0;
        return {
          id: `guardado-${i}`, name: own.name, image: hooks.image(own), price: 0, tag: `${Math.round(car.health)} %`, verb: 'Sacarlo a la puerta', ...(car.tuning ? { swatch: [car.tuning.paint] } : {}),
          stats: [{ label: 'Estado', value: car.health / 100, text: `${Math.round(car.health)} %` }],
          text: [own.plate ? `Matrícula ${own.plate}.` : '', flat > 0 ? `${flat === 1 ? 'Una rueda pinchada' : `${flat} ruedas pinchadas`}.` : '', upgrades > 0 ? `Lleva ${upgrades} ${upgrades === 1 ? 'mejora' : 'mejoras'} del taller.` : 'De serie.'].filter(Boolean).join(' '),
          ...(why ? { blocked: why } : {}), run: () => hooks.take(own),
        };
      }),
    }],
  };
}
