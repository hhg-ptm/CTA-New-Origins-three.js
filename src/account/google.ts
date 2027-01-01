import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, deleteUser, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, reauthenticateWithPopup, signInWithPopup, signOut, type User,
} from 'firebase/auth';
import { EMULATED, project } from './project';
import type { Accounts, Player } from './talk';

/** Este archivo trae Firebase: solo se importa cuando alguien va a usar su cuenta. */
export const app = initializeApp(project);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
if (EMULATED) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
auth.languageCode = 'es';

const google = (): GoogleAuthProvider => {
  const provider = new GoogleAuthProvider();
  // Que deje elegir cuenta: en un ordenador compartido, la última no tiene por qué ser la suya.
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
};
const playerOf = ({ uid, displayName }: User): Player => ({ id: uid, name: displayName?.split(' ')[0] ?? '' });

export const accounts: Accounts = {
  async current() {
    await auth.authStateReady();
    return auth.currentUser && playerOf(auth.currentUser);
  },
  signIn: async () => playerOf((await signInWithPopup(auth, google())).user),
  signOut: () => signOut(auth),
  async confirm() {
    if (auth.currentUser) await reauthenticateWithPopup(auth.currentUser, google());
  },
  async remove() {
    if (auth.currentUser) await deleteUser(auth.currentUser);
  },
};

