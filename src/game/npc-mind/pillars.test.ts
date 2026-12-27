import { describe, expect, it, vi } from 'vitest';

vi.mock('../../render/textures', async () => {
  const three = await import('three');
  return { createSurfaces: () => ({}), leafTexture: () => new three.Texture(), dataTexture: () => new three.Texture() };
});

import { PathGrid } from '../../core/path';
import { Materials } from '../../render/materials';
import { PLAYER_OUTFIT } from '../../render/outfit';
import { World } from '../../world/world';
import { PROTOTIPO } from '../../world/zones/prototipo';
import { appeal, newNeeds, newPlan } from '../agenda';
import { bondOf, lifeOf, TOWN } from '../life';
import { Crowd, type Incident, type Presence } from '../mind';
import { NpcManager, type NpcAgent } from '../npc';
import { personOf } from '../persona';
import { findPlaces } from '../places';
import { dressedIn, GARMENTS, outfitKey } from '../style';
import { fade, hearsayOf, inView, perceive, recall, record, vividness, type Deed, type Guise } from './perception';
import { bustle, dayOf, isOut, phaseAt, PHASES, pullAt, staysIn } from './schedule';
import { impressionOf, rideClassOf, styleOf, type PlayerLook } from './social';
import { calm, decide, relax, stir, temperOf, type Emotion } from './temperament';

const town = Array.from({ length: TOWN.size }, (_, i) => TOWN.first + i);

describe('Pilar 1: rutina diaria', () => {
  it('el día de cada uno está completo, sin huecos ni solapes, y es siempre el mismo', () => {
    for (const who of town) {
      const day = dayOf(who);
      expect(day.reduce((n, b) => n + b.to - b.from, 0), `${who}`).toBeCloseTo(24);
      day.slice(1).forEach((b, i) => expect(b.from).toBeCloseTo(day[i]!.to));
      const slept = day.filter((b) => b.phase === 'sleep').reduce((n, b) => n + b.to - b.from, 0);
      expect(slept, `${who} duerme`).toBeGreaterThan(4.5);
      expect(slept, `${who} duerme`).toBeLessThan(11);
      expect(day.some((b) => b.phase === 'meal'), `${who} come`).toBe(true);
    }
    expect(new Set(town.map((who) => JSON.stringify(dayOf(who)))).size).toBeGreaterThan(150);
  });

  it('trabaja quien tiene trabajo, y nadie en la jubilación', () => {
    for (const who of town) {
      const { elder, job } = personOf(who);
      const works = dayOf(who).some((b) => b.phase === 'work');
      if (elder || job === 'turista') expect(works).toBe(false);
      if (job === 'oficinista' || job === 'camarero' || job === 'estudiante') expect(works, job).toBe(true);
    }
  });

  it('entre una fase y otra se pasa poco a poco', () => {
    for (const who of town.slice(0, 60)) {
      let last = pullAt(who, 0);
      for (let hour = 0.05; hour < 24; hour += 0.05) {
        const now = pullAt(who, hour);
        expect(PHASES.reduce((n, p) => n + now[p], 0)).toBeCloseTo(1);
        for (const p of PHASES) expect(Math.abs(now[p] - last[p]), `${who} a las ${hour.toFixed(2)}`).toBeLessThan(0.35);
        last = now;
      }
    }
  });

  it('a las siete de la tarde hay más gente que a mediodía de trabajo, y de madrugada casi nadie', () => {
    expect(bustle(19, town)).toBeGreaterThan(bustle(11, town));
    expect(bustle(4, town)).toBeLessThan(0.05);
    expect(town.filter((who) => isOut(who, 1)).length).toBeGreaterThan(0);
  });

  it('la obligación manda en su hora y no existe fuera de ella', () => {
    const who = town.find((n) => personOf(n).job === 'oficinista' && !personOf(n).owl)!;
    const needs = newNeeds(() => 0.5);
    const { nature } = lifeOf(who);
    const at = (id: 'trabajo' | 'comer' | 'quedada', hour: number): number => appeal(id, who, nature, needs, 0, pullAt(who, hour));
    expect(at('trabajo', 11)).toBeGreaterThan(at('comer', 11));
    expect(at('trabajo', 20)).toBe(0);
    const lunch = dayOf(who).find((b) => b.phase === 'meal')!;
    expect(at('comer', (lunch.from + lunch.to) / 2)).toBeGreaterThan(at('comer', 11));
  });
});

