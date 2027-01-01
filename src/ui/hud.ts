import { h, keycap, put } from './dom';

export interface Prompt {
  key: string;
  text: string;
  /** Se ve en rojo: es delito. */
  crime?: boolean;
}

export interface HudState {
  health: number;
  money: number;
  stars: number;
  /** La policía lo tiene a la vista. */
  spotted: boolean;
  /** A quién buscan o cómo va la huida; `null` si lo están viendo. */
  hunt: { text: string; left: number; safe: boolean } | null;
  hour: string;
  weapon: { name: string; note: string; image: string; clip: number | null; reserve: number; reloading: boolean; illegal: boolean } | null;
  car: { name: string; kmh: number; health: number } | null;
  prompts: readonly Prompt[];
}

const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.4l-6.1 3.4 1.4-6.8L2.2 9.3l6.9-.8z"/></svg>';
const STARS = 5;

/** Lo que se ve siempre: vida, dinero, búsqueda, arma y qué se puede hacer aquí. */
export class Hud {
  readonly root: HTMLElement;
  private readonly clock = h('span.hud-clock');
  private readonly money = h('span.hud-money');
  private readonly gain = h('span.hud-gain');
  private readonly stars = h('div.hud-stars');
  private readonly huntText = h('span');
  private readonly huntBar = h('i');
  private readonly hunt = h('div.hud-hunt', {}, this.huntText, h('div.hud-life', {}, this.huntBar));
  private readonly weapon = h('div.hud-weapon');
  private readonly picture = h('img', { alt: '' });
  private readonly weaponName = h('b');
  private readonly weaponNote = h('small');
  private readonly clip = h('span.hud-clip');
  private readonly bar = h('i');
  private readonly life = h('div.hud-life', {}, this.bar);
  private readonly car = h('div.hud-car');
  private readonly speed = h('b');
  private readonly carName = h('small');
  private readonly carBar = h('i');
  private readonly prompts = h('div.hud-prompts');
  private readonly notes = h('div.hud-notes');
  private readonly till = h('div.hud-till');
  private readonly tillBar = h('i');
  private readonly tillText = h('span');
  private readonly chore = h('div.hud-task');
  private readonly choreText = h('span');
  private readonly choreBar = h('i');
  private lastPrompts = '';
  private lastMoney: number | null = null;
  private gainTimer = 0;
  private gained = 0;

  /** `corner` va encima de la vida: el minimapa. */
  constructor(corner: HTMLElement | null = null) {
    this.stars.innerHTML = STAR.repeat(STARS);
    this.weapon.append(this.picture, h('div', {}, this.weaponName, this.weaponNote), this.clip);
    this.car.append(h('div', {}, this.speed, h('span', {}, 'km/h')), this.carName, h('div.hud-life', {}, this.carBar));
    this.till.append(this.tillText, h('div.hud-life', {}, this.tillBar));
    this.till.hidden = true;
    this.chore.append(this.choreText, h('div.hud-life', {}, this.choreBar));
    this.chore.hidden = true;
    this.root = h('div.hud', {},
      h('div.hud-top', {}, h('div.hud-line', {}, this.clock, this.money), this.gain, this.stars, this.hunt, this.weapon),
      this.notes, this.till, this.chore,
      h('div.hud-low', {}, corner, this.life, this.car), this.prompts);
  }

  /** Cartel grande al acabar un encargo. */
  banner(title: string, text: string, good: boolean): void {
    const card = h(good ? 'div.hud-banner' : 'div.hud-banner.bad', { role: 'status' }, h('b', {}, title), h('span', {}, text));
    this.root.append(card);
    window.setTimeout(() => card.classList.add('gone'), 5200);
    window.setTimeout(() => card.remove(), 5900);
  }

  /** Encargo en marcha y el tiempo que queda, de 1 a 0; negativo si no hay prisa. */
  task(text: string | null, left = 0): void {
    this.chore.hidden = text === null;
    if (text === null) return;
    put(this.choreText, text);
    this.choreBar.parentElement!.hidden = left < 0;
    this.choreBar.style.width = `${Math.round(left * 100)}%`;
    this.chore.classList.toggle('late', left >= 0 && left < 0.25);
  }

