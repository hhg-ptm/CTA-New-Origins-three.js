import { connectFirestoreEmulator, deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { VERSION } from '../save/format';
import { app } from './google';
import { EMULATED } from './project';
import { closing, partingFetch } from './parting';
import type { Shelves } from './vault';

globalThis.fetch = partingFetch(globalThis.fetch.bind(globalThis), closing(), EMULATED ? /^http:\/\/127\.0\.0\.1:8080\// : /^https:\/\/firestore\.googleapis\.com\//);

// La versión ligera de Firestore: habla con la nube y nada más, que es lo que hace falta, y pesa la cuarta parte.
const db = getFirestore(app);
if (EMULATED) connectFirestoreEmulator(db, '127.0.0.1', 8080);

const PATIENCE_MS = 15_000;
/** Con la red atascada, una petición puede no contestar nunca. */
const soon = <T>(work: Promise<T>): Promise<T> => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(Object.assign(new Error('sin respuesta'), { code: 'unavailable' })), PATIENCE_MS);
  work.then(resolve, reject).finally(() => clearTimeout(timer));
});
/** Versión y fecha van aparte, para verlas en la consola sin abrir la partida. */
const sheet = (text: string) => {
  const { version, at } = JSON.parse(text) as { version?: unknown; at?: unknown };
  return { data: text, version: Number.isInteger(version) ? version : VERSION, saved: Number.isInteger(at) ? at : Date.now(), at: serverTimestamp() };
};
/** La que no se abre puede no ser ni JSON. */
const sheetOf = (text: string) => {
  try {
    return sheet(text);
  } catch {
    return { data: text, version: VERSION, saved: Date.now(), at: serverTimestamp() };
  }
};

export function shelvesOf(id: string): Shelves {
  const at = (what: string) => doc(db, what, id);
  return {
    async read() {
      const found = (await soon(getDoc(at('partidas')))).data();
      return found ? { text: String(found.data), rev: Number(found.rev), session: String(found.session) } : null;
    },
    async peek() {
      const found = (await soon(getDoc(at('partidas')))).data();
      return found ? { rev: Number(found.rev), session: String(found.session) } : null;
    },
    write: (text, rev, session) => soon(setDoc(at('partidas'), { ...sheetOf(text), rev, session })),
    async readSpare(what) {
      const found = (await soon(getDoc(at(what)))).data();
      return found ? String(found.data) : null;
    },
    writeSpare: (what, text) => soon(setDoc(at(what), sheetOf(text))),
    async erase() {
      for (const what of ['partidas', 'copias', 'rotas']) await soon(deleteDoc(at(what)));
    },
  };
}
