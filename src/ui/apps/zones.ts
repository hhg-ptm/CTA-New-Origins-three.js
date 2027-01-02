import type { Vec2 } from '../../core/geom';
import { BARRIOS, barrioAt } from '../../empire/barrios';
import { placeName } from '../../empire/catalog';
import type { Empire } from '../../empire/empire';
import { GANG_IDS, GANGS, type GangId } from '../../empire/gangs';
import { fullName } from '../../empire/people';
import { SIDES, type Side } from '../../empire/sectors';
import { MOODS } from '../../empire/war';
import { h } from '../dom';
import type { Page, Phone } from '../phone';
import { btn, euros, far, label, metres, para, row } from '../phoneKit';
import { minutes } from '../premisesScreen';
import { sideColor, sideName } from '../zoneMap';

export interface ZonesHost {
  empire: Empire;
  me(): Vec2;
  wallet: { readonly balance: number; spend(amount: number): boolean };
  door(site: string): Vec2 | null;
  beat(who: number): Vec2 | null;
  guide(at: Vec2, name: string): void;
  /** Abre el mapa grande con las zonas pintadas. */
  map(): void;
}

const TONE = '#8a4a3c';
const TIES: readonly [number, string][] = [[-0.35, 'A malas'], [-0.1, 'Con recelo'], [0.2, 'Ni fu ni fa'], [2, 'Se entienden']];
const line = (name: string, value: string): HTMLElement => h('div.ph-line', {}, h('span', {}, h('b', {}, name)), h('em', {}, value));
const bar = (name: string, value: number, text: string, color = ''): HTMLElement => h('div.ph-stat', {}, h('span', {}, name), h('i', {}, h('u', { style: `width:${Math.round(Math.min(1, Math.max(0.02, value)) * 100)}%;${color ? `background:${color}` : ''}` })), h('em', {}, text));
const dot = (side: Side | null): HTMLElement => h('i.ph-dot', { style: `background:${side ? sideColor(side) : '#8d8578'}` });