const day = { raining: false, dark: 0 };
const plain: Guise = { clothes: 'a', text: 'camisa de lino', ride: null };
const deed = (over: Partial<Deed> = {}): Deed => ({ kind: 'assault', at: 0, x: 0, z: 0, times: 1, sure: 0.9, guise: plain, how: 'seen', reported: false, ...over });

describe('Pilar 2: percepción y memoria', () => {
  it('un disparo se oye tras una esquina; un arma en la mano hay que verla, y de frente', () => {
    const me = { x: 0, z: 0, facing: 0 };
    expect(perceive({ kind: 'shot', x: 0, z: 18 }, me, () => false, day)?.how).toBe('heard');
    expect(perceive({ kind: 'shot', x: 0, z: 18 }, me, () => true, day)?.how).toBe('seen');
    expect(perceive({ kind: 'shot', x: 0, z: 60 }, me, () => true, day)).toBeNull();
    expect(perceive({ kind: 'weapon', x: 0, z: 7 }, me, () => true, day)?.how).toBe('seen');
    expect(perceive({ kind: 'weapon', x: 0, z: -7 }, me, () => true, day)).toBeNull();
    expect(perceive({ kind: 'weapon', x: 0, z: 7 }, me, () => false, day)).toBeNull();
    expect(inView(me, { x: 0, z: -2 })).toBe(true);
  });

  it('de noche, con lluvia, durmiendo o con el móvil se entera de menos', () => {
    const me = { x: 0, z: 0, facing: 0 };
    const clear = (): boolean => true;
    expect(perceive({ kind: 'weapon', x: 0, z: 8 }, me, clear, { raining: false, dark: 1 })).toBeNull();
    expect(perceive({ kind: 'weapon', x: 0, z: 8 }, { ...me, busy: true }, clear, day)).toBeNull();
    expect(perceive({ kind: 'shot', x: 0, z: 23 }, me, () => false, { raining: true, dark: 0 })).toBeNull();
    expect(perceive({ kind: 'shot', x: 0, z: 18 }, { ...me, asleep: true }, clear, day)).toBeNull();
    expect(perceive({ kind: 'shot', x: 0, z: 8 }, { ...me, asleep: true }, clear, day)?.how).toBe('heard');
  });

  it('lo grave se recuerda mucho más que una tontería', () => {
    const [bad, silly] = [deed({ kind: 'homicide' }), deed({ kind: 'brandish' })];
    expect(vividness(bad, 600)).toBeGreaterThan(0.5);
    expect(vividness(silly, 600)).toBeLessThan(vividness(bad, 600) / 2);
    expect(fade([bad, silly], 1800).map((d) => d.kind)).toEqual(['homicide']);
  });

  it('cambiándose de ropa no lo conocen de lejos; de cerca, o quien lo sufrió, sí', () => {
    const now: Guise = { clothes: 'b', text: 'chaqueta roja', ride: null };
    const sure = (list: Deed[], guise: Guise, dist: number): number => recall(list, guise, dist, 10)?.sure ?? 0;
    expect(sure([deed()], plain, 12)).toBeGreaterThan(0.7);
    expect(sure([deed()], now, 12)).toBeLessThan(0.1);
    expect(sure([deed()], now, 1.5)).toBeGreaterThan(0.4);
    expect(sure([deed({ how: 'suffered' })], now, 12)).toBeGreaterThan(0.7);
    // A quien solo se lo han contado no le suena la cara.
    expect(sure([deed({ how: 'told' })], now, 1)).toBe(0);
  });

  it('repetir refuerza el recuerdo, y contarlo lo gasta', () => {
    const list: Deed[] = [];
    for (let at = 0; at < 4; at += 1) record(list, deed({ at, sure: 0.6 }));
    expect(list).toHaveLength(1);
    expect(list[0]!.times).toBe(4);
    expect(list[0]!.sure).toBeGreaterThan(0.8);
    const told = hearsayOf(list, 4)!;
    expect(told.how).toBe('told');
    expect(told.sure).toBeLessThan(list[0]!.sure);
    for (const kind of ['theft', 'brandish', 'threat', 'run_over', 'homicide', 'robbery'] as const) record(list, deed({ kind, at: 5 }));
    expect(list).toHaveLength(5);
    expect(list.some((d) => d.kind === 'homicide')).toBe(true);
    expect(list.some((d) => d.kind === 'brandish')).toBe(false);
  });
});

