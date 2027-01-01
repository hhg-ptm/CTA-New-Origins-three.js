import { h } from './dom';
import { homeRoot } from './loading';

export interface HomeOption {
  id: string;
  label: string;
  /** `main` la que se espera que elija; `quiet`, las que se buscan. */
  kind?: 'main' | 'plain' | 'danger' | 'quiet';
  /** Lleva la marca de Google delante. */
  google?: boolean;
}

export interface HomeScreen {
  text?: string;
  /** Algo ha fallado: se cuenta aparte para que no pase desapercibido. */
  wrong?: string;
  small?: string;
  /** Página aparte, que se abre en otra pestaña. */
  link?: { label: string; href: string };
  options: readonly HomeOption[];
}

/** Lo que hace falta para preguntar; en las pruebas contesta un guion. */
export interface Asker {
  ask(screen: HomeScreen): Promise<string>;
  /** Mientras se espera algo: el texto, sin botones. */
  wait(text: string): void;
  close(): void;
}

const GOOGLE = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.5c0-1.6-.2-3.1-.4-4.5H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.5z"/><path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.8 24c0-1.6.3-3.1.8-4.6l-8-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z"/></svg>';

/** Las preguntas del principio, sobre la pantalla de carga. */
export class Home implements Asker {
  /** Las teclas son para estos botones: el juego, que se está montando detrás, no se entera. */
  private readonly hush = (event: Event): void => event.stopImmediatePropagation();

  constructor(private readonly root: HTMLElement) {
    for (const kind of ['keydown', 'keyup'] as const) window.addEventListener(kind, this.hush, true);
  }

  ask({ text, wrong, small, link, options }: HomeScreen): Promise<string> {
    return new Promise((resolve) => {
      const buttons = options.map(({ id, label, kind = 'plain', google }) => {
        const button = h('button', { type: 'button', className: google ? `${kind} google` : kind, onclick: () => resolve(id) });
        button.dataset.enter = id;
        if (google) button.innerHTML = GOOGLE;
        button.append(label);
        return button;
      });
      this.fill([text ? h('p', {}, text) : null, wrong ? h('p.wrong', { role: 'alert' }, wrong) : null, h('nav', {}, ...buttons), small || link ? h('p.small', { style: 'margin: 12px 0 0' }, small ?? '', small && link ? ' ' : '', link ? h('a', { href: link.href, target: '_blank', rel: 'noopener' }, link.label) : '') : null]);
      buttons[0]?.focus({ preventScroll: true });
    });
  }

  wait(text: string): void {
    this.fill([h('p', { role: 'status' }, text)]);
  }

  close(): void {
    for (const kind of ['keydown', 'keyup'] as const) window.removeEventListener(kind, this.hush, true);
    this.root.hidden = true;
    this.root.closest('#loading')?.classList.remove('asking');
  }

  private fill(nodes: (HTMLElement | null)[]): void {
    this.root.replaceChildren(...nodes.filter((n) => n !== null));
    this.root.hidden = false;
    this.root.closest('#loading')?.classList.add('asking');
  }
}

export const openHome = (): Home | null => (homeRoot ? new Home(homeRoot) : null);
