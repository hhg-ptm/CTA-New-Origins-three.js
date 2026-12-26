/**
 * Para revisar la calle desde la consola: pasa un rato en cada sitio y cuenta los roces entre coches, los que llevan
 * parados mucho sin semáforo y quién pisa la calzada fuera de un paso.
 * const { calle } = await import('/CTA-New-Origins-three.js/tools/calle.js'); await calle([[-79, 137]])
 */
export async function calle(spots, rounds = 120) {
  const C = window.__cta;
  const out = { roces: [], atascos: 0, coches: 0, gente: 0, fuera: 0, por: {}, donde: [] };
  for (const [x, z] of spots) {
    C.teleport(x, z);
    await new Promise((done) => { setTimeout(done, 1200); });
    C.advance(120);
    let before = C.state().traffic;
    const held = new Map();
    for (let k = 0; k < rounds; k += 1) {
      C.advance(12);
      // El camino se busca entre fotogramas: hay que dejarle sitio.
      if (k % 10 === 0) await new Promise((done) => { setTimeout(done, 0); });
      const s = C.state();
      s.traffic.forEach((c, i) => {
        const p = before[i];
        if (!c.out || c.stage !== 'drive' || c.driver === null) return;
        out.coches += 1;
        const mark = held.get(i);
        if (!mark || c.red || Math.hypot(mark.x - c.x, mark.z - c.z) > 1) held.set(i, { x: c.x, z: c.z, n: 0 });
        else if ((mark.n += 1) > 60) out.atascos += 1;
        if (!p.out || c.health >= p.health || Math.hypot(c.x - p.x, c.z - p.z) > 5) return;
        const near = s.traffic.filter((o, j) => j !== i && o.out).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
        const gap = near ? Math.hypot(near.x - c.x, near.z - c.z) : 99;
        out.roces.push(`${c.kind} ${c.x},${c.z} ${c.speed} con ${gap < 9 ? `${near.kind} ${near.stage} ${near.x},${near.z} ${near.speed}` : 'algo fijo'}`);
      });
      for (const a of s.npcs) {
        if (a.floor || !a.alive || C.agent(a.id)?.seat || !C.agent(a.id)?.goal) continue;
        out.gente += 1;
        if (!C.jaywalk(a.x, a.z)) continue;
        out.fuera += 1;
        out.por[a.act] = (out.por[a.act] ?? 0) + 1;
        if (k % 20 === 0 && out.donde.length < 30) out.donde.push(`${a.id} ${a.act} ${a.x},${a.z}`);
      }
      before = s.traffic;
    }
  }
  return out;
}
