// Comprueba quién puede leer y escribir qué. Corre contra el emulador: no toca ningún proyecto de verdad.
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, setLogLevel, updateDoc } from 'firebase/firestore';

setLogLevel('silent');
let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-reglas', firestore: { rules: readFileSync(new URL('firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 } });
});
beforeEach(() => env.clearFirestore());
after(() => env.cleanup());

const ana = () => env.authenticatedContext('ana').firestore();
const luis = () => env.authenticatedContext('luis').firestore();
const nobody = () => env.unauthenticatedContext().firestore();
const copy = (more = {}) => ({ data: '{}', version: 1, saved: 1, at: serverTimestamp(), ...more });
const game = (rev = 1, more = {}) => copy({ rev, session: 'a', ...more });
const mine = (db, what = 'partidas', who = 'ana') => doc(db, what, who);

test('cada uno crea, lee, cambia y borra lo suyo', async () => {
  await assertSucceeds(setDoc(mine(ana()), game(1)));
  await assertSucceeds(getDoc(mine(ana())));
  await assertSucceeds(updateDoc(mine(ana()), game(2)));
  await assertSucceeds(setDoc(mine(ana(), 'copias'), copy()));
  await assertSucceeds(setDoc(mine(ana(), 'copias'), copy({ data: '{"b":1}' })));
  await assertSucceeds(getDoc(mine(ana(), 'copias')));
  await assertSucceeds(deleteDoc(mine(ana(), 'copias')));
  await assertSucceeds(deleteDoc(mine(ana())));
});

test('nadie lee ni toca lo de otro, con cuenta o sin ella', async () => {
  await setDoc(mine(ana()), game(1));
  for (const what of ['copias', 'rotas']) await assertSucceeds(setDoc(mine(ana(), what), copy()));
  for (const db of [luis(), nobody()]) for (const what of ['partidas', 'copias', 'rotas']) {
    await assertFails(getDoc(mine(db, what)));
    await assertFails(setDoc(mine(db, what), what === 'partidas' ? game(2) : copy()));
    await assertFails(deleteDoc(mine(db, what)));
    await assertFails(getDocs(collection(db, what)));
  }
  await assertFails(setDoc(mine(nobody(), 'partidas', 'nuevo'), game(1)));
  await assertFails(setDoc(mine(luis(), 'partidas', 'nuevo'), game(1)));
});

test('ni listar lo propio ni escribir en otro sitio', async () => {
  await assertFails(getDocs(collection(ana(), 'partidas')));
  await assertFails(setDoc(doc(ana(), 'otra', 'ana'), copy()));
  await assertFails(setDoc(doc(ana(), 'partidas', 'ana', 'dentro', 'x'), copy()));
});

test('quien se quedó atrás no pisa lo nuevo', async () => {
  await assertFails(setDoc(mine(ana()), game(5)));
  await setDoc(mine(ana()), game(1));
  await assertSucceeds(updateDoc(mine(ana()), game(2, { session: 'b' })));
  await assertFails(updateDoc(mine(ana()), game(2, { session: 'a' })));
  await assertFails(updateDoc(mine(ana()), game(4)));
  await assertFails(updateDoc(mine(ana()), game(1)));
  await assertSucceeds(updateDoc(mine(ana()), game(3)));
});

test('solo entra lo que escribe el juego', async () => {
  const bad = [
    { data: 7 }, { data: '' }, { data: 'x'.repeat(300001) }, { version: '1' }, { version: 0 }, { saved: 'ayer' }, { at: new Date(0) }, { rev: '1' }, { session: '' }, { session: 'x'.repeat(65) }, { correo: 'a@b.c' },
  ];
  for (const more of bad) await assertFails(setDoc(mine(ana()), game(1, more)));
  const { session: _, ...less } = game(1);
  await assertFails(setDoc(mine(ana()), less));
  await assertFails(setDoc(mine(ana(), 'copias'), game(1)));
  await assertSucceeds(setDoc(mine(ana()), game(1, { data: 'x'.repeat(300000) })));
});
