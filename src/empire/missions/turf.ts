import { GOODS } from '../catalog';
import { SHIFT_S } from '../clock';
import { GANG_IDS, GANGS, type GangId } from '../gangs';
import { fullName } from '../people';
import { num, text, type Field, type Mission, type Turn } from './types';

const gangOf = (d: Record<string, string | number>): GangId => text(d, 'gang') as GangId;
const nameOf = (d: Record<string, string | number>): string => GANGS[gangOf(d)].name;

/** Una banda ha amenazado: se puede ir a hablar en vez de esperar. */
export const parlamento: Mission = {
  id: 'parlamento', title: 'Hablar antes que pelear', from: 'Número oculto', special: false, rest: 0,
  pitch: ({ war }) => `${war.threat ? GANGS[war.threat.gang].name : 'Esa gente'} manda a alguien por si quieres hablar. En persona se consigue más que por teléfono.`,
  reward: 'Una tregua sin pagar, o pagando menos',
  open: ({ war }) => war.threat !== null,
  begin(f) {
    const [who, place] = [f.person(), f.place()];
    return who === null || place === null || !f.war.threat ? null : { who, place, gang: f.war.threat.gang, tried: 0 };
  },
  stale: (d, f) => f.war.threat?.gang !== gangOf(d),
  steps: [{
    seconds: SHIFT_S, goal: (d) => `Habla con quien manda ${nameOf(d)}`,
    scenes(d, f) {
      const { threat } = f.war;
      const price = Math.round((threat?.price ?? 0) * 0.7);
      const done = (say: string): Turn => (f.war.agree(gangOf(d)), { go: 'done', say });
      const chance = Math.min(0.85, (0.3 + f.war.turf.share(threat?.zone ?? null, 'you') / 150) * GANGS[gangOf(d)].talks);
      return [{
        kind: 'talk', place: text(d, 'place'), who: num(d, 'who'), role: nameOf(d), text: num(d, 'tried') ? 'Ya te han dicho que no. ¿Entonces?' : `${GANGS[gangOf(d)].threat} Pero me han dicho que te escuche.`,
        replies: [
          { say: 'Hay calle para todos. Ni tú a mí ni yo a ti.', blocked: num(d, 'tried') > 0, run: () => (f.rnd() < chance ? done('Se lo diré. Pero no nos hagas quedar mal.') : { go: 'stay', say: (d.tried = 1, 'Bonito discurso. No cuela.') }) },
          { say: 'Esto por las molestias, y en paz.', cost: price, blocked: f.wallet.balance < price, run: () => (f.wallet.spend(price) ? (f.war.paid(), { go: 'done', say: 'Así da gusto. No nos verás en un tiempo.' }) : { go: 'stay', say: 'Aquí falta.' }) },
          { say: `Os dejo ${threat?.zone ?? 'la zona'}.`, run: () => (f.war.withdraw(), { go: 'done', say: 'Lo más listo que has dicho.' }) },
          { say: 'Que vengan, si se atreven.', run: () => (f.war.defy(), { go: 'fail', say: 'Tú lo has querido.' }) },
        ],
      }];
    },
  }],
  lost: () => 'Se han cansado de esperarte.',
};

const RANSOM = 500;
const captive = (f: Field) => f.trade.held.find((h) => h.by !== undefined);

