import * as assert from 'assert';
import { MarkerTreeOrder } from '../../core/markerTreeOrder';

suite('marker tree order', () => {
  test('uses current defaults until a sibling is moved', () => {
    const order = new MarkerTreeOrder();
    const defaults = ['a', 'b', 'c'];
    const keys = order.keys('', defaults);
    assert.deepStrictEqual(keys, defaults);
    keys.reverse();
    assert.deepStrictEqual(order.keys('', defaults), ['a', 'b', 'c']);
    assert.deepStrictEqual(order.keys('', ['c', 'a', 'b']), ['c', 'a', 'b']);
    assert.deepStrictEqual(order.snapshot(), {});
  });

  test('moves before siblings in both directions and appends to the end', () => {
    const order = new MarkerTreeOrder();
    const defaults = ['a', 'b', 'c', 'd'];
    assert.strictEqual(order.move('', defaults, 'c', 'a'), true);
    assert.deepStrictEqual(order.keys('', defaults), ['c', 'a', 'b', 'd']);
    assert.strictEqual(order.move('', defaults, 'c', 'd'), true);
    assert.deepStrictEqual(order.keys('', defaults), ['a', 'b', 'c', 'd']);
    assert.strictEqual(order.move('', defaults, 'a'), true);
    assert.deepStrictEqual(order.keys('', defaults), ['b', 'c', 'd', 'a']);

    const stored = order.snapshot();
    assert.strictEqual(order.move('', defaults, 'b', 'b'), false);
    assert.strictEqual(order.move('', defaults, 'b', 'c'), false);
    assert.strictEqual(order.move('', defaults, 'a'), false);
    assert.strictEqual(order.move('', defaults, 'missing', 'b'), false);
    assert.strictEqual(order.move('', defaults, 'b', 'missing'), false);
    assert.deepStrictEqual(order.snapshot(), stored);
  });

  test('reloads independent parent orders without sharing stored arrays', () => {
    const order = new MarkerTreeOrder();
    order.move('', ['file-a', 'file-b'], 'file-b', 'file-a');
    order.move('file-a', ['mark:a', 'guide:b'], 'guide:b', 'mark:a');
    const stored = order.snapshot();
    const reloaded = new MarkerTreeOrder(stored);
    stored['file-a'].reverse();
    stored[''].push('file-c');

    assert.deepStrictEqual(reloaded.keys('', ['file-a', 'file-b']), ['file-b', 'file-a']);
    assert.deepStrictEqual(reloaded.keys('file-a', ['mark:a', 'guide:b']), ['guide:b', 'mark:a']);
    assert.deepStrictEqual(order.snapshot(), reloaded.snapshot());

    const snapshot = reloaded.snapshot();
    snapshot['file-a'].push('mark:c');
    assert.deepStrictEqual(reloaded.snapshot()['file-a'], ['guide:b', 'mark:a']);
  });

  test('appends new siblings and prunes only deleted keys and parents', () => {
    const order = new MarkerTreeOrder({
      '': ['file-b', 'file-a', 'deleted-file'],
      'file-a': ['guide:b', 'deleted-mark', 'mark:a'],
      'deleted-file': ['mark:gone'],
      'empty-file': ['mark:removed'],
    });
    const defaults = ['mark:new', 'mark:a', 'guide:b', 'guide:new'];
    assert.deepStrictEqual(order.keys('file-a', defaults), [
      'guide:b', 'mark:a', 'mark:new', 'guide:new',
    ]);
    const groups = new Map([
      ['', ['file-a', 'file-b', 'file-new']],
      ['file-a', defaults],
      ['empty-file', []],
    ]);
    assert.strictEqual(order.prune(groups), true);
    assert.deepStrictEqual(order.snapshot(), {
      '': ['file-b', 'file-a'],
      'file-a': ['guide:b', 'mark:a'],
    });
    assert.strictEqual(order.prune(groups), false);
    assert.deepStrictEqual(order.keys('', groups.get('')!), ['file-b', 'file-a', 'file-new']);
  });

  test('reset restores the latest default order for every parent', () => {
    const order = new MarkerTreeOrder({ '': ['b', 'a'], 'file-a': ['mark:2', 'mark:1'] });
    order.reset();
    assert.deepStrictEqual(order.snapshot(), {});
    assert.deepStrictEqual(order.keys('', ['a', 'b']), ['a', 'b']);
    assert.deepStrictEqual(order.keys('file-a', ['mark:1', 'mark:2']), ['mark:1', 'mark:2']);
  });
});
