import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';

import { clearPersistedQueries, persistQueryCache, restoreQueryCache } from '../queryPersistence';

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

describe('query persistence', () => {
  it('keeps the person’s data across launches, but not server health', async () => {
    const before = new QueryClient();
    const stop = persistQueryCache(before);
    before.setQueryData(['assessments', 'score', 'u1'], { score: 81 });
    before.setQueryData(['health', 'ready'], { status: 'ok' });
    jest.advanceTimersByTime(1100);
    stop();
    await Promise.resolve();

    const after = new QueryClient();
    await restoreQueryCache(after);
    expect(after.getQueryData(['assessments', 'score', 'u1'])).toEqual({ score: 81 });
    expect(after.getQueryData(['health', 'ready'])).toBeUndefined();
  });

  it('forgets everything on sign-out', async () => {
    const client = new QueryClient();
    client.setQueryData(['assessments', 'score', 'u1'], { score: 81 });
    await AsyncStorage.setItem('kinetra.query-cache', '{"bad":true}');
    await clearPersistedQueries(client);
    expect(client.getQueryData(['assessments', 'score', 'u1'])).toBeUndefined();
    expect(await AsyncStorage.getItem('kinetra.query-cache')).toBeNull();
  });

  it('drops a saved cache it cannot read', async () => {
    await AsyncStorage.setItem('kinetra.query-cache', 'not json');
    await restoreQueryCache(new QueryClient());
    expect(await AsyncStorage.getItem('kinetra.query-cache')).toBeNull();
  });
});