  update(s: HudState): void {
    put(this.clock, s.hour);
    put(this.money, `${s.money.toLocaleString('es-ES')} €`);
    if (this.lastMoney !== null && s.money !== this.lastMoney) this.showGain(s.money - this.lastMoney);
    this.lastMoney = s.money;
    this.stars.classList.toggle('on', s.stars > 0);
    this.stars.classList.toggle('lost', s.stars > 0 && !s.spotted);
    [...this.stars.children].forEach((star, i) => star.classList.toggle('lit', i < s.stars));
    this.hunt.hidden = s.hunt === null;
    if (s.hunt) {
      put(this.huntText, s.hunt.text);
      this.huntBar.style.width = `${Math.round(s.hunt.left * 100)}%`;
      this.hunt.classList.toggle('safe', s.hunt.safe);
    }
    this.bar.style.width = `${Math.max(0, Math.min(100, s.health))}%`;
    this.life.classList.toggle('low', s.health < 35);
    this.life.setAttribute('aria-label', `Vida ${Math.ceil(s.health)} de 100`);

    this.weapon.hidden = s.weapon === null;
    if (s.weapon) {
      if (this.picture.getAttribute('src') !== s.weapon.image) this.picture.setAttribute('src', s.weapon.image);
      // Al seguir una partida se lleva el arma puesta antes de que esté su retrato.
      this.picture.style.visibility = s.weapon.image ? '' : 'hidden';
      put(this.weaponName, s.weapon.name);
      put(this.weaponNote, s.weapon.note);
      this.weaponNote.classList.toggle('bad', s.weapon.illegal);
      this.clip.hidden = s.weapon.clip === null;
      this.clip.classList.toggle('low', s.weapon.clip === 0);
      this.clip.classList.toggle('busy', s.weapon.reloading);
      const text = `${s.weapon.clip}/${s.weapon.reserve}`;
      if (this.clip.dataset.text !== text) {
        this.clip.dataset.text = text;
        this.clip.replaceChildren(h('b', {}, `${s.weapon.clip}`), ` / ${s.weapon.reserve}`);
      }
    }
    this.car.hidden = s.car === null;
    if (s.car) {
      put(this.speed, `${Math.round(s.car.kmh)}`);
      put(this.carName, s.car.name);
      this.carBar.style.width = `${Math.max(0, s.car.health)}%`;
    }
    const prompts = JSON.stringify(s.prompts);
    if (prompts === this.lastPrompts) return;
    this.lastPrompts = prompts;
    this.prompts.replaceChildren(...s.prompts.map((p) => h(p.crime ? 'div.hud-prompt.crime' : 'div.hud-prompt', {}, keycap(p.key), p.text)));
  }

  private showGain(change: number): void {
    this.gained = this.gain.classList.contains('show') ? this.gained + change : change;
    if (this.gained === 0) return;
    this.gain.textContent = `${this.gained > 0 ? '+' : '−'}${Math.abs(this.gained).toLocaleString('es-ES')} €`;
    this.gain.classList.toggle('minus', this.gained < 0);
    this.gain.classList.add('show');
    window.clearTimeout(this.gainTimer);
    this.gainTimer = window.setTimeout(() => this.gain.classList.remove('show'), 1800);
  }

  /** Aviso que se apila y se va solo. */
  note(text: string, holdMs: number): void {
    const last = this.notes.lastElementChild;
    if (last?.textContent === text) last.remove();
    while (this.notes.children.length > 3) this.notes.firstElementChild!.remove();
    const note = h('div.hud-note', {}, text);
    this.notes.append(note);
    window.setTimeout(() => {
      note.classList.add('gone');
      window.setTimeout(() => note.remove(), 350);
    }, holdMs);
  }

  /** Progreso del atraco a una caja; `null` lo quita. */
  heist(part: number | null, cash = 0): void {
    this.till.hidden = part === null;
    if (part === null) return;
    put(this.tillText, `Vaciando la caja · ${Math.round(cash)} €`);
    this.tillBar.style.width = `${Math.min(100, part * 100)}%`;
  }
}
