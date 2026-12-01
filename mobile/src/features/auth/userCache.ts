/**
 * The last /me the device saw, so a launch can open the app at once (and offline) while the session
 * is renewed in the background. Not a secret: the refresh token stays in tokenStorage (Keystore);
 * this holds what the profile screen shows. Removed on sign-out and account deletion.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Me } from '@/api/auth';

const KEY = 'kinetra.me';

export interface UserCache {
  get(): Promise<Me | null>;
  set(me: Me): Promise<void>;
  clear(): Promise<void>;
}

export const userCache: UserCache = {
  async get() {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      const me = raw ? (JSON.parse(raw) as Me) : null;
      return me && typeof me.id === 'string' ? me : null;
    } catch {
      return null;
    }
  },
  async set(me) {
    await AsyncStorage.setItem(KEY, JSON.stringify(me)).catch(() => undefined);
  },
  async clear() {
    await AsyncStorage.removeItem(KEY).catch(() => undefined);
  },
};
