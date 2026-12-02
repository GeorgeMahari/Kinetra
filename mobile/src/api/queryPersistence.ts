/**
 * Keeps the last server data on the device, so a launch shows Today at once (and offline) and the
 * network only refreshes it. Measured before this: about 4 s of loading screens on every launch.
 *
 * - Only finished, successful queries of the person's own data are kept (keys starting with
 *   'assessments' or 'onboarding'; every one of them carries the user id). Server health and the
 *   phone's own Health Connect reads are never stored.
 * - Restored data is stale by definition, so every screen refetches it on mount as usual.
 * - Saved at most once a second, dropped after MAX_AGE_MS, and when the app version changes (the
 *   shapes may have changed), and removed on sign-out.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dehydrate, hydrate, type QueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';

const KEY = 'kinetra.query-cache';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SAVE_DELAY_MS = 1000;
const PERSISTED_ROOTS = new Set(['assessments', 'onboarding']);

const buster = () => Constants.expoConfig?.version ?? 'dev';

interface Saved {
  buster: string;
  savedAt: number;
  state: ReturnType<typeof dehydrate>;
}

/** Restores the saved cache into `client`. Never throws: a bad entry is simply forgotten. */
export async function restoreQueryCache(client: QueryClient): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as Saved;
    if (saved.buster !== buster() || Date.now() - saved.savedAt > MAX_AGE_MS) {
      await AsyncStorage.removeItem(KEY);
      return;
    }
    hydrate(client, saved.state);
  } catch {
    await AsyncStorage.removeItem(KEY).catch(() => undefined);
  }
}

/** Saves the cache whenever it changes (debounced). Returns the unsubscribe function. */
export function persistQueryCache(client: QueryClient): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    timer = null;
    const state = dehydrate(client, {
      shouldDehydrateQuery: (q) =>
        q.state.status === 'success' && PERSISTED_ROOTS.has(String(q.queryKey[0])),
    });
    const saved: Saved = { buster: buster(), savedAt: Date.now(), state };
    AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => undefined);
  };
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' && event.type !== 'removed') return;
    if (!timer) timer = setTimeout(save, SAVE_DELAY_MS);
  });
  return () => {
    unsubscribe();
    if (timer) clearTimeout(timer);
  };
}

/** Forgets everything cached for the person (sign-out, deletion, expired session). */
export async function clearPersistedQueries(client: QueryClient): Promise<void> {
  client.clear();
  await AsyncStorage.removeItem(KEY).catch(() => undefined);
}
