import { distanceLabel, timeLabel, type RouteKind, type RoutePlan } from '../core/navigate';
import type { Vec2 } from '../core/geom';
import { drawArrow, drawHunt, drawMark, drawPin, drawProperty, drawRoute, toScreen, toWorld, type CityMap, type MapView, type Place } from './cityMap';
import { h, keycap } from './dom';
import { INK } from './mapInk';
import type { MapNow } from './minimap';
import { drawZones, zoneKey, type ZoneInk } from './zoneMap';

export interface MapHooks {
  /** Recorridos posibles hasta un sitio, el recomendado primero. */
  plans(target: Vec2): RoutePlan[];
  follow(plan: RoutePlan, target: Vec2): void;
  clear(): void;
  now(): MapNow;
  /** Encuadre del minimapa y su hueco en la pantalla. */
  corner(): { view: MapView; rect: DOMRect };
  keyName(): string;
  closed(): void;
  /** Quién manda en cada zona, o `null` si aún no viene a cuento. */
  zones?(): readonly ZoneInk[] | null;
  /** En modo creativo, aparece allí; si no, `null`. */
  jump(): ((target: Vec2, name: string) => void) | null;
}

const OPEN_S = 0.95;
const CLOSE_S = 0.42;
const DRAW_S = 0.7;
const PANEL_W = 350;
const SCALE_MAX = 7;
const ROUTE_NAME: Record<RouteKind, string> = { fast: 'En coche, la más rápida', short: 'En coche, la más corta', other: 'En coche, otra ruta', walk: 'A pie' };
const SHOPS = new Set(['gunshop', 'clothes', 'barber', 'store', 'bar', 'garage']);
const PAN: Record<string, readonly [number, number]> = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1] };

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
/** Se pasa un poco y vuelve, como algo que se clava. */
const spring = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);

/**
 * Mapa a pantalla completa. Al abrirlo, el minimapa despega de su esquina: la ciudad se
 * aleja, se inclina, gira hasta poner el norte arriba y se posa ya a toda pantalla.
 */
export class MapScreen {
  private readonly canvas = h('canvas.map-canvas');
  private readonly panel = h('aside.map-panel');
  private readonly search = h('input.map-search', { type: 'search', placeholder: 'Buscar calle, plaza o sitio', ariaLabel: 'Buscar en el mapa', autocomplete: 'off', spellcheck: false });
  private readonly list = h('div.map-places');
  private readonly tip = h('div.map-tip', { hidden: true });
  readonly root = h('section.map', { hidden: true, role: 'dialog', ariaModal: 'true', ariaLabel: 'Mapa de la ciudad' }, this.canvas, this.tip, this.panel);
  private readonly ctx = this.canvas.getContext('2d')!;
  /** 0 en la esquina, 1 a pantalla completa. */
  private progress = 0;
  private opening = false;
  private raf = 0;
  private last = 0;
  private width = 0;
  private height = 0;
  private ratio = 1;
  /** Centro del mapa y escala ya posado. */
  private at = { x: 0, z: 0, scale: 1.6 };
  private wanted = { x: 0, z: 0, scale: 1.6 };
  private from: { view: MapView; rect: DOMRect } | null = null;
  private readonly held = new Set<string>();
  private plans: RoutePlan[] = [];
  private chosen = 0;
  private hovered = -1;
  private target: (Vec2 & { name: string }) | null = null;
  private drawn = 1;
  private dropped = 1;
  private drag: { x: number; y: number; moved: number } | null = null;
  private over: Place | null = null;
  private dirty = true;
  /** En movimiento los rótulos van de copia; al parar se dibujan finos. */
  private moving = false;
  /** Teselas del plano con las que se dibujó. */
  private version = 0;