describe('Pilar 3: personalidad y estado emocional', () => {
  const type = (brave: number, temper: number, curious: number) => ({ brave, temper, curious });
  const react = (t: ReturnType<typeof type>, kind: 'fight' | 'weapon' | 'shot' | 'body' | 'crash', dist: number, e: Emotion = calm(), loud = 0.1) =>
    decide(temperOf(t, e), { kind, percept: { how: 'seen', clarity: 0.8, dist }, loud, luck: 0.5 });

  it('ante la misma pelea, cada carácter hace una cosa', () => {
    expect(react(type(0.9, 0.8, 0.2), 'fight', 6)).toBe('confront');
    expect(react(type(0.4, 0.3, 0.95), 'fight', 9)).toBe('film');
    expect(react(type(0.2, 0.2, 0.2), 'fight', 6)).toBe('flee');
    expect(react(type(0.15, 0.2, 0.2), 'fight', 6, calm(), 0.95)).toBe('scream');
    expect(react(type(0.7, 0.2, 0.2), 'body', 5)).toBe('help');
    expect(react(type(0.3, 0.2, 0.2), 'weapon', 6)).toBe('avoid');
    expect(react(type(0.3, 0.2, 0.2), 'crash', 12)).toBe('ignore');
    expect(react(type(0.3, 0.2, 0.9), 'crash', 12)).not.toBe('ignore');
  });

  it('la misma persona responde distinto según lo que lleve encima', () => {
    const t = type(0.7, 0.55, 0.3);
    expect(react(t, 'fight', 6, { stress: 0, anger: 0.5, thrill: 0 })).toBe('confront');
    expect(react(t, 'fight', 6, { stress: 0.8, anger: 0, thrill: 0 })).not.toBe('confront');
    expect(temperOf(t, calm(), 3).courage).toBeGreaterThan(temperOf(t, calm()).courage);
  });

  it('el susto sube de golpe, baja solo y a los nerviosos les dura más', () => {
    const [cool, edgy] = [calm(), calm()];
    for (const e of [cool, edgy]) stir(e, { stress: 0.8, anger: 5 });
    expect(edgy.anger).toBe(1);
    relax(cool, { brave: 0.9, temper: 0.2 }, 30);
    relax(edgy, { brave: 0.1, temper: 0.2 }, 30);
    expect(cool.stress).toBeLessThan(edgy.stress);
    relax(edgy, { brave: 0.1, temper: 0.2 }, 600);
    expect(edgy.stress).toBeLessThan(0.01);
  });
});

const world = new World(new Materials(), PROTOTIPO);
world.updateChunks(0, 14);
const grid = new PathGrid(world, PROTOTIPO.bounds);
const places = findPlaces(PROTOTIPO, world, grid, { x: 0, z: 14 });
const DT = 1 / 30;
const look = (over: Partial<PlayerLook> = {}): PlayerLook => ({ ...plain, style: 'normal', rideClass: null, ...over });

function street(hour = 18.8, seed = 5) {
  const npcs = new NpcManager();
  const reports: Incident[][] = [];
  const crowd = new Crowd(npcs, grid, { sees: () => true, punch() {}, calling() {}, reported: (list) => { reports.push([...list]); } }, seed);
  const p: Presence = { x: 25, z: 60, floor: 0, speed: 0, weapon: 'none', aiming: false, dirX: 0, dirZ: 1, inCar: false, alive: true, hour, look: look() };
  crowd.setPlaces(places);
  crowd.populate(PROTOTIPO.population, { ...p, x: 0, z: 14 });
  const run = (seconds: number, each?: () => void): void => {
    for (let t = 0; t < seconds; t += DT) {
      crowd.update(DT, p);
      npcs.update(DT, world, p.x, p.z);
      each?.();
    }
  };
  const folk = npcs.agents.filter((a) => a.resident && !crowd.mind(a).person.service && !a.car);
  /** Deja en la calle solo a estos, quietos y con un carácter dado. */
  const only = (...cast: [number, number, object][]): NpcAgent[] => {
    const picked = folk.slice(0, cast.length);
    for (const a of npcs.agents) if (!picked.includes(a)) Object.assign(a, { active: false, away: true });
    picked.forEach((a, i) => {
      const [x, z, traits] = cast[i]!;
      crowd.stage(a, x, z, 0, undefined, { brave: 0.3, temper: 0.2, curious: 0.2, chatty: 0.1, jogger: false, elder: false, owl: false, ...traits }, 999);
      const m = crowd.mind(a);
      Object.assign(m, { friend: null, judged: '' });
      m.posing = undefined;
    });
    return picked;
  };
  return { npcs, crowd, p, run, folk, only, reports };
}

