import { mattersOf } from '../../empire/attention';
import { placeName } from '../../empire/catalog';
import type { Empire } from '../../empire/empire';
import { booksImage } from '../booksArt';
import { h } from '../dom';
import type { Page, Phone } from '../phone';
import { euros, label, para, row } from '../phoneKit';
import { pace, shiftCost, wealthStats, type Wealth } from '../studyScreen';

const TONE = '#7a5a2c';

/** Las cuentas de todo el negocio, en el móvil. */
export function moneyPage(empire: Empire, wealth: () => Wealth): Page {
  const line = (name: string, value: string): HTMLElement => h('div.ph-line', {}, h('span', {}, h('b', {}, name)), h('em', {}, value));
  return {
    title: 'Finanzas', tone: TONE, live: 2,
    body: () => {
      const now = empire.books.now(empire.total);
      const each = pace(empire);
      const { total, stats } = wealthStats(empire, wealth());
      return [
        h('img.ph-shot', { src: booksImage(empire.books.rows, now), alt: 'Ventas y gastos por jornada' }), h('div.ph-name', {}, h('b', {}, 'Lo que tienes'), h('em', {}, euros(total))),
        ...stats.map((s) => h('div.ph-stat', {}, h('span', {}, s.label), h('i', {}, h('u', { style: `width:${Math.round(Math.max(0.03, s.value) * 100)}%` })), h('em', {}, s.text))),
        line('Vendido esta jornada', euros(now.came)), line('Gastado esta jornada', euros(now.went)), line('Gasto fijo y sueldos', `${euros(shiftCost(empire))} por jornada`),
        ...(each === null ? [para('Al acabar la primera jornada sabrás si ganas o pierdes.')] : [line('Media de las últimas', `${each >= 0 ? '+' : '−'}${euros(Math.abs(each))}`)]),
      ];
    },
  };
}

/** Lo que pide atención, para lo alto de «Negocios». */
export function matterRows(phone: Phone, empire: Empire, open: (site: string) => Page): HTMLElement[] {
  const list = mattersOf(empire);
  if (list.length === 0) return [];
  return [label(`Avisos (${list.length})`), ...list.map((m) => {
    const b = m.site === null ? undefined : empire.of(m.site);
    return row({ title: m.text, sub: b ? placeName(b.site) : 'Las bandas', end: m.urgent ? 'Urgente' : '' }, () => { if (b) phone.go(open(b.site.id)); else phone.toast('Se arregla desde «Zonas».'); });
  })];
}
