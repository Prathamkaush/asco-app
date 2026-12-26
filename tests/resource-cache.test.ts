import test from 'node:test';
import assert from 'node:assert/strict';
import { ResourceCache } from '../src/services/resource-cache';
test('resource cache deduplicates requests and reuses fresh data', async () => {
  const cache = new ResourceCache();
  let calls = 0;
  let resolve!: (n: number) => void;
  const load = () => {
    calls++;
    return new Promise<number>((r) => {
      resolve = r;
    });
  };
  const a = cache.read('admin:users', load),
    b = cache.read('admin:users', load);
  assert.equal(calls, 1);
  resolve(7);
  assert.deepEqual(await Promise.all([a, b]), [7, 7]);
  assert.equal(await cache.read('admin:users', load), 7);
  assert.equal(calls, 1);
  assert.equal(cache.peek('other:users'), undefined);
});
test('failed background refresh retains data; invalidation forces a new request', async () => {
  const cache = new ResourceCache();
  await cache.read('a', async () => [1]);
  await assert.rejects(
    cache.read(
      'a',
      async () => {
        throw new Error('Network unavailable');
      },
      true,
    ),
  );
  assert.deepEqual(cache.peek('a'), [1]);
  cache.invalidate();
  assert.deepEqual(await cache.read('a', async () => [2]), [2]);
});
test('logout clearing and mutation invalidation prevent late responses repopulating cache', async () => {
  const cache = new ResourceCache();
  let resolve!: (n: number) => void;
  const old = cache.read(
    'a',
    () =>
      new Promise<number>((r) => {
        resolve = r;
      }),
  );
  cache.clear();
  resolve(1);
  await assert.rejects(old, /Account changed/);
  assert.equal(cache.peek('a'), undefined);
  const pending = cache.read(
    'a',
    () =>
      new Promise<number>((r) => {
        resolve = r;
      }),
  );
  cache.invalidate();
  await cache.read('a', async () => 2);
  resolve(1);
  await pending;
  assert.equal(cache.peek('a'), 2);
});

test('stale data expires after thirty seconds without discarding the displayed snapshot', async () => {
  let now = 1000,
    calls = 0;
  const cache = new ResourceCache(() => now);
  const load = async () => ++calls;
  assert.equal(await cache.read('a', load), 1);
  now += 29999;
  assert.equal(await cache.read('a', load), 1);
  now++;
  assert.equal(cache.peek('a'), 1);
  assert.equal(await cache.read('a', load), 2);
});
