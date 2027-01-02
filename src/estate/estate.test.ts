import { describe, expect, it } from 'vitest';
import { PIECES, pieceOf, USED } from './catalog';
import { Shell, MOST, type Placed } from './decor';
import { Estate, stockDecor } from './estate';
import { listingOf, LISTINGS } from './listings';

const purse = (money: number) => { const p = { money, pay: (n: number): boolean => { if (n > p.money) return false; p.money -= n; return true; } }; return p; };
const home = (id = 'sorapan') => {
  const listing = listingOf(id)!;
  const estate = new Estate();
  const wallet = purse(5_000_000);
  estate.buy(listing, wallet.pay);
  return { listing, estate, wallet };
};

describe('Comprar y vender viviendas', () => {
  it('cuesta su precio, la primera es el domicilio y no se compra dos veces', () => {
    const estate = new Estate();
    const [cheap, other] = [listingOf('sanguino')!, listingOf('leal')!];
    const wallet = purse(cheap.price + 10);
    expect(estate.buy(cheap, wallet.pay)).toBe(true);
    expect(wallet.money).toBe(10);
    expect(estate.main).toBe('sanguino');
    expect(estate.buy(cheap, purse(1e9).pay)).toBe(false);
    expect(estate.buy(other, wallet.pay)).toBe(false);
    expect(estate.has('leal')).toBe(false);
  });

  it('al vender se recupera parte, los muebles van al almacén y el domicilio pasa a otra', () => {
    const { listing, estate } = home();
    estate.buy(listingOf('leal')!, () => true);
    const got = estate.sell(listing);
    expect(got).toBeGreaterThan(listing.price * 0.7);
    expect(got).toBeLessThan(listing.price);
    expect(estate.stored).toBe(listing.items.length);
    expect(estate.main).toBe('leal');
  });

  it('las gamas se pagan de menos a más', () => {
    const top = (tier: string): number[] => LISTINGS.filter((l) => l.tier === tier).map((l) => l.price);
    for (const [a, b] of [['economica', 'media'], ['media', 'lujo'], ['lujo', 'atico']] as const) expect(Math.max(...top(a)) * 2).toBeLessThan(Math.min(...top(b)));
  });
});

