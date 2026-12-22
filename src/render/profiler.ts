import type * as THREE from 'three';

/** Milisegundos por fotograma: mediana y percentil 95. */
export interface Timing {
  mid: number;
  high: number;
}

export interface Profile {
  /** Entre un fotograma y el siguiente: lo que de verdad se ve. */
  frame: Timing;
  /** Lógica del juego. */
  step: Timing;
  /** Preparar y enviar el dibujo, en el procesador. */
  draw: Timing;
  /** Trabajo de la gráfica; `null` si el navegador no deja medirlo. */
  gpu: Timing | null;
  calls: number;
  triangles: number;
}

interface TimerExtension {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

const timing = (values: number[]): Timing => {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number): number => +(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0).toFixed(2);
  return { mid: at(0.5), high: at(0.95) };
};

/** Mide unos cuantos fotogramas del bucle real cuando se le pide; si no, no cuesta nada. */
export class Profiler {
  private left = 0;
  private last = 0;
  private readonly frames: number[] = [];
  private readonly steps: number[] = [];
  private readonly draws: number[] = [];
  private readonly gpu: number[] = [];
  private pending: WebGLQuery[] = [];
  private done: ((profile: Profile) => void) | null = null;
  private readonly gl: WebGL2RenderingContext;
  private readonly timer: TimerExtension | null;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.gl = renderer.getContext() as WebGL2RenderingContext;
    this.timer = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExtension | null;
  }

  measure(frames = 180): Promise<Profile> {
    for (const list of [this.frames, this.steps, this.draws, this.gpu]) list.length = 0;
    this.last = 0;
    this.left = frames;
    return new Promise((resolve) => { this.done = resolve; });
  }

  /** Envuelve un fotograma del bucle. */
  frame(step: () => void, draw: () => void): void {
    if (this.left <= 0 && this.pending.length === 0) {
      step();
      draw();
      return;
    }
    const { gl, timer } = this;
    const start = performance.now();
    if (this.last > 0 && this.left > 0) this.frames.push(start - this.last);
    this.last = start;
    step();
    const middle = performance.now();
    const query = timer && this.left > 0 ? gl.createQuery() : null;
    if (query) gl.beginQuery(timer!.TIME_ELAPSED_EXT, query);
    draw();
    if (query) {
      gl.endQuery(timer!.TIME_ELAPSED_EXT);
      this.pending.push(query);
    }
    if (this.left > 0) {
      this.steps.push(middle - start);
      this.draws.push(performance.now() - middle);
      this.left -= 1;
    }
    this.collect();
    if (this.left <= 0 && this.pending.length === 0) this.finish();
  }

  /** Los tiempos de la gráfica llegan con unos fotogramas de retraso. */
  private collect(): void {
    const { gl, timer } = this;
    if (!timer) return;
    const broken = gl.getParameter(timer.GPU_DISJOINT_EXT) as boolean;
    this.pending = this.pending.filter((query) => {
      if (!broken && !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return true;
      if (!broken) this.gpu.push((gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6);
      gl.deleteQuery(query);
      return false;
    });
  }

  private finish(): void {
    const { calls, triangles } = this.renderer.info.render;
    this.done?.({
      frame: timing(this.frames), step: timing(this.steps), draw: timing(this.draws),
      gpu: this.gpu.length > 0 ? timing(this.gpu) : null, calls, triangles,
    });
    this.done = null;
  }
}