describe('En la calle', () => {
  it('quien vio un delito lo reconoce más tarde y llama; con otra ropa, desde lejos, no', () => {
    for (const changed of [false, true]) {
      const { crowd, p, run, only, reports } = street();
      const [a] = only([0, 14, {}]) as [NpcAgent];
      Object.assign(p, { x: 0, z: 20 });
      crowd.update(DT, p);
      expect(crowd.observe('robbery', p.x, p.z, 14)).toHaveLength(1);
      const m = crowd.mind(a);
      expect(m.deeds).toHaveLength(1);
      // Se va y vuelve al rato, sin que nadie hubiera llamado.
      Object.assign(p, { x: 60, z: 60 });
      run(20);
      crowd.stage(a, 0, 14, 0, undefined, {}, 999);
      Object.assign(m, { posing: undefined, heading: 0, wary: 0 });
      Object.assign(p, { x: 0, z: 25, ...(changed ? { look: look({ clothes: 'z' }) } : {}) });
      run(1);
      expect(m.wary > 30, changed ? 'cambiado' : 'igual').toBe(!changed);
      run(14);
      expect(reports.length > 0, changed ? 'cambiado' : 'igual').toBe(!changed);
    }
  });

  it('lo visto pasa de boca en boca', () => {
    const { crowd, p, only } = street();
    const [a, b] = only([0, 14, {}], [1, 14, {}]) as [NpcAgent, NpcAgent];
    crowd.update(DT, p);
    record(crowd.mind(a).deeds, deed({ kind: 'robbery', at: 0 }));
    (crowd as unknown as { gossip(g: unknown[]): void }).gossip([crowd.mind(a), crowd.mind(b)]);
    expect(crowd.mind(b).deeds[0]).toMatchObject({ kind: 'robbery', how: 'told' });
    expect(crowd.mind(a).deeds[0]!.how).toBe('seen');
  });

  it('un grito pone sobre aviso a quien no vio nada, y un choque hace volver la cabeza', () => {
    const { crowd, only } = street();
    const [loud, near] = only([0, 14, { brave: 0.05, chatty: 1 }], [0, 26, { curious: 0.9, brave: 0.6 }]) as [NpcAgent, NpcAgent];
    crowd.violence(0, 10);
    expect(crowd.mind(loud).act).toBe('scream');
    expect(crowd.mind(near).act).toBe('watch');
    expect(crowd.mind(near).emotion.stress).toBeGreaterThan(0);
    const other = street();
    const [c] = other.only([0, 14, {}]) as [NpcAgent];
    other.crowd.sense({ kind: 'crash', x: 6, z: 20 });
    expect(other.crowd.mind(c).act).toBe('idle');
    expect(c.look).toEqual({ x: 6, z: 20 });
  });

  it('tras un susto se juntan en la acera a comentarlo, hablan por turnos y se van', () => {
    const { crowd, run, only } = street();
    only([-2, 14, {}], [0, 15, {}], [2, 14, {}], [1, 12, {}]);
    crowd.sense({ kind: 'crash', x: 4, z: 22 });
    const said = new Set<string>();
    let most = 0;
    let gone = false;
    run(90, () => {
      const circle = crowd.parties.find((q) => q.def.kind === 'corrillo');
      if (!circle) { gone = most > 0; return; }
      const here = circle.members.filter((m) => m?.landed);
      most = Math.max(most, here.length);
      if (here.length > 2) for (const m of here) if (m!.self.say) said.add(m!.self.say.text);
    });
    expect(most).toBeGreaterThanOrEqual(3);
    expect(said.size).toBeGreaterThan(2);
    expect(gone).toBe(true);
  }, 20000);

  it('un coche de lujo parado junta mirones, y al irse se deshacen', () => {
    const { crowd, p, run, only } = street();
    const s = places.strolls.filter((o) => !grid.blocked(o)).sort((a, b) => Math.hypot(a.x, a.z - 14) - Math.hypot(b.x, b.z - 14))[0]!;
    only([s.x - 5, s.z, { curious: 0.9 }], [s.x + 5, s.z, { curious: 0.9 }], [s.x, s.z + 6, { curious: 0.8 }]);
    Object.assign(p, { x: s.x, z: s.z - 3, inCar: true, look: look({ ride: 'uno', rideClass: 'lujo' }) });
    let most = 0;
    run(12, () => { most = Math.max(most, crowd.parties.find((q) => q.def.kind === 'mirones')?.size ?? 0); });
    expect(most).toBeGreaterThanOrEqual(2);
    Object.assign(p, { x: 60, z: 60 });
    run(8);
    expect(crowd.parties.some((q) => q.def.kind === 'mirones')).toBe(false);
  });

  it('al llegar su hora va al trabajo, y otro que está libre ocupa su sitio en la calle', () => {
    const { crowd, p, npcs, folk } = street(11);
    const m = crowd.mind(folk[0]!);
    const who = town.find((n) => personOf(n).job === 'oficinista' && !folk.some((a) => a.who === n))!;
    Object.assign(m, { person: personOf(who), traits: { ...m.traits, owl: false }, life: lifeOf(who), friend: null, plan: newPlan('trabajo') });
    m.self.who = who;
    m.phase = phaseAt(who, 11);
    expect(m.phase).toBe('work');
    for (const a of folk) Object.assign(crowd.mind(a), { phase: 'work' }, { indoors: 1e9 }) && Object.assign(a, { away: true });
    crowd.populate(PROTOTIPO.population, { ...p, x: 0, z: 14 }, 1);
    const out = npcs.agents.filter((a) => a.resident && !a.away && !crowd.mind(a).person.service && !a.car);
    expect(out.length).toBe(1);
    expect(staysIn(crowd.mind(out[0]!).phase)).toBe(false);
  });
});