/** Una banda tiene a alguien de la plantilla: se paga, o se va a por él. */
export const secuestro: Mission = {
  id: 'secuestro', title: 'Traerlo de vuelta', from: 'Número oculto', special: false, rest: 0,
  pitch: (f) => `Tenemos a ${captive(f) ? fullName(captive(f)!.employee.who) : 'uno de los tuyos'}. Está bien, de momento. Habla con quien te mandamos.`,
  reward: 'Vuelve a su puesto, y con ganas',
  open: (f) => captive(f) !== undefined,
  begin(f) {
    const [who, one, place] = [f.person(), captive(f), f.place()];
    const there = place === null ? null : f.place([place]);
    return who === null || !one || place === null || there === null ? null : { who, held: one.employee.who, gang: one.by!, place, there };
  },
  stale: (d, f) => !f.trade.held.some((h) => h.employee.who === num(d, 'held')),
  steps: [
    {
      seconds: 2 * SHIFT_S, goal: (d) => `Habla con quien manda ${nameOf(d)}`,
      scenes: (d, f) => [{
        kind: 'talk', place: text(d, 'place'), who: num(d, 'who'), role: nameOf(d), text: `Son ${RANSOM} € y esta noche duerme en su casa. Yo solo traigo el recado.`,
        replies: [
          { say: 'Aquí está. Soltadlo ya.', cost: RANSOM, blocked: f.wallet.balance < RANSOM, run: () => (f.wallet.spend(RANSOM) ? back(d, f, 'Hecho. Un placer.') : { go: 'stay', say: 'Aquí falta.' }) },
          { say: 'Dime dónde está, que voy yo.', run: () => ({ go: 'next', say: 'Tú mismo. Pero no están solos, y van armados.' }) },
        ],
      }],
    },
    {
      seconds: SHIFT_S, goal: (d) => `Saca a ${fullName(num(d, 'held'))} de manos de ${nameOf(d)}`,
      scenes: (d, f) => [{ kind: 'foes', id: 'captores', place: text(d, 'there'), gang: gangOf(d), count: 3, won: () => back(d, f, 'Lo has sacado de allí.') }],
    },
  ],
  lost: () => 'Has tardado demasiado. Ya lo soltaremos cuando nos canse.',
};
const back = (d: Record<string, string | number>, f: Field, say: string): Turn => ({ go: 'done', say: f.trade.free(num(d, 'held')) ? say : `${say} Pero su puesto ya no está libre: se va a casa.` });

const TALK_GAIN = 9;
/** Hacerse un sitio en una zona hablando con quien vive de ella. */
export const expansion: Mission = {
  id: 'expansion', title: 'Abrir zona', from: 'Un cliente', special: false, rest: 3,
  pitch: () => 'Conozco a dos que se enteran de todo por aquí. Si te los ganas, medio barrio te compra a ti.',
  reward: `Hasta ${TALK_GAIN * 2} puntos de influencia en esa zona`,
  open: ({ businesses, trade }) => businesses.length > 0 && trade.clients.length > 0,
  begin(f) {
    const a = f.person();
    const b = a === null ? null : f.person([a]);
    const p = f.place();
    const q = p === null ? null : f.place([p]);
    const zone = p === null ? null : f.war.zoneOf(p);
    return a === null || b === null || p === null || q === null || zone === null || f.war.turf.share(zone, 'you') > 60 ? null : { a, b, p, q, zone, won: 0 };
  },
  steps: (['a', 'b'] as const).map((key, i) => ({
    seconds: 600, goal: (d) => `Gánate ${text(d, 'zone')}: habla con ${i === 0 ? 'la primera persona' : 'la segunda persona'}`,
    scenes(d, f) {
      const gift = GOODS.find((g) => f.inventory.count(g.id) >= 3);
      const end = (won: boolean, say: string): Turn => {
        if (won) {
          d.won = num(d, 'won') + 1;
          f.war.gain(text(d, 'zone'), TALK_GAIN);
        }
        return { go: i === 0 ? 'next' : num(d, 'won') > 0 ? 'done' : 'fail', say };
      };
      const rival = f.war.strongest(text(d, 'zone'));
      return [{
        kind: 'talk', place: text(d, i === 0 ? 'p' : 'q'), who: num(d, key), role: 'Conoce a todo el mundo', text: rival ? `Por aquí mandan ${GANGS[rival].name}. ¿Por qué iba a hablar bien de ti?` : 'Por aquí no manda nadie. ¿Qué sacamos los demás?',
        replies: [
          { say: gift ? `Reparte esto: 3 de ${gift.name.toLowerCase()}.` : 'Reparte esto. (Te faltan 3 unidades)', blocked: !gift, run: () => (gift && f.inventory.remove(gift.id, 3) ? end(true, 'Con esto se habla solo.') : { go: 'stay', say: '¿Y el qué?' }) },
          { say: 'Invita a la gente de mi parte.', cost: 120, blocked: f.wallet.balance < 120, run: () => (f.wallet.spend(120) ? end(true, 'Mira, eso lo entiende todo el mundo.') : { go: 'stay', say: 'Con qué dinero, dices.' }) },
          { say: 'Conmigo no habrá líos en la calle.', run: () => (f.rnd() < (rival ? 0.35 : 0.6) ? end(true, 'Ojalá. Te doy una oportunidad.') : end(false, 'Eso dicen todos.')) },
        ],
      }];
    },
  })),
  lost: () => 'No has aparecido, y aquí se nota quién cumple.',
};

