import { echo, engineLoop, noiseLoop, RECIPES, render, type SoundName, type Wave } from './synth';
import { SIRENS, sirenLoop, type Call, type Service } from './sirenWave';

/** Calcula todo el banco de sonidos fuera del hilo del juego. */
export interface Rendered {
  key: string;
  channels: Wave[];
}

export const VARIANTS = 3;

const send = (key: string, ...channels: Wave[]): void => {
  const message: Rendered = { key, channels };
  (self as unknown as { postMessage(data: Rendered, move: Transferable[]): void }).postMessage(message, channels.map((c) => c.buffer));
};

self.onmessage = () => {
  send('street', echo(false, 0), echo(false, 1));
  send('room', echo(true, 0), echo(true, 1));
  send('idle', engineLoop(0));
  send('load', engineLoop(1));
  for (const kind of ['tyre', 'cobbles', 'skid'] as const) send(kind, noiseLoop(kind));
  for (let v = 0; v < VARIANTS; v += 1) {
    for (const name of Object.keys(RECIPES) as SoundName[]) send(`${name}${v}`, render(name, v));
  }
  for (const service of Object.keys(SIRENS) as Service[]) for (const call of ['far', 'near'] as Call[]) send(`siren-${service}-${call}`, sirenLoop(service, call));
  send('done');
};
