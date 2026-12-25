import { describe, expect, it } from 'vitest';
import { CONTACTS, dial, Errands, forecast, Inbox, Ledger, newsOf, taxiFare } from './phone';

describe('Móvil', () => {
  it('los mensajes sin leer cuentan hasta que se abre la conversación, y la última va delante', () => {
    const box = new Inbox();
    box.add('Lola', 'Hola', '10:00');
    box.add('Paco', 'Buenas', '10:01');
    box.add('Lola', '¿Estás?', '10:02');
    expect(box.unread).toBe(3);
    expect(box.threads.map((t) => t.from)).toEqual(['Lola', 'Paco']);
    box.read('Lola');
    box.add('Lola', 'Sí', '10:03', true);
    expect(box.unread).toBe(1);
    for (let i = 0; i < 60; i += 1) box.add('Lola', `${i}`, '11:00');
    expect(box.of('Lola')!.texts).toHaveLength(40);
  });

  it('el banco junta lo que entra seguido por lo mismo', () => {
    const book = new Ledger();
    book.note('Caja', 10, '10:00', 1);
    book.note('Caja', 15, '10:00', 1.5);
    book.note('Taxi', -8, '10:01', 2);
    book.note('Taxi', -8, '10:09', 30);
    book.note('Nada', 0, '10:10', 31);
    expect(book.moves.map((m) => m.amount)).toEqual([-8, -8, 25]);
    expect(book.sums).toEqual({ came: 25, went: 16 });
  });

  it('los encargos llegan a su hora, aunque uno pida otro', () => {
    const list = new Errands();
    const got: string[] = [];
    list.after(1, () => { got.push('a'); list.after(1, () => got.push('b')); });
    list.update(0.5);
    expect(got).toEqual([]);
    list.update(0.6);
    expect(got).toEqual(['a']);
    list.update(1.1);
    expect(got).toEqual(['a', 'b']);
    expect(list.size).toBe(0);
  });

  it('cada número es de un solo contacto y el taxi sube de noche', () => {
    expect(new Set(CONTACTS.map((c) => c.number)).size).toBe(CONTACTS.length);
    expect(dial('112')?.id).toBe('help');
    expect(dial('999')).toBeNull();
    expect(taxiFare(2000, 23)).toBeGreaterThan(taxiFare(2000, 12));
  });

  it('el periódico no repite la misma noticia y saca primero la última', () => {
    const at = (kind: 'theft' | 'gunfire') => ({ kind, x: 0, z: 0 });
    const news = newsOf([at('theft'), at('gunfire'), at('gunfire')], () => 'Calle Pintores');
    expect(news).toHaveLength(2);
    expect(news[0]!.title).toBe('Disparos en plena calle · Calle Pintores');
    expect(forecast(15).degrees).toBeGreaterThan(forecast(4).degrees);
  });
});
