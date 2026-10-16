import assert from 'node:assert/strict';
import test from 'node:test';
import { optimisticFavoriteChange } from '../apps/web/src/lib/favorites-state.js';

test('favorite update restores optimistic state after request and refetch failures', async () => {
  const previous = ['saved-a'];
  let current = previous;
  let refreshes = 0;
  await assert.rejects(
    optimisticFavoriteChange({
      previous,
      optimistic: ['saved-a', 'saved-b'],
      setItems: (items: string[]) => {
        current = items;
      },
      commit: async () => {
        throw new Error('network unavailable');
      },
      refresh: async () => {
        refreshes += 1;
        throw new Error('still offline');
      },
    }),
    /network unavailable/,
  );
  assert.deepEqual(current, previous);
  assert.equal(refreshes, 1);
});

test('favorite update retains committed optimistic state if only refetch fails', async () => {
  let current = ['saved-a'];
  await assert.rejects(
    optimisticFavoriteChange({
      previous: current,
      optimistic: [],
      setItems: (items: string[]) => {
        current = items;
      },
      commit: async () => undefined,
      refresh: async () => {
        throw new Error('refresh unavailable');
      },
    }),
    /refresh unavailable/,
  );
  assert.deepEqual(current, []);
});
