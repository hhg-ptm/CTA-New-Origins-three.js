/** Dibujos sencillos para los rótulos de tienda, en un cuadro de 40 por 40 con el centro en (0, 0). */
type Pen = CanvasRenderingContext2D;
type Draw = (c: Pen) => void;

const path = (c: Pen, points: readonly (readonly [number, number])[], close = true): void => {
  c.beginPath();
  points.forEach(([x, y], i) => { if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); });
  if (close) c.closePath();
};
const solid = (c: Pen, points: readonly (readonly [number, number])[]): void => { path(c, points); c.fill(); };
const stroke = (c: Pen, points: readonly (readonly [number, number])[], width = 3): void => { c.lineWidth = width; path(c, points, false); c.stroke(); };
const disc = (c: Pen, x: number, y: number, rx: number, ry = rx): void => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
const ring = (c: Pen, x: number, y: number, r: number, width = 3, from = 0, to = Math.PI * 2): void => { c.lineWidth = width; c.beginPath(); c.arc(x, y, r, from, to); c.stroke(); };

const cutlery: Draw = (c) => { stroke(c, [[-9, 16], [-9, -2]], 4); for (const x of [-14, -9, -4]) stroke(c, [[x, -16], [x, -5]], 2.4); stroke(c, [[-14, -5], [-4, -5]], 3); stroke(c, [[9, 16], [9, -14]], 4); solid(c, [[9, -16], [15, -8], [14, 3], [9, 3]]); };
const mug: Draw = (c) => { solid(c, [[-13, -10], [7, -10], [5, 16], [-11, 16]]); ring(c, 9, 2, 6, 3, -1.4, 1.4); for (const x of [-10, -3, 4]) disc(c, x, -12, 5); };
const cup: Draw = (c) => { solid(c, [[-14, -4], [9, -4], [5, 11], [-10, 11]]); ring(c, 11, 1, 5, 3, -1.5, 1.5); stroke(c, [[-16, 15], [11, 15]], 3); for (const x of [-7, 0]) stroke(c, [[x, -8], [x + 3, -12], [x, -17]], 2.2); };
const cross: Draw = (c) => { c.fillRect(-5, -16, 10, 32); c.fillRect(-16, -5, 32, 10); };
const scissors: Draw = (c) => { stroke(c, [[-9, -16], [6, 8]], 3.4); stroke(c, [[9, -16], [-6, 8]], 3.4); ring(c, -8, 12, 5); ring(c, 8, 12, 5); };
const shirt: Draw = (c) => solid(c, [[-6, -14], [6, -14], [16, -7], [11, 1], [8, -1], [8, 16], [-8, 16], [-8, -1], [-11, 1], [-16, -7]]);
const shoe: Draw = (c) => { solid(c, [[-16, -8], [-7, -8], [2, 2], [14, 4], [16, 11], [-16, 11]]); c.fillRect(-16, 12, 8, 4); };
const book: Draw = (c) => { solid(c, [[-16, -11], [-1, -7], [-1, 13], [-16, 9]]); solid(c, [[16, -11], [1, -7], [1, 13], [16, 9]]); };
const glasses: Draw = (c) => { ring(c, -9, 2, 7); ring(c, 9, 2, 7); stroke(c, [[-2, 1], [2, 1]]); stroke(c, [[-16, 0], [-18, -7]], 2.4); stroke(c, [[16, 0], [18, -7]], 2.4); };
const loaf: Draw = (c) => { c.save(); c.rotate(-0.5); disc(c, 0, 0, 17, 8); c.restore(); };
const fish: Draw = (c) => { disc(c, -3, 0, 13, 7); solid(c, [[7, 0], [17, -9], [17, 9]]); };
const bed: Draw = (c) => { stroke(c, [[-16, -10], [-16, 13]], 4); stroke(c, [[16, 0], [16, 13]], 4); c.fillRect(-16, 2, 32, 6); disc(c, -9, -2, 5, 4); };
const leaf: Draw = (c) => { c.beginPath(); c.moveTo(-14, 14); c.quadraticCurveTo(-14, -14, 15, -15); c.quadraticCurveTo(15, 13, -14, 14); c.fill(); };
const pillars: Draw = (c) => { solid(c, [[-16, -6], [0, -16], [16, -6]]); for (const x of [-12, -4, 4, 12]) c.fillRect(x - 2, -4, 4, 14); c.fillRect(-16, 11, 32, 4); };
const wrench: Draw = (c) => { stroke(c, [[-10, 12], [6, -5]], 6); ring(c, 9, -9, 6, 4.5, 0.2, 5); };
const wheels: Draw = (c) => { ring(c, -10, 6, 7, 2.6); ring(c, 10, 6, 7, 2.6); stroke(c, [[-10, 6], [-4, -7], [6, -7], [0, 6], [-10, 6]], 2.4); stroke(c, [[10, 6], [5, -11], [9, -12]], 2.4); };
const phone: Draw = (c) => { c.fillRect(-9, -16, 18, 32); };
const tooth: Draw = (c) => solid(c, [[-11, -13], [-4, -15], [0, -12], [4, -15], [11, -13], [12, -3], [7, 15], [3, 15], [0, 3], [-3, 15], [-7, 15], [-12, -3]]);
const basket: Draw = (c) => { solid(c, [[-15, -3], [15, -3], [11, 14], [-11, 14]]); ring(c, 0, -3, 10, 3, Math.PI, 0); };
const glass: Draw = (c) => { solid(c, [[-10, -16], [10, -16], [6, 0], [2, 3], [2, 12], [-2, 12], [-2, 3], [-6, 0]]); c.fillRect(-9, 12, 18, 3); };
const cone: Draw = (c) => { solid(c, [[-9, -2], [9, -2], [0, 17]]); disc(c, 0, -8, 9); };
const gem: Draw = (c) => solid(c, [[-9, -12], [9, -12], [16, -3], [0, 15], [-16, -3]]);

