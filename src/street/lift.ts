/** Un extremo del ascensor: el centro de la cabina, dónde se espera y hacia dónde dan las puertas. */
export interface LiftEnd {
  at: { x: number; y: number; z: number };
  stand: { x: number; z: number };
  face: number;
  floor: number;
}

/** La cabina que hay en cada extremo. Son iguales: en marcha se pasa de una a otra sin que se note. */
export interface LiftCab {
  place(at: LiftEnd['at'], face: number): void;
  slide(open: number): void;
  show(text: string): void;
}

export interface LiftGame {
  body: { readonly position: { x: number; y: number; z: number }; heed: { dx: number; dz: number } | null };
  /** Anda hacia ahí sin paredes que valgan; con ceros, se queda quieto. */
  walk(dx: number, dz: number, dt: number): void;
  /** Lo pasa a otra planta, girado lo mismo que la cabina. */
  shift(x: number, z: number, end: LiftEnd, turn: number): void;
  moving(): boolean;
  down(): boolean;
  gaze(face: number, dt: number): void;
  /** Mira desde los ojos: no hace falta cambiar de cámara. */
  eyes(): boolean;
  /** La cámara de dentro de la cabina, o la de siempre. */
  film(end: LiftEnd | null): void;
  sound(what: 'ding' | 'doors' | 'run'): void;
}

/** Un viaje: de dónde a dónde, con sus cabinas. `ready` dice si el otro extremo está montado. */
export interface LiftTrip {
  from: LiftEnd;
  to: LiftEnd;
  cabs: readonly [LiftCab, LiftCab];
  ready(): boolean;
  /** Lo que marca la pantalla en cada extremo. */
  storeys: readonly [number, number];
}

type Stage = 'call' | 'in' | 'shut' | 'ride' | 'open' | 'out';

const DOORS_S = 0.95;
const WALK_S = 2.2;
const RIDE_S = 6;
const SWAP = 0.5;
/** Lo que se ve salir desde dentro. */
const WALK_OUT_S = 0.55;
/** Lo que tarda en ir a negro y volver al cambiar de cámara. */
const CUT_S = 0.22;
const NEAR_M = 0.06;

/** Subir y bajar en ascensor: se llama, se entra, se cierran las puertas y se sale en el otro extremo sin esperas. */
export class Lift {
  private trip: LiftTrip | null = null;
  private stage: Stage = 'call';
  private t = 0;
  private filming = false;
  private swapped = false;
  /** Puertas que se cierran solas después de salir. */
  private closing: { cab: LiftCab; open: number } | null = null;
  private cut = 0;

  constructor(private readonly game: LiftGame) {}

  get busy(): boolean {
    return this.trip !== null;
  }

  /** Con las puertas cerradas nadie lo ve ni lo alcanza. */
  get sealed(): boolean {
    return this.trip !== null && (this.stage === 'ride' || (this.stage === 'shut' && this.t > DOORS_S * 0.8));
  }

  get dark(): number {
    return this.cut;
  }

  begin(trip: LiftTrip): void {
    if (this.trip) return;
    this.closing?.cab.slide(0);
    this.closing = null;
    this.trip = trip;
    this.swapped = this.filming = false;
    trip.cabs[0].show(String(trip.storeys[0]));
    trip.cabs[1].show(String(trip.storeys[1]));
    this.game.sound('ding');
    this.game.sound('doors');
    this.to('call');
  }

  private to(stage: Stage): void {
    this.stage = stage;
    this.t = 0;
  }

  /** Lo corta en seco, y lo deja en la puerta del extremo en el que esté. */
  drop(): void {
    const { trip, game } = this;
    if (!trip) return;
    if (this.filming) game.film(null);
    const end = this.swapped ? trip.to : trip.from;
    if (this.stage !== 'call') game.shift(end.stand.x, end.stand.z, end, 0);
    for (const cab of trip.cabs) cab.slide(0);
    game.body.heed = null;
    this.trip = null;
    this.filming = false;
    this.cut = 0;
  }

  /** Aunque nadie viaje: las puertas que se cierran detrás y la imagen que se aclara. */
  idle(dt: number): void {
    this.cut = Math.max(0, this.cut - dt / CUT_S);
    if (!this.closing) return;
    this.closing.open = Math.max(0, this.closing.open - dt / DOORS_S);
    this.closing.cab.slide(this.closing.open);
    if (this.closing.open === 0) this.closing = null;
  }