  constructor(private readonly city: CityMap, private readonly hooks: MapHooks) {
    const { canvas } = this;
    this.search.addEventListener('input', () => this.fill());
    this.search.addEventListener('keydown', (e) => {
      if (e.code !== 'Enter') return;
      const first = this.find()[0];
      if (!first) return;
      this.search.blur();
      this.go(first);
    });
    if (city.real) this.root.append(h('a.map-credit', { href: 'creditos.html', target: '_blank', rel: 'noopener' }, '© colaboradores de OpenStreetMap (ODbL) · CC BY 4.0 scne.es · Catastro'));
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button > 1) return;
      this.drag = { x: e.clientX, y: e.clientY, moved: 0 };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.drag) {
        this.hover(e.clientX, e.clientY);
        return;
      }
      const [dx, dy] = [e.clientX - this.drag.x, e.clientY - this.drag.y];
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      this.drag.moved += Math.abs(dx) + Math.abs(dy);
      if (this.drag.moved < 5) return;
      this.hover(-1, -1);
      this.at.x -= dx / this.at.scale;
      this.at.z -= dy / this.at.scale;
      this.wanted = { ...this.at };
      this.keepInside();
    });
    canvas.addEventListener('pointerup', (e) => {
      const click = this.drag && this.drag.moved < 5 && e.button === 0;
      this.drag = null;
      if (click && this.progress === 1) this.click(e.clientX, e.clientY);
    });
    canvas.addEventListener('pointercancel', () => { this.drag = null; });
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.forget();
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom(Math.exp(-clamp(e.deltaY, -240, 240) * 0.0022), e.clientX, e.clientY);
    }, { passive: false });
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  /** Nombre del destino marcado. */
  get goal(): string | null {
    return this.target && this.hooks.now().target ? this.target.name : null;
  }

  /** Para el juego desde que se pide hasta que empieza a cerrarse. */
  get pausing(): boolean {
    return this.open && this.opening;
  }

  show(): void {
    if (this.open) return;
    const { me } = this.hooks.now();
    this.root.hidden = false;
    this.measure();
    this.from = this.hooks.corner();
    const scale = clamp(1.7, this.least(), SCALE_MAX);
    this.at = { x: me.x - this.covered() / 2 / scale, z: me.z, scale };
    this.wanted = { ...this.at };
    this.keepInside();
    this.at = { ...this.wanted };
    if (!this.hooks.now().target) {
      this.target = null;
      this.plans = [];
    } else this.replan();
    this.dropped = 1;
    this.drawn = 1;
    this.search.value = '';
    this.opening = true;
    this.render();
    this.start();
  }

  close(): void {
    if (!this.open || !this.opening) return;
    this.opening = false;
    this.held.clear();
    this.drag = null;
    this.tip.hidden = true;
    this.root.classList.remove('in');
    this.hooks.closed();
  }

  key(code: string, mapKey: boolean): void {
    if (code === 'Escape' || mapKey) this.close();
    else if (PAN[code]) this.held.add(code);
    else if (code === 'Space') this.centre(this.hooks.now().me);
    else if (code === 'Delete' || code === 'Backspace' || code === 'KeyX') this.forget();
    else if (code === 'KeyT') this.leap();
    else if (code === 'Equal' || code === 'NumpadAdd' || code === 'BracketRight') this.zoom(1.4);
    else if (code === 'Minus' || code === 'NumpadSubtract' || code === 'Slash') this.zoom(1 / 1.4);
    else if (/^Digit[1-4]$/.test(code) && this.plans[Number(code[5]) - 1]) this.choose(Number(code[5]) - 1);
  }

  release(code: string): void {
    this.held.delete(code);
  }

  private go(p: Place): void {
    this.aim(p, p.name);
    this.frame();
  }

  /** Aparece en el destino marcado. */
  private leap(): void {
    const jump = this.hooks.jump();
    const { target } = this;
    if (!jump || !target) return;
    this.forget();
    jump(target, target.name);
    this.close();
  }

  /** Marca un destino y elige la primera ruta. */
  aim(to: Vec2, name?: string): void {
    this.target = { x: to.x, z: to.z, name: name ?? this.city.streetAt(to.x, to.z) ?? 'Punto marcado' };
    this.plans = this.hooks.plans(to);
    this.dropped = 0;
    this.choose(0);
  }

  forget(): void {
    if (!this.target) return;
    this.target = null;
    this.plans = [];
    this.hooks.clear();
    this.render();
    this.dirty = true;
  }

  private choose(i: number): void {
    if (!this.target) return;
    this.chosen = i;
    this.hovered = -1;
    this.drawn = 0;
    const plan = this.plans[i];
    if (plan) this.hooks.follow(plan, this.target);
    this.render();
  }

  /** Ya había destino: rutas desde donde se está ahora, con la misma elegida. */
  private replan(): void {
    const { target } = this.hooks.now();
    if (!target) return;
    const kind = this.plans[this.chosen]?.kind;
    const name = this.target && Math.hypot(this.target.x - target.x, this.target.z - target.z) < 1 ? this.target.name : this.city.streetAt(target.x, target.z) ?? 'Punto marcado';
    this.target = { ...target, name };
    this.plans = this.hooks.plans(target);
    this.chosen = Math.max(0, this.plans.findIndex((p) => p.kind === kind));
    const plan = this.plans[this.chosen];
    if (plan) this.hooks.follow(plan, target);
  }

  // ------------------------------------------------------------------ encuadre

  private covered(): number {
    return this.width > 820 ? PANEL_W : 0;
  }

  private least(): number {
    const { bounds: { x0, x1, z0, z1 }, drawn } = this.city;
    // Ni tan lejos que se vea dónde acaba el dibujo.
    return Math.max(Math.min((this.width - this.covered()) / (x1 - x0 + 60), this.height / (z1 - z0 + 60)), this.city.real ? Math.max(this.width / (drawn.x1 - drawn.x0), this.height / (drawn.z1 - drawn.z0)) : 0);
  }

  private measure(): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const [w, hgt] = [window.innerWidth, window.innerHeight];
    if (w === this.width && hgt === this.height && ratio === this.ratio) return;
    [this.width, this.height, this.ratio] = [w, hgt, ratio];
    this.canvas.width = Math.round(w * ratio);
    this.canvas.height = Math.round(hgt * ratio);
    this.dirty = true;
  }

  /** El plano no se puede perder de vista. */
  private keepInside(): void {
    const { x0, x1, z0, z1 } = this.city.bounds;
    for (const v of [this.wanted, this.at]) {
      const lean = this.covered() / 2 / v.scale;
      v.x = clamp(v.x, x0 - lean, x1 - lean);
      v.z = clamp(v.z, z0, z1);
      if (!this.city.real) continue;
      // La pantalla no pasa de lo dibujado.
      const { drawn } = this.city;
      const [w, d] = [this.width / 2 / v.scale, this.height / 2 / v.scale];
      v.x = clamp(v.x, Math.min(drawn.x0 + w, drawn.x1 - w), drawn.x1 - w);
      v.z = clamp(v.z, Math.min(drawn.z0 + d, drawn.z1 - d), drawn.z1 - d);
    }
    this.dirty = true;
  }

  private zoom(by: number, px = (this.width + this.covered()) / 2, py = this.height / 2): void {
    const scale = clamp(this.wanted.scale * by, this.least(), SCALE_MAX);
    // El punto bajo el cursor no se mueve.
    const [ox, oy] = [px - this.width / 2, py - this.height / 2];
    this.wanted = { x: this.wanted.x + ox / this.wanted.scale - ox / scale, z: this.wanted.z + oy / this.wanted.scale - oy / scale, scale };
    this.keepInside();
  }

  private centre(p: Vec2): void {
    const scale = Math.max(this.wanted.scale, 2);
    this.wanted = { x: p.x - this.covered() / 2 / scale, z: p.z, scale };
    this.keepInside();
  }

  /** Encuadra la ruta elegida entera. */
  private frame(): void {
    const points = this.plans[this.chosen]?.points ?? (this.target ? [this.target] : []);
    if (points.length === 0) return;
    const [xs, zs] = [points.map((p) => p.x), points.map((p) => p.z)];
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const scale = clamp(Math.min((this.width - this.covered() - 130) / (x1 - x0 + 1), (this.height - 150) / (z1 - z0 + 1)), this.least(), 3);
    this.wanted = { x: (x0 + x1) / 2 - this.covered() / 2 / scale, z: (z0 + z1) / 2, scale };
    this.keepInside();
  }

  private resting(): MapView {
    return { x: this.at.x, z: this.at.z, px: this.width / 2, py: this.height / 2, scale: this.at.scale, angle: 0 };
  }

  // -------------------------------------------------------------------- ratón

  private placeAt(px: number, py: number): Place | null {
    const view = this.resting();
    let best: Place | null = null;
    let near = 15;
    const weigh = (p: Place): void => {
      const [x, y] = toScreen(view, p.x, p.z);
      const off = Math.hypot(x - px, y - py);
      if (off < near) [near, best] = [off, p];
    };
    for (const p of this.city.places) if (this.shown(p, view.scale)) weigh(p);
    const { premises: { owned, sale }, hauls, estate, homes, sale: houses } = this.hooks.now();
    for (const mine of [hauls, owned, estate, homes]) mine.forEach(weigh);
    if (this.selling(view.scale)) for (const offers of [sale, houses]) offers.forEach(weigh);
    return best;
  }

  /** De lejos y con las zonas a la vista, los que se venden estorban. */
  private selling(scale: number): boolean {
    return !this.zoned || scale >= 0.9;
  }

  private shown(p: Place, scale: number): boolean {
    // Con las zonas a la vista y de lejos, los iconos taparían quién manda.
    if (this.zoned && scale < 0.9) return false;
    return !p.away && (SHOPS.has(p.kind) || p.kind === 'sight' || p.kind === 'people' || scale > 1.25);
  }

  private hover(px: number, py: number): void {
    const place = this.progress === 1 && px >= 0 ? this.placeAt(px, py) : null;
    if (place !== this.over) {
      this.over = place;
      this.dirty = true;
      this.tip.hidden = !place;
      if (place) this.tip.textContent = place.note ? `${place.name} · ${place.note}` : place.name;
    }
    if (place) {
      const [x, y] = toScreen(this.resting(), place.x, place.z);
      this.tip.style.transform = `translate(${x}px, ${y - 20}px) translate(-50%, -100%)`;
    }
    this.canvas.style.cursor = place ? 'pointer' : '';
  }

  private click(px: number, py: number): void {
    const view = this.resting();
    if (this.target) {
      const [x, y] = toScreen(view, this.target.x, this.target.z);
      // Un clic en el banderín lo quita.
      if (Math.hypot(px - x, py - (y - 22)) < 16) {
        this.forget();
        return;
      }
    }
    const place = this.placeAt(px, py);
    const at = place ?? toWorld(view, px, py);
    if (!this.city.has(at)) return;
    this.aim(at, place?.name);
  }

  // -------------------------------------------------------------------- panel

  private render(): void {
    const scroll = this.list.scrollTop;
    const parts: HTMLElement[] = [h('header', {}, h('h1', {}, this.city.real ? 'Cáceres' : 'Zona de pruebas'), h('button.map-close', { type: 'button', onclick: () => this.close() }, keycap(this.hooks.keyName()), 'Cerrar'))];
    if (this.target) {
      parts.push(h('section.map-goal', {},
        h('div.map-goal-head', {}, h('h2', {}, this.target.name), h('button.plain', { type: 'button', onclick: () => this.forget() }, 'Quitar')),
        ...this.plans.map((p, i) => {
          const button = h(i === this.chosen ? 'button.map-route.on' : 'button.map-route', { type: 'button', ariaPressed: `${i === this.chosen}`, onclick: () => this.choose(i) },
            h(p.travel === 'foot' ? 'i.walk' : 'i'), h('span', {}, p.travel === 'car' && this.plans.filter((q) => q.travel === 'car').length === 1 ? 'En coche' : ROUTE_NAME[p.kind]), h('b', {}, timeLabel(p.seconds)), h('small', {}, distanceLabel(p.metres)));
          button.addEventListener('pointerenter', () => { this.hovered = i; this.dirty = true; });
          button.addEventListener('pointerleave', () => { this.hovered = -1; this.dirty = true; });
          return button;
        }),
        this.plans.length === 0 ? h('p', {}, 'No hay camino hasta ahí.') : h('button.map-go', { type: 'button', onclick: () => this.close() }, 'En marcha'),
        ...(this.hooks.jump() ? [h('button.map-leap', { type: 'button', onclick: () => this.leap() }, keycap('T'), 'Teletransportarme aquí')] : [])));
    } else parts.push(h('p.map-lead', {}, 'Haz clic en el mapa o elige un sitio para marcar el destino.'));
    if (this.hooks.zones?.()) parts.push(h('div.map-zones', {}, h(this.zoned ? 'button.plain.on' : 'button.plain', { type: 'button', ariaPressed: `${this.zoned}`, onclick: () => this.showZones(!this.zoned) }, this.zoned ? 'Ocultar zonas' : 'Ver quién manda'), this.zoned ? zoneKey() : null));
    parts.push(this.search, this.list, h('footer', {}, keycap('Espacio'), 'dónde estoy', keycap('X'), 'quitar destino'));
    this.panel.replaceChildren(...parts);
    this.fill();
    this.list.scrollTop = scroll;
    this.dirty = true;
  }

  private zoned = false;

  /** Pinta o quita el reparto de la ciudad; `wide`, alejándose hasta verla entera. */
  showZones(on: boolean, wide = false): void {
    this.zoned = on;
    if (wide) {
      this.wanted.scale = this.least() * 1.5;
      this.keepInside();
    }
    this.render();
  }

  /** Lo que se busca, con las propiedades y los negocios por delante. */
  private find(): Place[] {
    const { premises: { owned, sale }, estate, homes, sale: houses } = this.hooks.now();
    const plain = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const word = plain(this.search.value.trim());
    const shops = word.length < 2 ? [] : [...estate, ...homes, ...owned, ...sale, ...houses].filter((p) => plain(`${p.name} ${p.note}`).includes(word));
    return [...shops, ...this.city.find(this.search.value).filter((p) => !shops.some((s) => plain(s.name) === plain(p.name)))];
  }

  /** Lista de sitios, o lo que se haya buscado. */
  private fill(): void {
    const { me, cars, jobs, estate, homes, premises, hauls, sale } = this.hooks.now();
    const far = (p: Vec2): number => Math.hypot(p.x - me.x, p.z - me.z);
    const list = (title: string, places: readonly Place[]): HTMLElement | null => (places.length === 0 ? null : h('section', {}, h('h3', {}, title),
      ...places.map((p) => h('button.map-place', { type: 'button', onclick: () => this.go(p) }, h('span', {}, p.name, p.when ? h('em', p.away ? {} : { className: 'now' }, p.away ? `A veces, ${p.when}` : 'Ahora mismo') : p.note ? h(p.warn ? 'em.warn' : 'em', {}, p.note) : null), h('small', {}, distanceLabel(far(p)))))));
    const near = (places: readonly Place[]): Place[] => [...places].sort((a, b) => far(a) - far(b));
    if (this.search.value.trim()) {
      const found = this.find();
      this.list.replaceChildren(list('Resultados', found) ?? h('p', {}, 'No hay ningún sitio con ese nombre en esta parte de la ciudad.'));
      return;
    }
    const own = cars.map((c, i): Place => ({ name: i ? `Tu coche ${i + 1}` : 'Tu coche', kind: 'car', x: c.x, z: c.z }));
    this.list.replaceChildren(...[list('Encargo', jobs.map((j): Place => ({ ...j, kind: 'job' }))), list('Tus propiedades', [...estate, ...homes, ...premises.owned]), list('Transportes y distribuidores', hauls), list('Negocios en venta', near(premises.sale)), list('Casas, pisos y garajes en venta', near(sale)), list('Tus vehículos', own), list('Gente y sucesos', near(this.city.places.filter((p) => p.kind === 'people')).sort((a, b) => Number(a.away ?? false) - Number(b.away ?? false))), list('Comercios', near(this.city.places.filter((p) => SHOPS.has(p.kind)))), list('Locales cercanos', near(this.city.locals).slice(0, 15)), list('Monumentos', near(this.city.places.filter((p) => !SHOPS.has(p.kind) && p.kind !== 'people')))].filter((n) => n !== null));
  }

  // ------------------------------------------------------------------- dibujo

  private start(): void {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    const loop = (now: number): void => {
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.tick(dt);
      if (this.open) this.raf = requestAnimationFrame(loop);
    };
    this.tick(0);
    this.raf = requestAnimationFrame(loop);
  }

  /** Un paso de la animación; las pruebas lo llaman a mano. */
  tick(dt: number): void {
    this.measure();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const before = this.progress;
    if (this.opening) this.progress = calm ? 1 : Math.min(1, this.progress + dt / OPEN_S);
    else this.progress = calm ? 0 : Math.max(0, this.progress - dt / CLOSE_S);
    if (this.opening && this.progress > 0.62) this.root.classList.add('in');
    if (!this.opening && this.progress === 0) {
      this.root.hidden = true;
      return;
    }
    if (this.held.size > 0) {
      const step = (620 * dt) / this.wanted.scale;
      for (const code of this.held) {
        this.wanted.x += PAN[code]![0] * step;
        this.wanted.z += PAN[code]![1] * step;
      }
      this.keepInside();
    }
    const k = calm ? 1 : 1 - Math.exp(-14 * dt);
    const drift = Math.abs(this.wanted.x - this.at.x) * this.at.scale + Math.abs(this.wanted.z - this.at.z) * this.at.scale + Math.abs(this.wanted.scale / this.at.scale - 1) * 400;
    if (drift > 0.2) {
      this.at.x = mix(this.at.x, this.wanted.x, k);
      this.at.z = mix(this.at.z, this.wanted.z, k);
      this.at.scale = mix(this.at.scale, this.wanted.scale, k);
      this.dirty = true;
      this.hover(-1, -1);
    }
    if (this.drawn < 1 || this.dropped < 1) {
      this.drawn = calm ? 1 : Math.min(1, this.drawn + dt / DRAW_S);
      this.dropped = calm ? 1 : Math.min(1, this.dropped + dt / 0.35);
      this.dirty = true;
    }
    const moving = drift > 0.2 || this.progress < 1 || (this.drag !== null && this.drag.moved >= 5);
    if (this.moving && !moving) this.dirty = true;
    this.moving = moving;
    // Quieto no se vuelve a dibujar.
    if (!this.dirty && before === this.progress && this.version === this.city.version) return;
    this.dirty = false;
    this.version = this.city.version;
    this.draw();
  }

  private draw(): void {
    const { ctx, width, height, ratio, progress } = this;
    const now = this.hooks.now();
    const flying = progress < 1;
    const e = smooth(progress);
    /** Vuelo: máximo a mitad de camino, nada en los extremos. */
    const lift = Math.sin(Math.PI * e);
    const rest = this.resting();
    let view = rest;
    if (flying && this.from) {
      const { view: small, rect } = this.from;
      const [ex, ey] = toScreen(rest, small.x, small.z);
      const turn = Math.atan2(Math.sin(small.angle), Math.cos(small.angle));
      view = {
        x: small.x, z: small.z,
        px: mix(rect.left + small.px, ex, e), py: mix(rect.top + small.py, ey, e),
        scale: Math.exp(mix(Math.log(small.scale), Math.log(rest.scale), e)) * (1 - 0.3 * lift), angle: turn * (1 - e),
      };
      // El hueco crece antes que el vuelo, para que se vea la ciudad inclinada.
      const wide = smooth(Math.min(1, progress * 1.5));
      const inset = [rect.top, width - rect.right, height - rect.bottom, rect.left].map((v) => `${(v * (1 - wide)).toFixed(1)}px`).join(' ');
      this.root.style.clipPath = `inset(${inset} round ${(6 * (1 - e)).toFixed(1)}px)`;
      this.canvas.style.transform = `perspective(${Math.round(height * 1.1)}px) rotateX(${(lift * 54).toFixed(2)}deg) scale(${(1 + lift * 0.7).toFixed(3)})`;
      this.root.style.setProperty('--lift', lift.toFixed(3));
      this.city.stamp(ctx, view, width, height, ratio, true);
    } else {
      this.root.style.clipPath = '';
      this.canvas.style.transform = '';
      this.root.style.setProperty('--lift', '0');
      this.city.stamp(ctx, view, width, height, ratio);
    }
    const ink = clamp((progress - 0.72) / 0.28, 0, 1);
    const zones = this.zoned ? this.hooks.zones?.() : null;
    if (zones) drawZones(ctx, view, zones, ink);
    const taken: DOMRectReadOnly[] = [];
    const marks = this.city.places.filter((p) => this.shown(p, rest.scale)).map((p, i) => ({ p, at: toScreen(view, p.x, p.z), late: (i % 14) * 0.012 }));
    for (const { at: [x, y] } of marks) taken.push(new DOMRectReadOnly(x - 11, y - 11, 22, 22));
    const offers: readonly Place[] = this.selling(rest.scale) ? [...now.sale, ...now.premises.sale] : [];
    const mine: readonly Place[] = [...now.premises.owned, ...now.estate, ...now.homes];
    for (const some of [offers, mine]) for (const b of some) {
      const [x, y] = toScreen(view, b.x, b.z);
      taken.push(new DOMRectReadOnly(x - 13, y - 13, 26, 26));
    }
    this.city.names(ctx, view, width, height, ink, taken, this.moving);

    const { hunt } = this.hooks.now();
    if (hunt) drawHunt(ctx, view, hunt);

    // Las rutas que no se han elegido quedan debajo, apagadas.
    const top = this.hovered >= 0 ? this.hovered : this.chosen;
    const thick = clamp(3 + rest.scale * 1.3, 4.5, 9);
    this.plans.forEach((p, i) => { if (i !== top) { ctx.globalAlpha = 0.6 * ink; drawRoute(ctx, view, p.points, p.drive, thick * 0.7, INK.other); ctx.globalAlpha = 1; } });
    const best = this.plans[top];
    if (best) drawRoute(ctx, view, best.points, best.drive, thick, INK.route, this.hovered >= 0 ? 1 : smooth(this.drawn));

    for (const { p, at: [x, y], late } of marks) {
      // Caen uno detrás de otro cuando la ciudad ya se está posando.
      const t = this.opening ? spring((progress - 0.62 - late) / 0.2) : progress;
      if (t <= 0 || x < -20 || y < -20 || x > width + 20 || y > height + 20) continue;
      drawMark(ctx, p.kind, x, y - (1 - Math.min(1, t)) * 26, (SHOPS.has(p.kind) ? 23 : 19) * Math.max(0.01, t) * (p === this.over ? 1.25 : 1), p === this.over);
    }
    ctx.globalAlpha = ink;
    for (const b of offers) drawProperty(ctx, b, ...toScreen(view, b.x, b.z), b === this.over ? 25 : 20, b === this.over);
    ctx.globalAlpha = 1;
    for (const b of mine) drawProperty(ctx, b, ...toScreen(view, b.x, b.z), b === this.over ? 30 : 25, b === this.over);
    for (const t of now.hauls) drawMark(ctx, t.kind, ...toScreen(view, t.x, t.z), t === this.over ? 26 : 21, t === this.over);
    for (const c of now.cars) drawMark(ctx, 'car', ...toScreen(view, c.x, c.z), 24);
    for (const j of now.jobs) drawMark(ctx, 'job', ...toScreen(view, j.x, j.z), 28);
    if (this.target) {
      const [x, y] = toScreen(view, this.target.x, this.target.z);
      drawPin(ctx, x, y - (1 - spring(this.dropped)) * 60, 32);
    }
    const [mx, my] = toScreen(view, now.me.x, now.me.z);
    drawArrow(ctx, mx, my, Math.atan2(now.facing.x, -now.facing.z) + view.angle, mix(20, 27, e));
  }
}