/** Echar a una banda de su esquina. */
export const reconquista: Mission = {
  id: 'reconquista', title: 'Su esquina', from: 'Número oculto', special: false, rest: 3,
  pitch: () => 'Sé dónde se juntan los que mandan por aquí. Si los echas de la esquina, se entera el barrio entero. Ve armado, y piensa en la policía.',
  reward: '20 puntos de influencia que pasan de ellos a ti',
  open: ({ businesses, war }) => businesses.length > 0 && war.attack === null,
  begin(f) {
    const tried: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      const place = f.place(tried);
      if (place === null || tried.includes(place)) return null;
      tried.push(place);
      const zone = f.war.zoneOf(place);
      const gang = zone === null ? null : f.war.strongest(zone);
      if (zone !== null && gang && f.war.bands[gang].people > 0 && !f.war.bands[gang].pact) return { place, zone, gang, count: Math.min(5, 2 + Math.round(f.war.turf.share(zone, gang) / 25), f.war.bands[gang].people) };
    }
    return null;
  },
  steps: [{
    seconds: SHIFT_S, goal: (d) => `Echa a ${nameOf(d)} de su esquina`,
    scenes: (d, f) => [{
      kind: 'foes', id: 'esquina', place: text(d, 'place'), gang: gangOf(d), count: num(d, 'count'),
      won() {
        const zone = text(d, 'zone');
        const lost = f.war.turf.yield(zone, gangOf(d), 20, 'you');
        f.war.gain(zone, Math.max(0, 20 - lost));
        return { go: 'done', say: `${nameOf(d)} se van de la esquina.` };
      },
    }],
  }],
  lost: () => 'Ya se han ido a otro sitio. Dicen que te dio miedo.',
};

const FEE = 260;
/** Alguien transporta lo del jugador y lo siguen: hay que quedarse hasta que pase. */
export const escolta: Mission = {
  id: 'escolta', title: 'Un envío con compañía', from: 'Repartos Tajo', special: false, rest: 3,
  pitch: () => 'Uno de los nuestros lleva un paquete y dice que lo siguen. No se mueve de donde está hasta que llegues.',
  reward: `${FEE} € y lo que lleve el paquete`,
  open: ({ businesses }) => businesses.some((b) => b.type.recipe && b.made >= 12),
  begin(f) {
    const [who, place] = [f.person(), f.place()];
    const gang = [...GANG_IDS].filter((id) => f.war.bands[id].people > 2 && !f.war.bands[id].pact).sort((a, b) => f.war.bands[b].tension - f.war.bands[a].tension)[0];
    return who === null || place === null || !gang ? null : { who, place, gang };
  },
  steps: [
    {
      seconds: 600, goal: () => 'Ve con quien lleva el envío',
      scenes: (d) => [{
        kind: 'talk', place: text(d, 'place'), who: num(d, 'who'), role: 'Lleva el envío', text: 'Menos mal. Hay tres que llevan un rato dando vueltas. ¿Te quedas?',
        replies: [
          { say: 'Ponte a cubierto. De estos me ocupo yo.', run: () => ({ go: 'next', say: '¡Ahí vienen!' }) },
          { say: 'Dales el paquete y vete.', run: () => ({ go: 'fail', say: 'Pues nada. Que se lo queden.' }) },
        ],
      }],
    },
    {
      seconds: 300, goal: () => 'Que no se lleven el envío',
      scenes: (d, f) => [{ kind: 'foes', id: 'asalto', place: text(d, 'place'), gang: gangOf(d), count: 3, comes: true, won: () => (f.war.anger(gangOf(d), 4), { go: 'next', say: 'Se han ido. Habla con quien lo lleva.' }) }],
    },
    {
      seconds: 400, goal: () => 'Recoge el envío',
      scenes: (d, f) => [{
        kind: 'talk', place: text(d, 'place'), who: num(d, 'who'), role: 'Lleva el envío', text: 'No me lo creo. Toma, es tuyo, y esto de parte de la casa.',
        replies: [{
          say: 'Cuídate.',
          run() {
            f.wallet.earn(FEE);
            const good = GOODS[1]!;
            const qty = Math.min(6, f.inventory.room(good));
            if (qty > 0) f.inventory.add(good, qty);
            return { go: 'done', say: 'Yo cambio de trabajo.' };
          },
        }],
      }],
    },
  ],
  lost: () => 'Nos han quitado el paquete. Otra vez será, o no.',
};