  update(dt: number): void {
    const { trip, game } = this;
    this.idle(dt);
    if (!trip) return;
    if (game.down()) {
      this.drop();
      return;
    }
    this.t += dt;
    const [here, there] = trip.cabs;
    if (this.stage === 'call') {
      here.slide(Math.min(1, this.t / DOORS_S));
      this.stand(trip.from, dt, Math.PI);
      if (game.moving()) this.leave(here, Math.min(1, this.t / DOORS_S));
      else if (this.t >= DOORS_S) this.to('in');
    } else if (this.stage === 'in') {
      const there = this.approach(trip.from.at, dt);
      this.look(trip.from, dt);
      if (!there && game.moving() && this.t < WALK_S / 2) {
        this.to('out');
        this.swapped = false;
      } else if (there || this.t > WALK_S) {
        game.sound('doors');
        this.to('shut');
      }
    } else if (this.stage === 'shut') {
      here.slide(Math.max(0, 1 - this.t / DOORS_S));
      this.stand(trip.from, dt);
      this.look(trip.from, dt);
      if (this.t < DOORS_S) return;
      game.sound('run');
      this.to('ride');
    } else if (this.stage === 'ride') this.ride(trip, dt);
    else if (this.stage === 'open') {
      there.slide(Math.min(1, this.t / DOORS_S));
      this.stand(trip.to, dt);
      if (this.t >= DOORS_S) this.to('out');
    } else {
      const end = this.swapped ? trip.to : trip.from;
      const arrived = this.approach(end.stand, dt);
      // La cámara vuelve a la espalda cuando ya ha cruzado la puerta.
      if (this.filming && this.t > WALK_OUT_S) {
        this.fade(dt);
        if (this.cut >= 1) this.unfilm();
      }
      if ((arrived && !this.filming) || this.t > WALK_S) this.leave(this.swapped ? there : here, 1);
    }
  }

  private unfilm(): void {
    if (this.filming) this.game.film(null);
    this.filming = false;
  }

  private leave(cab: LiftCab, open: number): void {
    this.unfilm();
    this.trip = null;
    this.game.body.heed = null;
    this.closing = { cab, open };
    this.game.sound('doors');
  }

  /** Sube la oscuridad contra lo que la baja `idle`. */
  private fade(dt: number): void {
    this.cut = Math.min(1, this.cut + (2 * dt) / CUT_S);
  }

  /** Al entrar se pasa a la cámara de la cabina, salvo que se mire desde los ojos. */
  private look(end: LiftEnd, dt: number): void {
    if (this.filming || this.game.eyes()) return;
    this.fade(dt);
    if (this.cut < 1) return;
    this.filming = true;
    this.game.film(end);
  }

  private ride(trip: LiftTrip, dt: number): void {
    const { game } = this;
    // Si lo de arriba no está montado, el viaje dura lo que haga falta.
    if (!this.swapped && this.t >= RIDE_S * SWAP) {
      if (!trip.ready()) this.t = RIDE_S * SWAP;
      else {
        const { position } = game.body;
        const turn = trip.to.face - trip.from.face;
        const [dx, dz] = [position.x - trip.from.at.x, position.z - trip.from.at.z];
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        game.shift(trip.to.at.x + dx * c + dz * s, trip.to.at.z - dx * s + dz * c, trip.to, turn);
        this.swapped = true;
        if (this.filming) game.film(trip.to);
      }
    }
    const [a, b] = trip.storeys;
    const gone = Math.min(1, Math.max(0, (this.t - 0.5) / (RIDE_S - 1)));
    for (const cab of trip.cabs) cab.show(String(Math.round(a + (b - a) * gone)));
    this.stand(this.swapped ? trip.to : trip.from, dt);
    if (this.t < RIDE_S) return;
    game.sound('ding');
    game.sound('doors');
    this.to('open');
  }

  /** Quieto, mirando a las puertas; o, antes de entrar, a la cabina. */
  private stand(end: LiftEnd, dt: number, turn = 0): void {
    const face = end.face + turn;
    this.game.body.heed = { dx: Math.sin(face), dz: Math.cos(face) };
    this.game.walk(0, 0, dt);
    if (this.stage !== 'ride') this.game.gaze(face, dt);
  }

  private approach(to: { x: number; z: number }, dt: number): boolean {
    const { position } = this.game.body;
    const [dx, dz] = [to.x - position.x, to.z - position.z];
    const far = Math.hypot(dx, dz);
    this.game.body.heed = null;
    if (far < NEAR_M) return true;
    // Al llegar se frena: así no se pasa.
    const k = Math.min(1, far / 0.3 + 0.25) / far;
    this.game.walk(dx * k, dz * k, dt);
    return false;
  }
}
