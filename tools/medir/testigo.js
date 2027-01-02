(() => { let a = 7; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const marks = window.__marks = []; const note = (n) => marks.push([n, Math.round(performance.now())]);
  const raf = requestAnimationFrame.bind(window); const R = window.__r = { on: false, dt: [], cpu: [], at: [], prog: [], last: 0, sum: 0, lastT: 0 };
  window.requestAnimationFrame = (f) => raf((t) => { const s = performance.now(); if (s - R.lastT > 1.5 || t !== R.t) { if (R.on && R.t) { R.dt.push(t - R.t); R.at.push(R.t); R.cpu.push(R.sum); const i = window.__cta?.renderer.info; R.prog.push(i ? i.programs.length : 0); } R.t = t; R.sum = 0; } f(t); const e = performance.now(); R.sum += e - s; R.lastT = e; });
  addEventListener('DOMContentLoaded', () => { const ask = window.__manual ? 0 : setInterval(() => { const b = document.querySelector('[data-enter="guest"]'); if (b) { b.click(); clearInterval(ask); } else if (!document.querySelector('#loading')) clearInterval(ask); }, 20); note('html'); const l = document.querySelector('#loading'); new MutationObserver(() => { const n = l.querySelector('.now')?.textContent + (l.classList.contains('gone') ? ' FUERA' : ''); if (marks.at(-1)?.[0] !== n) note(n); }).observe(l, { subtree: true, childList: true, characterData: true, attributes: true }); });
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) (window.__long ??= []).push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch {}
  /**
   * Tiempo de gráfica de cada pasada, fotograma a fotograma, durante `secs` segundos. La escena se parte en lo opaco, lo
   * transparente y la resolución del suavizado (MSAA); las sombras, en lo quieto y lo móvil.
   */
  window.__gpu = (secs) => new Promise((done) => {
    const r = __cta.renderer, gl = r.getContext(), x = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!x) return done(null);
    const frames = []; let row = null, cur = null, name = null;
    const end = () => { if (cur) { gl.endQuery(x.TIME_ELAPSED_EXT); row.push([name, cur]); cur = null; name = null; } };
    const begin = (n) => { if (n === name) return; end(); name = n; cur = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, cur); };
    const { render, renderBufferDirect } = r, shadows = r.shadowMap.render, blit = gl.blitFramebuffer, passes = __cta.finish.passes;
    const who = (s) => { if (s === __cta.scene) return 'opaco'; const m = s.children[0]?.material; for (const k in passes) if (m === passes[k]) return k; return 'nubes'; };
    let depth = 0, main = false;
    r.shadowMap.render = function (lights, ...rest) {
      const due = this.needsUpdate && lights.length;
      if (!due || !main) return shadows.call(this, lights, ...rest);
      for (const light of lights) { if (!light.shadow.needsUpdate) continue; begin(light.intensity === 0 ? 'sombra quieta' : 'sombra móvil'); this.needsUpdate = true; shadows.call(this, [light], ...rest); }
      this.needsUpdate = false; begin('opaco');
    };
    r.renderBufferDirect = function (camera, scene, geometry, material, ...rest) { if (main && (name === 'opaco' || name === 'transparente')) begin(material.transparent ? 'transparente' : 'opaco'); return renderBufferDirect.call(this, camera, scene, geometry, material, ...rest); };
    gl.blitFramebuffer = function (...a) { if (main) begin('resolver MSAA'); return blit.apply(this, a); };
    r.render = function (s, c) {
      if (depth++) { render.call(this, s, c); depth -= 1; return; }
      const w = who(s); if (w === 'opaco') { main = true; } row ??= [];
      begin(w); render.call(this, s, c); end(); main = false; depth -= 1;
      if (w === 'join') { frames.push(row); row = null; }
    };
    setTimeout(() => {
      Object.assign(r, { render, renderBufferDirect }); r.shadowMap.render = shadows; delete gl.blitFramebuffer;
      setTimeout(() => {
        const bad = gl.getParameter(x.GPU_DISJOINT_EXT); const out = {};
        frames.slice(1).forEach((list, f, all) => { for (const [k, q] of list) ((out[k] ??= new Array(all.length).fill(0))[f] += gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); });
        done({ frames: Math.max(0, frames.length - 1), bad, passes: out });
      }, 400);
    }, secs * 1000);
  });
})();
