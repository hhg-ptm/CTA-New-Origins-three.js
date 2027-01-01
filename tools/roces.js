/** Para revisar el tráfico desde la consola: circula un rato por varios sitios y devuelve cada golpe entre coches que no se mueve nadie a mano. */
export async function roces(spots, rounds = 200) {
  const C = window.__cta;
  const hits = [];
  for (const [x, z] of spots) {
    C.teleport(x, z);
    await new Promise((done) => { setTimeout(done, 900); });
    C.advance(90);
    let before = C.state().traffic;
    for (let k = 0; k < rounds; k += 1) {
      C.advance(10);
      const now = C.state().traffic;
      now.forEach((c, i) => {
        const p = before[i];
        if (!c.out || !p.out || c.stage === 'parked' || c.health >= p.health || Math.hypot(c.x - p.x, c.z - p.z) > 5) return;
        const near = now.filter((o, j) => j !== i && o.out).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
        hits.push(`${c.kind} ${c.stage} en ${c.x}, ${c.z} con ${near && Math.hypot(near.x - c.x, near.z - c.z) < 7 ? `${near.kind} ${near.stage} en ${near.x}, ${near.z}` : `algo fijo: ${JSON.stringify(C.probe(c.x, c.z, 2.6).solids)}`}; venía de ${p.x}, ${p.z}`);
      });
      before = now;
    }
  }
  return hits;
}
