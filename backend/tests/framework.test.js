import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/framework/event-bus.js';
import { Router } from '../src/framework/router.js';

const silent = { error() {} };

describe('EventBus', () => {
  it('routes a request to its single handler and passes the bus along', async () => {
    const bus = new EventBus({ logger: silent });
    bus.handle('math.double', ({ n }, b) => {
      assert.equal(b, bus);
      return n * 2;
    });
    assert.equal(await bus.request('math.double', { n: 4 }), 8);
  });

  it('refuses duplicate handlers and unknown requests', async () => {
    const bus = new EventBus({ logger: silent });
    bus.handle('a', () => 1);
    assert.throws(() => bus.handle('a', () => 2), /already registered/);
    await assert.rejects(bus.request('missing', {}), /No handler/);
  });

  it('publishes an event to every listener in order', async () => {
    const bus = new EventBus({ logger: silent });
    const seen = [];
    bus.on('thing.happened', async (p) => seen.push(`one:${p.v}`));
    bus.on('thing.happened', (p) => seen.push(`two:${p.v}`));
    await bus.publish('thing.happened', { v: 1 });
    assert.deepEqual(seen, ['one:1', 'two:1']);
  });

  it('isolates failing listeners: others still run and publish does not throw', async () => {
    const logged = [];
    const bus = new EventBus({ logger: { error: (...a) => logged.push(a) } });
    let ran = false;
    bus.on('e', () => {
      throw new Error('boom');
    });
    bus.on('e', () => (ran = true));
    await bus.publish('e', {});
    assert.equal(ran, true);
    assert.equal(logged.length, 1);
  });

  it('publishing an event nobody listens to is fine', async () => {
    await new EventBus().publish('nobody.cares', {});
  });
});

describe('Router', () => {
  const router = new Router();
  router.add({ method: 'GET', path: '/api/items/mine', request: 'items.mine' });
  router.add({ method: 'GET', path: '/api/items/:id', request: 'items.get' });
  router.add({ method: 'DELETE', path: '/api/items/:id', request: 'items.delete' });

  it('matches static paths before parameterised ones (registration order)', () => {
    assert.equal(router.match('GET', '/api/items/mine').route.request, 'items.mine');
  });
  it('extracts and decodes params', () => {
    const { route, params } = router.match('GET', '/api/items/a%20b');
    assert.equal(route.request, 'items.get');
    assert.deepEqual(params, { id: 'a b' });
  });
  it('tolerates a trailing slash', () => {
    assert.equal(router.match('DELETE', '/api/items/5/').route.request, 'items.delete');
  });
  it('distinguishes 404 from 405', () => {
    assert.equal(router.match('GET', '/api/other'), null);
    assert.deepEqual(router.match('POST', '/api/items/5'), { methodNotAllowed: true });
  });
});