export const GLYPHS: Record<string, Draw> = {
  restaurant: cutlery, deli: cutlery, sandwich: cutlery, kebab: cutlery, pizza: cutlery, burger: cutlery, tavern: mug, pub: glass, wine: glass, cafe: cup, tea: cup,
  pharmacy: cross, clinic: cross, hairdresser: scissors, clothes: shirt, laundry: shirt, shoes: shoe, books: book, stationery: book, optician: glasses, bakery: loaf, pastry: loaf,
  fish, hotel: bed, florist: leaf, greengrocer: leaf, bank: pillars, hardware: wrench, car: wheels, car_rental: wheels, bike: wheels, phone, computer: phone, dentist: tooth,
  super: basket, supermarket: basket, store: basket, icecream: cone, jewelry: gem,
};

/** Lo que pone debajo del nombre, si el nombre no lo dice ya. */
export const CAPTIONS: Record<string, string> = {
  restaurant: 'RESTAURANTE', tavern: 'BAR · TAPAS', pub: 'COPAS', cafe: 'CAFETERÍA', wine: 'VINOS', bakery: 'PANADERÍA', pastry: 'PASTELERÍA', hotel: 'HOTEL', clothes: 'MODA', laundry: 'LIMPIEZA EN SECO', shoes: 'CALZADOS', hairdresser: 'PELUQUERÍA',
  optician: 'ÓPTICA', jewelry: 'JOYERÍA', florist: 'FLORISTERÍA', greengrocer: 'FRUTERÍA', hardware: 'FERRETERÍA', butcher: 'CARNICERÍA', fish: 'PESCADERÍA', deli: 'PRODUCTOS DE LA TIERRA', books: 'LIBRERÍA', stationery: 'PAPELERÍA',
  dentist: 'CLÍNICA DENTAL', computer: 'INFORMÁTICA', furniture: 'MUEBLES', icecream: 'HELADERÍA', car: 'AUTOMÓVILES', bike: 'CICLOS',
};
