/** Quien habla; el jugador también. */
export interface Speaker {
  id: number;
  active: boolean;
  x: number;
  z: number;
  floor: number;
  say?: { text: string; left: number; loud: boolean } | undefined;
}

/** A más distancia no se entiende lo que dicen; los gritos llegan más lejos. */
const TALK_REACH = 11;
const SHOUT_REACH = 24;

/** Bocadillos sobre las cabezas; reutiliza un elemento por persona. */
export class Bubbles {
  private readonly elements = new Map<number, HTMLElement>();

  constructor(private readonly root: HTMLElement) {}

  /** `place` da el punto de pantalla sobre la cabeza, o null si no se ve. */
  sync(agents: readonly Speaker[], x: number, z: number, floor: number, place: (id: number) => readonly [number, number] | null): void {
    for (const [id, el] of this.elements) {
      const who = agents.find((a) => a.id === id);
      if (who?.active && who.say) continue;
      el.hidden = true;
      if (who) continue;
      // Ya no está en el barrio: los conductores se renuevan sin parar.
      el.remove();
      this.elements.delete(id);
    }
    for (const a of agents) {
      if (!a.say || !a.active) continue;
      const near = a.floor === floor && Math.hypot(a.x - x, a.z - z) < (a.say.loud ? SHOUT_REACH : TALK_REACH);
      const at = near ? place(a.id) : null;
      let el = this.elements.get(a.id);
      if (!at) {
        if (el) el.hidden = true;
        continue;
      }
      if (!el) {
        el = document.createElement('div');
        this.root.append(el);
        this.elements.set(a.id, el);
      }
      const kind = a.say.loud ? 'bubble loud' : 'bubble';
      if (el.className !== kind) el.className = kind;
      if (el.textContent !== a.say.text) el.textContent = a.say.text;
      el.hidden = false;
      el.style.opacity = Math.min(1, a.say.left / 0.3).toFixed(2);
      el.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
}
