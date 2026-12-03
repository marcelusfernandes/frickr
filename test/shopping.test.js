import assert from 'node:assert/strict';
import test from 'node:test';
import { changeBag, maxBagQuantity, money, total } from '../src/shopping.js';

test('a kit totals in cents and merges with existing quantities without mutating the bag', () => {
  const kit = [
    { id: 'gelo', quantity: 1 },
    { id: 'carvao', quantity: 1 },
    { id: 'guarana', quantity: 2 },
  ];
  const bag = changeBag([], kit);
  assert.equal(total(bag), 5578);
  assert.match(money(total(bag)), /^R\$\s55,78$/);
  const updated = changeBag(bag, [
    { id: 'guarana', quantity: 1 },
    { id: 'gelo', quantity: -1 },
  ]);
  assert.deepEqual(updated, [
    { id: 'carvao', quantity: 1 },
    { id: 'guarana', quantity: 3 },
  ]);
  assert.equal(total(updated), 5287);
  assert.deepEqual(bag, kit);
});

test('only known products with positive integer quantities remain in the bag', () => {
  const items = changeBag(
    [],
    [
      { id: 'guarana', quantity: -1 },
      { id: 'unknown', quantity: 1 },
      { id: 'amendoim', quantity: 1.5 },
      { id: 'gelo', quantity: maxBagQuantity + 1 },
    ]
  );
  assert.deepEqual(items, [{ id: 'gelo', quantity: maxBagQuantity }]);
  assert.equal(total(changeBag(items, [{ id: 'gelo', quantity: -maxBagQuantity }])), 0);
});

test('the local catalog and conversation starters have usable images and unique products', async () => {
  const { stat } = await import('node:fs/promises');
  const { catalog, starters, assets } = await import('../src/catalog.js');
  assert.equal(new Set(catalog.map((item) => item.id)).size, catalog.length);
  for (const item of catalog) assert.ok(Number.isSafeInteger(item.price) && item.price > 0);
  const pictures = [...catalog, ...starters].flatMap(({ image, secondImage }) => [image, secondImage]);
  for (const path of [...pictures.filter(Boolean), ...Object.values(assets)]) {
    const file = await stat(new URL('../public' + path, import.meta.url));
    assert.ok(file.isFile() && file.size > 0, path);
  }
});
