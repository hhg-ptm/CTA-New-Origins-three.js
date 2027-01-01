// @ts-expect-error -- el proyecto no lleva los tipos de Node.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (file: string): string => readFileSync(file, 'utf8');

it('lo que se publica de otros lleva su licencia', () => {
  const texts = read('public/licencias.txt');
  for (const name of Object.keys(JSON.parse(read('package.json')).dependencies)) expect(texts).toContain(name);
  for (const mark of ['three.js authors', 'Jake Archibald', 'Microsoft Corporation', 'TERMS AND CONDITIONS FOR USE']) expect(texts).toContain(mark);
});

it('los créditos citan las tres fuentes del mapa, y se llega a ellos desde el mapa y el menú', () => {
  const page = read('public/creditos.html');
  for (const source of ['openstreetmap.org/copyright', 'ODbL', 'scne.es', 'Dirección General del Catastro', 'licencias.txt']) expect(page).toContain(source);
  for (const file of ['src/ui/mapScreen.ts', 'src/ui/menu.ts']) expect(read(file)).toContain('creditos.html');
});