describe('Pilar 4: interacción social', () => {
  it('se lee la ropa y el coche', () => {
    const wear = (id: string) => dressedIn(PLAYER_OUTFIT, GARMENTS.find((g) => g.id === id)!.slot, GARMENTS.find((g) => g.id === id)!);
    expect(styleOf(wear('chaqueta-crema'))).toBe('elegante');
    expect(styleOf(wear('cazadora-cuero'))).toBe('cuero');
    expect(styleOf(wear('camuflaje'))).toBe('camuflaje');
    expect(styleOf(wear('chaqueta-roja'))).toBe('chillon');
    expect(styleOf(dressedIn(wear('gorra'), 'eyes', GARMENTS.find((g) => g.id === 'gafas-sol')!))).toBe('tapado');
    expect(outfitKey(wear('chaqueta-roja'))).not.toBe(outfitKey(PLAYER_OUTFIT));
    expect(rideClassOf('hypercar')).toBe('lujo');
    expect(rideClassOf('hypercar', 20)).toBe('destrozado');
    expect(rideClassOf('patrol')).toBe('policia');
  });

  it('cada temperamento opina a su manera, y de lo corriente no opina nadie', () => {
    const by = { curiosity: 0.8, courage: 0.5, elder: false, young: false };
    expect(impressionOf(look(), { ...by, nature: 'cotilla' }, 0.5)).toBeNull();
    const fancy = look({ rideClass: 'lujo', ride: 'x' });
    expect(impressionOf(fancy, { ...by, nature: 'alegre' }, 0.5)).toMatchObject({ view: 'admire', photo: true });
    expect(impressionOf(fancy, { ...by, nature: 'grunon' }, 0.5)?.view).toBe('mock');
    expect(impressionOf(look({ style: 'tapado' }), { ...by, nature: 'nervioso' }, 0.5)?.view).toBe('wary');
  });

  it('en la ciudad hay grupos de amigos de sobra para formar corrillos', () => {
    const friends = town.slice(0, 80).filter((a) => town.filter((b) => ['amigos', 'familia', 'pareja', 'vecinos'].includes(bondOf(a, b) ?? '')).length >= 3);
    expect(friends.length).toBeGreaterThan(70);
  });
});
