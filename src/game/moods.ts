import type { Mood } from '../core/expression';
import type { Gesture } from '../core/gesture';
import { LINES, type LineKind } from './lines';
import { NATURES } from './life';
import type { Act, Mind } from './mind';
import type { NpcAgent } from './npc';
import { SCENE_LINES } from './scenes';

/** Con qué cara se dice cada frase. Las que faltan no la cambian. */
const LINE_MOOD: Partial<Record<LineKind, Mood>> = {
  greet: 'amused', greetMorning: 'amused', greetEvening: 'amused', greetNight: 'amused', friend: 'happy', bye: 'amused',
  bump: 'annoyed', annoyed: 'annoyed', challenge: 'angry', winFight: 'angry', provoked: 'angry', hurt: 'sad', refuse: 'angry', stormOff: 'angry',
  seeWeapon: 'worried', seeSlung: 'worried', confrontWeapon: 'annoyed', aimed: 'afraid', shots: 'afraid', panic: 'afraid', violence: 'worried', robbed: 'afraid', empty: 'afraid',
  missedBus: 'annoyed', busStolen: 'afraid', busTaken: 'afraid', busShut: 'afraid', busCrash: 'afraid', busOut: 'afraid', call: 'worried', film: 'surprised', body: 'afraid', recognise: 'worried', warn: 'worried', noIdea: 'surprised',
  car: 'angry', traffic: 'annoyed', fedup: 'angry', carjacked: 'angry', horn: 'annoyed', thatsMine: 'angry', busThief: 'angry', carHit: 'angry',
  parked: 'amused', carCare: 'happy', carDamaged: 'sad', myCarHit: 'angry', myCarShot: 'afraid', myCarGone: 'sad',
  cheers: 'happy', thanks: 'happy', jog: 'effort', winded: 'effort',
  thief: 'angry', pursue: 'angry', gotcha: 'angry', caught: 'afraid', pickpocket: 'angry',
  rain: 'annoyed', burglar: 'afraid', getOut: 'angry',
  tillOpen: 'afraid', tillDone: 'afraid', tillEmpty: 'afraid', barred: 'angry', shop: 'amused', selling: 'amused',
  playerGreet: 'amused', playerAsk: 'surprised', playerProvoke: 'angry', playerTill: 'angry', playerNab: 'angry', playerRob: 'angry',
};

const SCENE_MOOD: Record<keyof typeof SCENE_LINES, Mood | undefined> = {
  sing: 'drunk', tipsy: 'drunk', mate: 'drunk', tut: 'annoyed', insults: 'angry', onlookers: 'worried', pry: 'focus',
  lottery: 'happy', buys: 'amused', lost: 'worried', asks: 'worried', directs: 'amused', parcel: 'amused',
  spilt: 'surprised', picksUp: 'amused', grateful: 'happy', alone: 'annoyed', dizzy: 'pain', tends: 'worried', better: 'worried', shutOut: 'annoyed', cheers: 'happy',
  spray: 'focus', prank: 'amused', woken: 'angry', deal: 'worried', flirt: 'amused', charmed: 'happy', rejected: 'annoyed', crushed: 'sad', split: 'angry',
};

const SPOKEN = new Map<string, Mood | undefined>([
  ...(Object.keys(LINES) as LineKind[]).flatMap((kind) => LINES[kind].map((text): [string, Mood | undefined] => [text, LINE_MOOD[kind]])),
  ...(Object.keys(SCENE_LINES) as (keyof typeof SCENE_LINES)[]).flatMap((kind) => SCENE_LINES[kind].map((text): [string, Mood | undefined] => [text, SCENE_MOOD[kind]])),
]);
export const moodOfLine = (text: string | undefined): Mood | undefined => (text === undefined ? undefined : SPOKEN.get(text));

const ACT_MOOD: Partial<Record<Act, Mood>> = {
  fight: 'angry', confront: 'angry', scold: 'angry', pursue: 'angry', flee: 'afraid', cower: 'afraid', handsup: 'afraid', scream: 'afraid', getaway: 'effort',
  call: 'worried', avoid: 'worried', help: 'worried', film: 'surprised', watch: 'surprised', mourn: 'sad', stalk: 'focus',
};

const GESTURE_MOOD: Partial<Record<Gesture, Mood>> = {
  fist: 'angry', guard: 'angry', handsup: 'afraid', cower: 'afraid', huddle: 'afraid', mourn: 'sad', kneel: 'worried', tipsy: 'drunk', clap: 'happy', wave: 'happy', sway: 'happy',
  guitar: 'amused', throw: 'focus', kick: 'focus', pry: 'focus', tile: 'focus', squat: 'effort', stretch: 'effort', twist: 'effort', till: 'afraid', photo: 'amused',
};

/** Lo que siente un vecino por lo que está viviendo; lo lee la vista en `NpcAgent.mood`. */
export function moodOf(m: Mind): Mood | undefined {
  const act = ACT_MOOD[m.act];
  if (act) return act;
  if (m.act === 'scene' && m.feels) return m.feels;
  if (m.talk?.quarrel) return 'angry';
  if (m.self.gesture && GESTURE_MOOD[m.self.gesture]) return undefined;
  if (m.fear > 90 || m.emotion.stress > 0.45) return 'worried';
  if (m.emotion.anger > 0.55) return 'annoyed';
  if (m.grudge > 1 && m.sees) return 'annoyed';
  if (m.traits.jogger && m.pace > 2) return 'effort';
  if (m.talk || m.party) return m.humor < -0.4 ? 'annoyed' : m.traits.chatty > 0.4 ? 'amused' : undefined;
  // Sin nada entre manos se le nota cómo lleva el día.
  if (m.humor < -0.6) return m.life.nature === 'melancolico' ? 'sad' : 'annoyed';
  if (m.humor > 0.7) return 'happy';
  const { humor, mood } = NATURES[m.life.nature];
  return m.self.role === 'civilian' && Math.sign(m.humor) === Math.sign(humor) && Math.abs(m.humor) > 0.2 ? mood : undefined;
}

/** Cara que toca enseñar, de lo más grave a lo más leve. */
export function moodShown(a: NpcAgent): Mood | undefined {
  if (!a.alive || a.sleeps) return 'dead';
  if (a.down > 0 || a.fling || a.hauled) return 'pain';
  return moodOfLine(a.say?.text) ?? a.mood ?? (a.gesture && GESTURE_MOOD[a.gesture]) ?? (a.gun?.aiming ? 'focus' : a.role === 'police' && a.behavior === 'chase' ? 'annoyed' : undefined);
}
