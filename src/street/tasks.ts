import * as THREE from 'three';
import type { Vec2 } from '../core/geom';
import type { Empire } from '../empire/empire';
import type { Active, MissionNews } from '../empire/missions';
import type { Talk, Thing } from '../empire/missions/types';
import { fullName } from '../empire/people';
import type { Card } from '../game/corners';
import type { Presence } from '../game/mind';
import type { Materials } from '../render/materials';
import { bakeMetricUv } from '../render/materials';
import { mergeStatic } from '../render/merge';
import type { Place } from './meetings';

export interface TaskGame {
  empire: Empire;
  scene: THREE.Object3D;
  mats: Materials;
  ground(x: number, z: number): number;
  /** Un sitio por su nombre; `aside`, apartado de donde espera la gente. */
  place(name: string, aside?: boolean): Place | null;
  /** Dónde está ahora alguien con quien se ha quedado, si ha llegado. */
  person(who: number): Vec2 | null;
  say(who: number, text: string): void;
  tell(from: string, text: string): void;
  note(text: string): void;
  sound(what: 'cash' | 'box'): void;
  /** Ha cambiado algo de un local. */
  dress(): void;
  /** Gesto de agacharse a por algo. */
  reach(seconds: number): void;
}

const REACH_M = 1.9;
const TALK_M = 4.2;
const SHOW_M = 90;
const THINK_S = 0.5;
const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const clock = (s: number): string => (s < 60 ? `${Math.max(0, Math.round(s))} s` : `${Math.ceil(s / 60)} min`);

/** Encargos en la calle: con quién se habla, qué bultos hay en el suelo y qué pone en pantalla. */
export class Tasks {
  /** Lo que se lee en pantalla: el encargo al que le queda menos. */
  label: string | null = null;
  /** Gente a la que hay que poner en su sitio. */
  contacts: { who: number; place: string }[] = [];
  private things: { active: Active; thing: Thing; at: Place }[] = [];
  private readonly parcels: THREE.Group[] = [];
  private talk: { active: Active; scene: Talk; card: Card } | null = null;
  private think = 0;

  constructor(private readonly game: TaskGame) {
    for (let i = 0; i < 3; i += 1) {
      const g = parcel(game.mats);
      g.visible = false;
      this.parcels.push(g);
      game.scene.add(g);
    }
    game.empire.missions.onNews = (news) => this.hear(news);
  }

  get card(): Card | null {
    return this.talk?.card ?? null;
  }

  update(dt: number, p: Presence): void {
    if (this.talk) {
      const at = this.game.person(this.talk.scene.who);
      if (!at || p.inCar || !p.alive || gap(at, p) > TALK_M || !this.game.empire.missions.active.includes(this.talk.active)) this.close();
    }
    this.think -= dt;
    if (this.think > 0) return;
    this.think = THINK_S;
    this.look(p);
  }

  /** Mira qué hay en marcha. Con ningún encargo no cuesta nada. */
  private look(p: Vec2): void {
    const { empire: { missions }, place, ground } = this.game;
    if (missions.active.length === 0 && this.contacts.length + this.things.length === 0 && this.label === null) return;
    this.contacts = [];
    this.things = [];
    for (const active of missions.active) for (const scene of missions.scenes(active)) {
      if (scene.kind === 'talk') this.contacts.push({ who: scene.who, place: scene.place });
      else if (scene.kind !== 'foes') {
        const at = place(scene.place, scene.kind === 'parcel');
        if (at) this.things.push({ active, thing: scene, at });
      }
    }
    const boxes = this.things.filter(({ thing, at }) => thing.kind === 'parcel' && gap(at, p) < SHOW_M);
    this.parcels.forEach((g, i) => {
      const at = boxes[i]?.at;
      g.visible = at !== undefined;
      if (at) g.position.set(at.x, ground(at.x, at.z), at.z);
    });
    const next = [...missions.active].sort((a, b) => a.left - b.left)[0];
    this.label = next ? `${missions.goal(next)} · ${clock(next.left)}` : null;
  }

  /** Adónde hay que ir ahora en un encargo. */
  where(active: Active): Place[] {
    return this.game.empire.missions.scenes(active).flatMap((s) => this.game.place(s.place, s.kind === 'parcel') ?? []);
  }

  private at(p: Presence): (typeof this.things)[number] | null {
    if (p.inCar || p.floor !== 0 || !p.alive) return null;
    return this.things.find(({ at }) => gap(at, p) < REACH_M) ?? null;
  }

  prompt(p: Presence): string | null {
    return this.at(p)?.thing.verb ?? null;
  }

  interact(p: Presence): boolean {
    const here = this.at(p);
    if (!here) return false;
    const turn = here.thing.run();
    this.game.reach(0.9);
    this.game.sound('box');
    this.game.note(turn.say);
    this.game.empire.missions.settle(here.active, turn);
    this.game.dress();
    this.look(p);
    return true;
  }

  /** Empieza a hablar con alguien de un encargo. */
  open(who: number): void {
    const { missions } = this.game.empire;
    for (const active of missions.active) for (const scene of missions.scenes(active)) if (scene.kind === 'talk' && scene.who === who) this.show(active, scene, scene.text);
  }

  private show(active: Active, scene: Talk, text: string): void {
    this.talk = { active, scene, card: { name: fullName(scene.who), title: scene.role, text, bond: null, leave: 'Luego', replies: scene.replies.map((r) => ({ say: r.say, cost: r.cost ?? 0, ok: !r.blocked })) } };
  }

  answer(n: number): void {
    const { talk, game } = this;
    const reply = talk?.scene.replies[n];
    if (!talk || !reply || reply.blocked) return;
    const { missions } = game.empire;
    const turn = reply.run();
    if (reply.cost && turn.go !== 'stay') game.sound('cash');
    if (turn.go === 'stay') {
      const scene = missions.scenes(talk.active).find((s): s is Talk => s.kind === 'talk' && s.who === talk.scene.who);
      if (scene) this.show(talk.active, scene, turn.say);
      return;
    }
    game.say(talk.scene.who, turn.say);
    this.close();
    missions.settle(talk.active, turn);
    this.think = 0;
  }

  close(): void {
    this.talk = null;
  }

  private hear(news: MissionNews): void {
    const { tell, note, sound } = this.game;
    const { mission } = news;
    if (news.what === 'offered') tell(mission.from, `${news.text} (Lo tienes en «Tratos», en Encargos.)`);
    else if (news.what === 'done') {
      sound('cash');
      note(`Hecho: ${mission.title}.`);
    } else if (news.what === 'lost') {
      note(`Se acabó: ${mission.title}.`);
      if (news.text) tell(mission.from, news.text);
    }
    this.think = 0;
  }
}

/** Caja de cartón con precinto, del mismo material que las de los locales. */
function parcel(mats: Materials): THREE.Group {
  const g = new THREE.Group();
  const put = (mat: THREE.Material, w: number, h: number, d: number, y: number): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.y = y;
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  };
  put(mats.solid(0xa98352, 0.95), 0.56, 0.4, 0.44, 0.2);
  put(mats.solid(0x8a6a42, 0.95), 0.565, 0.02, 0.02, 0.395);
  put(mats.solid(0xd8a52a, 0.55), 0.57, 0.41, 0.08, 0.2);
  put(mats.solid(0xf0ead8, 0.85), 0.2, 0.005, 0.14, 0.403);
  bakeMetricUv(g);
  mergeStatic(g, mats.paintwork);
  return g;
}

