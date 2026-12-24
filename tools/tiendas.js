import { hoja } from './hoja.js';

/** Hoja con varias tiendas, por su número: desde la calle o, con `inside`, desde el mostrador. */
export async function tiendas(name, ids, inside, hour = 12, dist = inside ? 13 : 15, pitch = inside ? 50 : 24, turn = 14) {
  const root = '/CTA-New-Origins-three.js/src/world';
  const [{ CACERES }, { localToWorld }, { planOf, doorOf }] = await Promise.all([import(`${root}/zones/caceres.ts`), import(`${root}/building.ts`), import(`${root}/shops.ts`)]);
  const spots = ids.map((id) => {
    const b = CACERES.buildings.find((o) => o.id === id);
    const mid = localToWorld(b, b.x0 + b.w / 2, b.z0 + b.d);
    const ahead = localToWorld(b, b.x0 + b.w / 2, b.z0 + b.d + 1);
    const { client } = planOf(b);
    const at = inside ? localToWorld(b, b.x0 + client.x, b.z0 + client.z) : localToWorld(b, b.x0 + doorOf(b) + 0.6, b.z0 + b.d + 2.2);
    return [at.x, at.z, (Math.atan2(ahead.z - mid.z, ahead.x - mid.x) * 180) / Math.PI + turn, pitch, dist];
  });
  return hoja(name, spots, hour);
}
