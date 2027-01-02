import { inFrame, inMap, bonesOf, lieDown, mirrored, Passage, sitDown, SOAKING, standing, WASHING, type Bones, type Stance } from '../core/repose';
import { Undress } from '../core/undress';
import type { Spot } from '../world/estates/villa';

/** Lo que se hace con el cuerpo en un mueble. */
export type RestKind = 'sofa' | 'seat' | 'bed' | 'shower' | 'bath';

/** El cuerpo, colocado por la cadera en el mapa. */
export interface Placed {
  x: number;
  y: number;
  z: number;
  yaw: number;
  lean: number;
  bones: Bones;
}

export interface ReposeGame {
  body: {
    readonly position: { x: number; y: number; z: number };
    readonly facingX: number;
    readonly facingZ: number;
    blend(seconds: number): void;
    settle(at: Placed, dt: number): void;
    rise(): void;
  };
  /** Un paso hacia ahí, con sus paredes. */
  stroll(dx: number, dz: number, dt: number): void;
  /** Se está tocando el movimiento. */
  moving(): boolean;
  /** Tirado, herido o detenido. */
  down(): boolean;
  hunted(): boolean;
  /** La mirada a ras de suelo, hacia ahí. */
  gaze(face: number, dt: number): void;
  tv(at: Spot | null): void;
  zap(): string;
  /** La ropa que lleva, prenda a prenda, para quitársela antes del agua y ponérsela después. */
  clothes?: {
    /** Lo que se va a quitar, en orden. */
    layers(): readonly string[];
    /** Lo deja con las `off` primeras quitadas; con 0, vestido como estaba. */
    wear(off: number): void;
  };
  /** El agua, en la ducha o en la bañera, o nada. */
  bath(at: Spot | null): void;
  hour(): number;
  /** Pasan las horas. */
  sleep(hours: number): void;
  note(text: string): void;
}

type Stage = 'walk' | 'in' | 'stay' | 'out' | 'strip' | 'dress' | 'shut' | 'wash' | 'dry' | 'doze' | 'wake';
interface Rest {
  kind: RestKind;
  spot: Spot;
  floorY: number;
  screen: Spot | null;
  stage: Stage;
  t: number;
  way: Passage | null;
  undress: Undress | null;
  /** Prendas quitadas. */
  off: number;
  /** Ha soltado la tecla de moverse desde que empezó a vestirse: si la vuelve a tocar, tiene prisa. */
  eased: boolean;
}

const WALK_S = 2;
const NEAR_M = 0.22;
/** Vestirse se hace más deprisa que desnudarse. */
const DRESS_RATE = 1.9;
/** Se hace sin ropa, y se pasa al agua y se vuelve a oscuras. */
const washes = (kind: RestKind): boolean => kind === 'shower' || kind === 'bath';
/** Oscuridad al entrar y salir de la ducha o la bañera, y al dormirse. */
const SHUT_S = 0.4;
const DOZE_S = 1.1;
const ASLEEP_S = 0.7;
const HOURS = [8, 2, 4, 6, 10] as const;