/** Aplicación «Zonas»: quién manda en cada sitio, las bandas y lo que piden. Pelear y negociar se hace en la calle. */
export function zonesPage(phone: Phone, host: ZonesHost): Page {
  const { empire } = host;
  const { war } = empire;

  const zone = (name: string): Page => ({
    title: name, tone: TONE, live: 2,
    body: () => {
      const ruler = war.turf.ruler(name);
      const shops = empire.businesses.filter((b) => war.zoneOf(b.site.id) === name);
      const sellers = empire.trade.staff.filter((e) => e.role === 'distribuidor' && e.to === name);
      return [
        h('div.ph-name', {}, h('b', {}, ruler ? (ruler === 'you' ? 'Mandas tú' : `Mandan ${GANGS[ruler].name}`) : 'No manda nadie')),
        ...SIDES.filter((s) => war.turf.share(name, s) >= 0.5).sort((a, b) => war.turf.share(name, b) - war.turf.share(name, a)).map((s) => bar(sideName(s), war.turf.share(name, s) / 100, `${Math.round(war.turf.share(name, s))} %`, sideColor(s))),
        bar('De nadie', war.turf.free(name) / 100, `${Math.round(war.turf.free(name))} %`, '#8d8578'),
        line('Tus locales', shops.length > 0 ? shops.map((b) => placeName(b.site)).join(', ') : 'Ninguno'), line('Tus distribuidores', sellers.length > 0 ? sellers.map((e) => fullName(e.who)).join(', ') : 'Ninguno'),
        para('Se gana sitio vendiendo, teniendo un local y con encargos. Con 40 puntos y por delante de los demás, mandas.'),
      ];
    },
    foot: () => {
      const at = BARRIOS.find((b) => b.name === name)!;
      return [btn('ph-main', () => { host.guide(at, name); phone.toast('Marcado en el mapa.'); }, 'Cómo llegar')];
    },
  });

  const gang = (id: GangId): Page => ({
    title: GANGS[id].name, tone: TONE, live: 2,
    body: () => {
      const band = war.bands[id];
      const held = empire.trade.held.filter((o) => o.by === id);
      return [
        h('div.ph-name', {}, h('b', {}, MOODS[war.mood(id)]), h('em', {}, band.pact ? 'Hay trato' : band.truce > 0 ? `tregua ${minutes(band.truce)}` : '')), para(GANGS[id].text),
        bar('Enfado', band.tension / 100, `${Math.round(band.tension)} %`, sideColor(id)), line('Gente', String(band.people)), line('Dinero', band.money > 2500 ? 'Les sobra' : band.money > 600 ? 'Van tirando' : 'Andan cortos'),
        line('Mandan en', war.turf.rules(id).join(', ') || 'Ningún sitio'), ...held.map((o) => line('Tienen a', fullName(o.employee.who))),
        label('Con las demás'), ...GANG_IDS.filter((o) => o !== id).map((o) => line(GANGS[o].name, TIES.find(([top]) => war.tieOf(id, o) < top)![1])),
      ];
    },
  });

  const threat = (): Page => ({
    title: 'Amenaza', tone: TONE, live: 1,
    body: () => {
      const t = war.threat;
      if (!t) return [para('Ya no te amenaza nadie.')];
      return [
        h('div.ph-name', {}, h('b', {}, GANGS[t.gang].name), h('em', {}, minutes(t.left))), para(`«${GANGS[t.gang].threat}»`), line('Piden', euros(t.price)), line('O que dejes', t.zone), line('Tu sitio ahí', `${Math.round(war.turf.share(t.zone, 'you'))} %`),
        para('Si no contestas a tiempo, vendrán. También puedes hablarlo en persona: lo tienes en «Tratos», en los encargos.'),
      ];
    },
    foot: () => {
      const t = war.threat;
      if (!t) return [];
      return [
        btn('ph-main', () => {
          if (!host.wallet.spend(t.price)) { phone.toast('No te llega.'); return; }
          war.paid();
          phone.back();
        }, `Pagar ${euros(t.price)}`),
        btn('ph-main.soft', () => { war.withdraw(); phone.back(); }, `Salir de ${t.zone}`),
        btn('ph-main.soft', () => { war.defy(); phone.back(); }, 'Que vengan'),
      ];
    },
  });

  const attack = (): Page => ({
    title: 'Ataque', tone: TONE, live: 1,
    body: () => {
      const a = war.attack;
      if (!a) return [para('Ya ha pasado.')];
      const b = empire.of(a.site);
      const where = a.kind === 'emboscada' ? fullName(a.who!) : b ? placeName(b.site) : 'Tu local';
      return [
        h('div.ph-name', {}, h('b', {}, where), h('em', {}, a.stage === 'here' ? 'Ya están allí' : minutes(a.left))), line('Vienen', `${a.count} de ${GANGS[a.gang].name}`), line('Vigilantes', String(war.guards(a.site).length)), bar('Aguantar sin ti', war.odds(a), `${Math.round(war.odds(a) * 100)} %`),
        para('Si vas, se decide delante de ti. Si no, aguanta lo que haya puesto: vigilantes y puerta. Lo que se llevan tiene un tope.'),
      ];
    },
    foot: () => {
      const a = war.attack;
      const at = a && (a.kind === 'emboscada' ? host.beat(a.who!) : host.door(a.site));
      return at ? [btn('ph-main', () => { host.guide(at, 'Te atacan aquí'); phone.toast('Marcado en el mapa.'); }, 'Cómo llegar')] : [];
    },
  });

  return {
    title: 'Zonas', tone: TONE, live: 1,
    body: () => {
      const me = host.me();
      const here = barrioAt(me.x, me.z);
      const sub = (name: string): string => { const r = war.turf.ruler(name); return r ? (r === 'you' ? 'Mandas tú' : GANGS[r].name) : 'Sin dueño'; };
      return [
        ...(war.attack ? [label('Ahora'), row({ lead: dot(war.attack.gang), title: 'Te van a atacar', sub: GANGS[war.attack.gang].name, end: war.attack.stage === 'here' ? 'Ya' : minutes(war.attack.left) }, () => phone.go(attack()))] : []),
        ...(war.threat ? [label('Ahora'), row({ lead: dot(war.threat.gang), title: 'Te han amenazado', sub: `${GANGS[war.threat.gang].name} · ${war.threat.zone}`, end: minutes(war.threat.left) }, () => phone.go(threat()))] : []),
        label('Bandas'), ...GANG_IDS.map((id) => row({ lead: dot(id), title: GANGS[id].name, sub: MOODS[war.mood(id)], end: `${war.turf.rules(id).length} zonas` }, () => phone.go(gang(id)))),
        label('Zonas'), ...[...BARRIOS].sort((a, b) => Number(b.name === here) - Number(a.name === here) || far(a, me) - far(b, me))
          .map((b) => row({ lead: dot(war.turf.ruler(b.name)), title: b.name, sub: b.name === here ? `${sub(b.name)} · estás aquí` : `${sub(b.name)} · ${metres(far(b, me))}`, end: `${Math.round(war.turf.share(b.name, 'you'))} %` }, () => phone.go(zone(b.name)))),
      ];
    },
    foot: () => [btn('ph-main', () => host.map(), 'Verlo en el mapa')],
  };
}