describe('Decorar', () => {
  const plant: Placed = { piece: 'cactus', x: 0, z: 0, turn: 0, tint: 0 };

  it('nada se cobra hasta confirmar, y cancelar no deja rastro', () => {
    const { listing, estate, wallet } = home();
    const before = wallet.money;
    const draft = estate.draft(listing)!;
    const bed = draft.items.find((o) => o.piece === 'cama-doble')!;
    draft.remove(bed);
    draft.finish(null, { paint: 'terracota' });
    expect(wallet.money).toBe(before);
    expect(estate.decorOf(listing)).toEqual(stockDecor(listing));
    expect(draft.cost).toBeGreaterThan(0);
  });

  it('se cobra de una vez; sin dinero, la casa queda como estaba', () => {
    const { listing, estate } = home();
    const draft = estate.draft(listing)!;
    expect(draft.add({ piece: 'planta', x: 7.9, z: 9.75, turn: 0, tint: 0 })).toBeNull();
    expect(draft.cost).toBe(pieceOf('planta')!.price);
    expect(estate.commit(draft, () => false)).toBe(false);
    expect(estate.decorOf(listing).items).toHaveLength(listing.items.length);
    const wallet = purse(10_000);
    expect(estate.commit(draft, wallet.pay)).toBe(true);
    expect(wallet.money).toBe(10_000 - pieceOf('planta')!.price);
    expect(estate.decorOf(listing).items).toHaveLength(listing.items.length + 1);
  });

  it('lo retirado va al almacén, vuelve gratis y sirve en otra casa', () => {
    const { listing, estate } = home();
    const draft = estate.draft(listing)!;
    const sofa = draft.items.find((o) => o.piece === 'sofa-tres')!;
    draft.remove(sofa);
    expect(draft.cost).toBe(0);
    expect(estate.commit(draft, () => false)).toBe(true);
    expect(estate.store.get('sofa-tres:1')).toBe(1);
    const again = estate.draft(listing)!;
    expect(again.add({ ...sofa })).toBeNull();
    expect(again.cost).toBe(0);
    estate.commit(again, () => false);
    expect(estate.stored).toBe(0);
  });

  it('lo retirado sin haberlo pagado no se queda en el almacén', () => {
    const { listing, estate } = home();
    const draft = estate.draft(listing)!;
    draft.add({ piece: 'planta', x: 7.9, z: 9.75, turn: 0, tint: 0 });
    draft.remove(draft.items.at(-1)!);
    estate.commit(draft, () => false);
    expect(estate.stored).toBe(0);
  });

  it('no atraviesa muros, puertas ni muebles, ni cierra el paso', () => {
    const { listing, estate } = home();
    const draft = estate.draft(listing)!;
    const n = draft.items.length;
    expect(draft.add({ piece: 'mesa-comer', x: 3, z: 8, turn: 0, tint: 0 })).toBe('muro');
    expect(draft.add({ piece: 'planta', x: 5, z: 5.9, turn: 0, tint: 0 })).toBe('puerta');
    expect(draft.add({ piece: 'planta', x: 5.7, z: 9.6, turn: 0, tint: 0 })).toBe('mueble');
    expect(draft.add({ piece: 'planta', x: -1, z: 9.6, turn: 0, tint: 0 })).toBe('fuera');
    expect(draft.items).toHaveLength(n);
  });

  it('lo que va sobre una mesa se mueve y se retira con ella', () => {
    const { listing, estate } = home();
    const draft = estate.draft(listing)!;
    const table = draft.items.find((o) => o.piece === 'mesa-comer')!;
    expect(draft.add({ ...plant, x: table.x, z: table.z })).toBeNull();
    expect(draft.move(table, { x: table.x, z: table.z + 0.1, turn: table.turn })).toBeNull();
    const pot = draft.items.find((o) => o.piece === 'cactus')!;
    expect(pot.z).toBeCloseTo(table.z + 0.1, 5);
    draft.remove(draft.items.find((o) => o.piece === 'mesa-comer')!);
    expect(draft.items.some((o) => o.piece === 'cactus')).toBe(false);
  });

  it('sustituir respeta el sitio, y deshacer vuelve atrás', () => {
    const { listing, estate } = home();
    const draft = estate.draft(listing)!;
    const before = JSON.stringify(draft.decor);
    const bed = draft.items.find((o) => o.piece === 'cama-doble')!;
    expect(draft.swap(bed, { piece: 'cama-sola', tint: 0 })).toBeNull();
    expect(draft.undo()).toBe(true);
    expect(JSON.stringify(draft.decor)).toBe(before);
    expect(draft.undo()).toBe(false);
  });

  it('pintar cuesta según los metros y volver al color de antes no cuesta', () => {
    const { listing, estate } = home();
    const draft = estate.draft(listing)!;
    draft.finish('dormitorio', { paint: 'noche' });
    const one = draft.cost;
    draft.finish(null, { paint: 'noche' });
    expect(draft.cost).toBeGreaterThan(one);
    for (const r of listing.plan.rooms) draft.finish(r.id, { paint: stockDecor(listing).looks[r.id]!.paint });
    expect(draft.cost).toBe(0);
  });

  it('lo usado se vende por menos de lo que costó', () => {
    const { listing, estate } = home();
    estate.sell(listing);
    expect(estate.sellPiece({ piece: 'sofa-tres', tint: 1 })).toBe(Math.round(pieceOf('sofa-tres')!.price * USED));
    expect(estate.sellPiece({ piece: 'sofa-tres', tint: 1 })).toBe(0);
  });
});

describe('Guardar las viviendas', () => {
  it('se recupera igual', () => {
    const { listing, estate } = home();
    const draft = estate.draft(listing)!;
    draft.add({ piece: 'planta', x: 7.9, z: 9.75, turn: 45, tint: 1 });
    draft.finish('salon', { paint: 'terracota', floor: 'nogal' });
    draft.light('ambar');
    estate.commit(draft, () => true);
    estate.wake = true;
    estate.inside = listing.id;
    estate.outfits.push({ name: 'Traje', outfit: { shirt: 3 } });
    const back = new Estate();
    back.load(JSON.parse(JSON.stringify(estate.save())));
    expect(back.save()).toEqual(estate.save());
  });

  it('un mueble desconocido o mal puesto no rompe la partida', () => {
    const { listing, estate } = home();
    const saved = estate.save();
    saved.homes[0]!.items.push('no-existe|1|1|0|0', 'planta|-4|2|0|0', 'planta|x|2|0|0', 'planta|1|1|0|99');
    saved.homes.push({ ...saved.homes[0]!, id: 'derribada' });
    const back = new Estate();
    back.load(saved);
    expect(back.decorOf(listing).items).toHaveLength(listing.items.length);
    expect(back.store.get('planta:0')).toBe(1);
    expect(back.owned).toHaveLength(1);
  });

  it('en el peor caso ocupa poco', () => {
    const estate = new Estate();
    for (const l of LISTINGS) estate.buy(l, () => true);
    const saved = estate.save();
    for (const h of saved.homes) h.items = Array.from({ length: MOST }, () => 'armario-corredera|12.345|10.555|345|3');
    saved.store = Object.fromEntries(PIECES.flatMap((p) => p.tints.map((_, i) => [`${p.id}:${i}`, 9])));
    expect(JSON.stringify(saved).length).toBeLessThan(40_000);
  });
});

describe('Casa vacía', () => {
  it('cabe la misma cosa en la misma casa siempre igual', () => {
    for (const l of LISTINGS) expect(new Shell(l.plan, l.fixed).faults(l.items), l.id).toBeNull();
  });
});