const DEAL = 4000;
/** Con tres zonas, una banda prefiere tratar que pelear. */
export const alianza: Mission = {
  id: 'alianza', title: 'Un trato para siempre', from: 'Número oculto', special: true, rest: 2,
  pitch: () => 'Con lo que mandas ya, hay quien prefiere tenerte de amigo. Quieren verte. Antes te pedirán una prueba.',
  reward: 'Una banda que no te atacará nunca más',
  open: ({ war }) => war.turf.rules('you').length >= 3 && GANG_IDS.some((id) => !war.bands[id].pact && war.bands[id].people > 0),
  begin(f) {
    const { war } = f;
    const sides = GANG_IDS.filter((id) => war.bands[id].people > 0 && !war.bands[id].pact).sort((a, b) => GANGS[b].talks - war.bands[b].tension / 100 - (GANGS[a].talks - war.bands[a].tension / 100));
    const [gang] = sides;
    // La prueba es contra quien peor se llevan.
    const foe = GANG_IDS.filter((id) => id !== gang && war.bands[id].people > 0 && !war.bands[id].pact).sort((a, b) => war.tieOf(gang!, a) - war.tieOf(gang!, b))[0];
    const [who, place] = [f.person(), f.place()];
    const there = place === null ? null : f.place([place]);
    return !gang || !foe || who === null || place === null || there === null ? null : { who, place, there, gang, foe };
  },
  steps: [
    {
      seconds: SHIFT_S, goal: (d) => `Habla con quien manda en ${nameOf(d)}`,
      scenes: (d) => [{
        kind: 'talk', place: text(d, 'place'), who: num(d, 'who'), role: `Manda en ${nameOf(d)}`, text: `Podemos entendernos. Pero ${GANGS[text(d, 'foe') as GangId].name} nos sobran a los dos. Quítalos de en medio en un sitio y hablamos.`,
        replies: [
          { say: 'Dime dónde.', run: () => ({ go: 'next', say: 'Te lo mando. Cuando acabes, vuelve aquí.' }) },
          { say: 'No hago recados para nadie.', run: () => ({ go: 'fail', say: 'Entonces seguimos como estábamos.' }) },
        ],
      }],
    },
    {
      seconds: SHIFT_S, goal: (d) => `Echa de allí a ${GANGS[text(d, 'foe') as GangId].name}`,
      scenes: (d, f) => [{ kind: 'foes', id: 'prueba', place: text(d, 'there'), gang: text(d, 'foe') as GangId, count: 4, won: () => (f.war.anger(text(d, 'foe') as GangId, 8), { go: 'next', say: 'Ya no queda nadie. Vuelve a cerrar el trato.' }) }],
    },
    {
      seconds: SHIFT_S, goal: (d) => `Cierra el trato con ${nameOf(d)}`,
      scenes(d, f) {
        const close = (say: string): Turn => {
          const band = f.war.bands[gangOf(d)];
          band.pact = true;
          band.tension = 0;
          return { go: 'done', say };
        };
        return [{
          kind: 'talk', place: text(d, 'place'), who: num(d, 'who'), role: `Manda en ${nameOf(d)}`, text: 'Me lo han contado. Queda lo de siempre: qué pones tú.',
          replies: [
            { say: 'Dinero, y cada uno a lo suyo.', cost: DEAL, blocked: f.wallet.balance < DEAL, run: () => (f.wallet.spend(DEAL) ? close('Trato. Por mí, como si no existieras.') : { go: 'stay', say: 'Eso no es lo que has dicho.' }) },
            {
              say: 'Calle: os dejo lo que tenga en vuestras zonas.',
              run() {
                for (const zone of Object.keys(GANGS[gangOf(d)].home)) f.war.turf.yield(zone, 'you', 100, gangOf(d));
                return close('Eso vale más que el dinero. Trato.');
              },
            },
          ],
        }];
      },
    },
  ],
  lost: () => 'El que mandaba hablar contigo ha cambiado de idea.',
};
