import { describe, expect, it } from 'vitest';
import { CAR_BAYS, CHAPEL, CUT, Story, THANKS, WORKSHOP, type Ending, type StoryNow } from './story';

function play(ending: Ending | null = null) {
  const log = { texts: [] as string[], cash: 0, alarms: 0, parked: 0, released: 0, cast: [] as readonly string[], saved: null as Ending | null, goal: '', good: null as boolean | null };
  const story = new Story({
    text: (from) => log.texts.push(from), ring() {}, guide: (_, name) => { log.goal = name; }, unguide: () => { log.goal = ''; }, park: () => { log.parked += 1; now.car = { ...CAR_BAYS[0]!, speed: 0, health: 100, wrecked: false }; },
    release: () => { log.released += 1; now.car = null; now.driving = false; }, alarm: () => { log.alarms += 1; now.wanted = 2; }, pay: (cash) => { log.cash += cash; }, heal() {},
    banner: (_, __, good) => { log.good = good; }, note() {}, cast: (ids) => { log.cast = ids; }, save: (e) => { log.saved = e; },
  }, ending);
  const now: StoryNow = { me: { x: 0, z: 0 }, alive: true, wanted: 0, car: null, driving: false };
  const run = (seconds: number): void => { for (let t = 0; t < seconds; t += 0.1) story.update(0.1, now); };
  /** Hasta el volante, con la policía ya despistada y Rosario al teléfono. */
  const ride = (): void => {
    run(72);
    story.accept();
    now.driving = true;
    run(7);
    now.wanted = 0;
    run(12);
  };
  const talk = (id: string, ...picks: number[]): void => {
    const stage = { act() {} } as never;
    let page = story.people.find((p) => p.id === id)!.talk(stage, 0);
    for (const pick of picks) {
      const next = page.replies[pick]!.then(stage);
      if (next && typeof next !== 'string') page = next;
    }
  };
  return { story, log, now, run, ride, talk };
}

describe('el encargo de Casimiro', () => {
  it('cita al jugador, y al aceptar aparca el coche y lo marca', () => {
    const { story, log, run, talk } = play();
    run(60);
    expect(story.label).toBeNull();
    run(12);
    expect(story.step).toBe('called');
    expect(log.cast).toEqual(['casimiro']);
    talk('casimiro', 0, 0);
    expect(story.step).toBe('take');
    expect(log.parked).toBe(1);
    run(0.2);
    expect(story.spots).toHaveLength(1);
  });

  it('no llama con la policía detrás, ni si ya está hecho', () => {
    const { story, now, run } = play();
    now.wanted = 1;
    run(200);
    expect(story.step).toBe('idle');
    const old = play('rosario');
    old.run(200);
    expect(old.story.step).toBe('idle');
    expect(old.story.open).toBe(false);
    expect(old.story.cut).toBe(CUT.rosario);
  });

  it('en el taller paga según cómo llegue, y con la policía detrás no abre', () => {
    const { story, log, now, ride } = play();
    ride();
    expect(log.alarms).toBe(1);
    expect(story.card).not.toBeNull();
    story.answer(1);
    Object.assign(now.car!, { ...WORKSHOP, health: 50 });
    now.wanted = 1;
    story.update(0.1, now);
    story.workshop();
    expect(log.cash).toBe(0);
    now.wanted = 0;
    story.update(0.1, now);
    story.workshop();
    expect(log.cash).toBe(1200);
    expect(log.saved).toBe('casimiro');
    expect(log.released).toBe(1);
    expect(log.goal).toBe('');
    expect(story.label).toBeNull();
  });

  it('se puede devolver a su dueña, aunque no se le coja el teléfono', () => {
    const { story, log, now, run, ride, talk } = play();
    ride();
    run(20);
    expect(story.card).toBeNull();
    expect(log.texts.at(-1)).toContain('Rosario');
    talk('rosario', 0);
    expect(log.cash).toBe(0);
    Object.assign(now.car!, { ...CHAPEL, speed: 6 });
    run(0.2);
    expect(story.step).toBe('drive');
    now.car!.speed = 0;
    run(0.2);
    expect(story.step).toBe('hand');
    talk('rosario', 0);
    expect(log.cash).toBe(THANKS);
    expect(log.saved).toBe('rosario');
    // Y no se puede cobrar dos veces.
    story.giveBack();
    expect(log.cash).toBe(THANKS);
  });

  it('si el coche revienta se pierde, y se puede volver a pedir', () => {
    const { story, log, now, run, ride } = play();
    ride();
    now.car!.wrecked = true;
    run(8);
    expect(log.good).toBe(false);
    expect(log.saved).toBeNull();
    expect(story.open).toBe(true);
    run(200);
    expect(story.step).toBe('idle');
    story.summon();
    expect(story.step).toBe('called');
    story.accept();
    expect(log.parked).toBe(2);
  });
});
