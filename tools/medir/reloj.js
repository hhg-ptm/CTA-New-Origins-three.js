// Reloj, azar, fotogramas y temporizadores bajo control. Solo pruebas.
(() => {
  const real = { now: performance.now.bind(performance), st: window.setTimeout.bind(window), raf: window.requestAnimationFrame.bind(window) };
  const mul = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let calls = 0; let gen = mul(12345); Math.random = () => { calls += 1; return gen(); }; globalThis.__rnd3 = mul(999);
  let clock = 1000, id = 1; const EPOCH = 1.79e12;
  performance.now = () => clock; Date.now = () => EPOCH + clock;
  const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(EPOCH + clock); } static now() { return EPOCH + clock; } };
  let rafs = []; const timers = new Map(); let idles = new Map();
  window.requestAnimationFrame = (f) => { rafs.push({ id: ++id, f }); return id; };
  window.cancelAnimationFrame = (k) => { rafs = rafs.filter((r) => r.id !== k); };
  window.setTimeout = (f, ms = 0, ...a) => { timers.set(++id, { at: clock + Math.max(1, ms || 0), f, a, n: id }); return id; };
  window.setInterval = (f, ms = 0, ...a) => { timers.set(++id, { at: clock + Math.max(1, ms), f, a, n: id, every: Math.max(1, ms) }); return id; };
  window.clearTimeout = window.clearInterval = (k) => { timers.delete(k); };
  window.requestIdleCallback = (f) => { idles.set(++id, f); return id; }; window.cancelIdleCallback = (k) => idles.delete(k);
  let busy = 0, last = real.now(); const track = (p) => { busy += 1; const end = () => { busy -= 1; last = real.now(); }; p.then(end, end); return p; };
  const wrap = (o, k) => { const was = o[k]; o[k] = function (...a) { return track(was.apply(this, a)); }; };
  wrap(window, 'fetch'); for (const k of ['arrayBuffer', 'blob', 'text', 'json']) wrap(Response.prototype, k); wrap(window, 'createImageBitmap');
  const toBlob = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (cb, ...a) { track(new Promise((r) => toBlob.call(this, (b) => { cb(b); r(); }, ...a))); };
  const W = window.Worker; window.Worker = class extends W { constructor(...a) { super(...a); last = real.now(); this.addEventListener('message', (e) => { last = real.now(); /* Sin sonido: gasta azar del juego según lleguen a tiempo las muestras o no. */ if (e.data?.channels) e.stopImmediatePropagation(); }); } };
  const ge = WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? null : ge.call(this, n); };
  const ch = new MessageChannel(); const q = []; ch.port1.onmessage = () => q.shift()(); const turn = () => new Promise((r) => { q.push(r); ch.port2.postMessage(0); });
  const rest = (ms) => new Promise((r) => real.st(r, ms));
  const settle = async (quiet = 0) => { for (;;) { await turn(); await turn(); if (busy) { await rest(1); continue; } if (quiet && real.now() - last < quiet) { await rest(4); continue; } return; } };
  // Un sombreador que no enlaza no avisa: lo que pinta desaparece sin más.
  const programs = []; const link = WebGL2RenderingContext.prototype.linkProgram; WebGL2RenderingContext.prototype.linkProgram = function (p) { link.call(this, p); programs.push([this, p]); };
  const unlinked = () => programs.filter(([gl, p]) => gl.isProgram(p) && !gl.getProgramParameter(p, gl.LINK_STATUS)).map(([gl, p]) => `Sombreador roto: ${gl.getProgramInfoLog(p).slice(0, 200)}`);
  const errors = []; window.addEventListener('error', (e) => errors.push(e.message)); window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  const one = async (quiet) => {
    await settle(quiet); clock += 1000 / 60;
    for (;;) { const due = [...timers].filter(([, t]) => t.at <= clock).sort((a, b) => a[1].at - b[1].at || a[1].n - b[1].n)[0]; if (!due) break; const [k, t] = due; if (t.every) t.at += t.every; else timers.delete(k); if (typeof t.f === 'function') t.f(...t.a); await turn(); }
    const now = [...idles.values()]; idles = new Map(); for (const f of now) { f({ didTimeout: false, timeRemaining: () => 10 }); await turn(); }
    const list = rafs; rafs = []; for (const r of list) r.f(clock);
  };
  window.__h = {
    real, errors, unlinked, settle, get calls() { return calls; }, get clock() { return clock; },
    async frames(n, quiet = 0) { for (let i = 0; i < n; i += 1) await one(quiet); },
    async boot() { const guest = () => document.querySelector('[data-enter="guest"]')?.click(); while (!window.__cta) { guest(); await one(20); await rest(2); } guest(); for (let i = 0; i < 4000 && !document.querySelector('#loading.gone') && document.querySelector('#loading'); i += 1) await one(8); },
    async quiet(max = 3000) { let n = 0; for (; n < max; n += 1) { await one(3); if (!idles.size) { await settle(30); if (!idles.size) break; } } return n; },
    seed(k) { gen = mul(k); calls = 0; },
    // Cargar ocupa un fotograma más o menos según el equipo: la partida empieza siempre a la misma hora.
    async align(at) { clock = at; await one(20); },
    key(code, down) { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code.replace(/^Key/, '').toLowerCase(), bubbles: true, cancelable: true })); },
    async tap(code) { this.key(code, true); await one(); this.key(code, false); await one(); },
    // Imagen del último dibujo: se repite dentro de la misma tarea para que el lienzo siga vivo.
    shot() { return document.querySelector('#viewport canvas').toDataURL('image/png'); },
    async frameShot() { await settle(); clock += 1000 / 60; const list = rafs; rafs = []; for (const r of list) r.f(clock); return this.shot(); },
    state() { const s = window.__cta.state(); delete s.draws; delete s.triangles; delete s.fps; return JSON.stringify({ ...s, calls, dom: document.querySelector('#ui').innerHTML.replace(/blob:[^"')]+|data:image[^"')]+/g, 'IMG').length }); },
  };
})();