const clock = (hour: number): string => {
  const minutes = Math.round((((hour % 24) + 24) % 24) * 60) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

/** Sentarse, tumbarse, ducharse y bañarse. Moverse lo deja siempre, esté como esté. */
export class Repose {
  private rest: Rest | null = null;
  private t = 0;
  private pick = 0;
  /** Cuánto se ha ido la imagen a negro. */
  dark = 0;
  /** La cadera, para que la siga la cámara. */
  readonly focus = { x: 0, z: 0 };

  constructor(private readonly game: ReposeGame) {}

  get busy(): boolean {
    return this.rest !== null;
  }

  /** Ya no está en su sitio de pie. */
  get settled(): boolean {
    return this.rest !== null && this.rest.stage !== 'walk';
  }

  /** Está a medio vestir o sin ropa: la imagen lo tapa. */
  get bare(): boolean {
    return this.rest?.undress != null;
  }

  begin(kind: RestKind, spot: Spot, screen: Spot | null = null): void {
    if (this.rest) return;
    this.rest = { kind, spot, floorY: this.game.body.position.y, screen, stage: 'walk', t: 0, way: null, undress: null, off: 0, eased: false };
  }

  /** Las posturas de ese mueble, empezando por estar de pie a su lado. */
  private keys({ kind, spot, floorY }: Rest): readonly Stance[] {
    if (kind === 'sofa' || kind === 'seat') return sitDown(spot.at.y - floorY);
    if (kind === 'bed') {
      const { s } = inFrame(spot.at, spot.face, spot.stand.x, spot.stand.z);
      const keys = lieDown(spot.at.y - floorY, Math.abs(s) - 0.38);
      return s > 0 ? keys.map(mirrored) : keys;
    }
    return [standing(0, 0, 0)];
  }

  prompts(): { use?: string; grab?: string; move?: string } {
    const { rest } = this;
    if (!rest) return {};
    if (rest.stage === 'wash') return { move: rest.kind === 'bath' ? 'Salir de la bañera' : 'Salir de la ducha' };
    if (rest.stage !== 'stay') return {};
    if (rest.kind === 'sofa') return { use: 'Cambiar de canal', move: 'Levantarte' };
    if (rest.kind === 'seat') return { move: 'Levantarte' };
    return { use: `Dormir ${this.hours} horas, hasta las ${clock(this.game.hour() + this.hours)}`, grab: 'Otras horas', move: 'Levantarte' };
  }

  private get hours(): number {
    return HOURS[this.pick]!;
  }

  /** La tecla de usar, ya en su sitio. */
  use(): void {
    const { rest, game } = this;
    if (rest?.stage !== 'stay' || rest.kind === 'seat') return;
    if (rest.kind === 'sofa') game.note(game.zap());
    else if (game.hunted()) game.note('Con la policía detrás no hay quien duerma.');
    else this.to('doze');
  }

  other(): void {
    if (this.rest?.stage === 'stay' && this.rest.kind === 'bed') this.pick = (this.pick + 1) % HOURS.length;
  }

  private to(stage: Stage): void {
    this.rest!.stage = stage;
    this.rest!.t = 0;
  }

  /** Lo corta en seco: lo han tirado, detenido o llevado a otro sitio. */
  drop(): void {
    const { rest, game } = this;
    if (!rest) return;
    this.rest = null;
    this.dark = 0;
    if (rest.kind === 'sofa') game.tv(null);
    if (rest.stage === 'wash' || rest.stage === 'dry') game.bath(null);
    this.wear(rest, 0);
    if (rest.stage !== 'walk') game.body.rise();
  }

  update(dt: number): void {
    const { rest, game } = this;
    if (!rest) {
      this.dark = Math.max(0, this.dark - dt / SHUT_S);
      return;
    }
    if (game.down()) {
      this.drop();
      return;
    }
    rest.t += dt;
    this.t += dt;
    const quit = game.moving();
    if (rest.stage === 'walk') {
      this.approach(rest, quit, dt);
      return;
    }
    if (washes(rest.kind)) this.wash(rest, quit, dt);
    else this.lounge(rest, quit, dt);
    if (this.rest) this.place(rest, dt);
  }

  private approach(rest: Rest, quit: boolean, dt: number): void {
    const { game } = this;
    if (quit) {
      this.rest = null;
      return;
    }
    const { position } = game.body;
    const first = this.keys(rest)[0]!;
    const goal = washes(rest.kind) ? rest.spot.stand : inMap(rest.spot.at, rest.spot.face, first.f, first.s);
    const [dx, dz] = [goal.x - position.x, goal.z - position.z];
    const far = Math.hypot(dx, dz);
    if (far > NEAR_M && rest.t < WALK_S) {
      game.stroll(dx / far, dz / far, dt);
      return;
    }
    if (far > 0.8) {
      this.rest = null;
      game.note('Desde aquí no se llega.');
      return;
    }
    // Arranca de donde está y de como mira: sin saltos.
    const from = inFrame(rest.spot.at, rest.spot.face, position.x, position.z);
    const ahead = inFrame({ x: 0, z: 0 }, rest.spot.face, game.body.facingX, game.body.facingZ);
    const turned = Math.atan2(-ahead.s, ahead.f);
    const aim = washes(rest.kind) ? turned : first.turn;
    const keys = washes(rest.kind) ? [standing(from.f, from.s, turned), standing(from.f, from.s, turned)] : [standing(from.f, from.s, aim + Math.atan2(Math.sin(turned - aim), Math.cos(turned - aim))), ...this.keys(rest)];
    rest.way = new Passage(keys);
    game.body.blend(0.25);
    if (washes(rest.kind) && game.clothes) {
      rest.undress = new Undress(game.clothes.layers(), from.f, from.s, turned);
      rest.way = rest.undress.way;
    }
    this.to(rest.undress ? 'strip' : washes(rest.kind) ? 'shut' : 'in');
  }

  private lounge(rest: Rest, quit: boolean, dt: number): void {
    const { game } = this;
    const way = rest.way!;
    if (rest.stage === 'in') {
      if (rest.t < 1.3) game.gaze(rest.spot.face, dt);
      if (quit) this.leave(rest);
      else if (way.move(dt, 1)) {
        this.to('stay');
        if (rest.kind === 'sofa') game.tv(rest.screen);
      }
    } else if (rest.stage === 'stay') {
      if (quit) this.leave(rest);
    } else if (rest.stage === 'doze') {
      // Hasta que se cierran los ojos del todo aún puede arrepentirse.
      if ((quit || game.hunted()) && this.dark < 1) {
        this.to('wake');
        return;
      }
      this.dark = Math.min(1, this.dark + dt / DOZE_S);
      if (rest.t < DOZE_S + ASLEEP_S) return;
      game.sleep(this.hours);
      this.to('wake');
    } else if (rest.stage === 'wake') {
      this.dark = Math.max(0, this.dark - dt / DOZE_S);
      if (this.dark > 0) return;
      this.to('stay');
    } else {
      this.dark = Math.max(0, this.dark - dt / SHUT_S);
      if (way.move(dt * 1.5, -1)) {
        this.rest = null;
        game.body.rise();
      }
    }
  }

  private leave(rest: Rest): void {
    if (rest.kind === 'sofa') this.game.tv(null);
    // Se levanta mirando hacia donde ya mira, sin volver a darse la vuelta.
    const [first, next] = rest.way!.keys;
    if (rest.way!.at > 1) rest.way!.keys[0] = { ...first!, turn: next!.turn };
    this.to('out');
  }

  /** Se queda con `off` prendas menos. */
  private wear(rest: Rest, off: number): void {
    if (off === rest.off) return;
    rest.off = off;
    this.game.clothes!.wear(off);
  }

  /** Quitarse la ropa o ponérsela. Devuelve si aún está en ello. */
  private change(rest: Rest, quit: boolean, dt: number): boolean {
    const { undress } = rest;
    if (!undress || (rest.stage !== 'strip' && rest.stage !== 'dress')) return false;
    const on = rest.stage === 'dress';
    if (on) this.dark = Math.max(0, this.dark - dt / SHUT_S);
    if (on && !quit) rest.eased = true;
    const hurry = on && quit && rest.eased;
    const done = undress.way.move(on ? dt * DRESS_RATE : dt, on ? -1 : 1);
    this.wear(rest, hurry || (on && done) ? 0 : undress.off);
    if (on && (done || hurry)) {
      this.rest = null;
      this.game.body.rise();
    } else if (!on && quit) this.to('dress');
    else if (!on && done) this.to('shut');
    return true;
  }

  private wash(rest: Rest, quit: boolean, dt: number): void {
    if (this.change(rest, quit, dt)) return;
    const { game } = this;
    const closing = rest.stage === 'shut' || rest.stage === 'dry';
    if (rest.stage === 'shut' && quit && rest.undress) {
      this.to('dress');
      return;
    }
    if (rest.stage === 'shut' && quit) {
      this.rest = null;
      game.body.rise();
      return;
    }
    this.dark = Math.min(1, Math.max(0, this.dark + (closing ? dt : -dt) / SHUT_S));
    if (closing && this.dark >= 1) {
      if (rest.stage === 'shut') {
        game.bath(rest.spot);
        if (rest.kind === 'bath') {
          // El brazo de fuera, por el lado por el que se entra: al otro suele estar la pared.
          const { s } = inFrame(rest.spot.at, rest.spot.face, rest.spot.stand.x, rest.spot.stand.z);
          rest.way = new Passage(s > 0 ? SOAKING.map(mirrored) : [...SOAKING]);
        }
        this.to('wash');
      } else {
        game.bath(null);
        if (rest.undress) {
          rest.way = rest.undress.way;
          this.to('dress');
          return;
        }
        this.rest = null;
        game.body.rise();
      }
    } else if (rest.stage === 'wash') {
      if (rest.kind === 'bath') rest.way!.move(dt, 1);
      if (rest.t < 1.2) game.gaze(rest.spot.face, dt);
      if (quit && rest.t > SHUT_S) this.to('dry');
    }
  }

  /** Pone el cuerpo donde toca. */
  private place(rest: Rest, dt: number): void {
    const wet = rest.stage === 'wash' || rest.stage === 'dry';
    const at = wet && rest.kind === 'shower' ? WASHING : rest.way!.now;
    const hip = inMap(rest.spot.at, rest.spot.face, at.f, at.s);
    Object.assign(this.focus, hip);
    this.game.body.settle({ x: hip.x, y: (wet ? rest.spot.at.y : rest.floorY) + at.y, z: hip.z, yaw: rest.spot.face + Math.PI + at.turn, lean: at.lean, bones: bonesOf(at, this.t, wet && rest.kind === 'shower' ? 1 : 0) }, dt);
  }
}
