import assert from 'node:assert/strict';
import test from 'node:test';
import { collectSources } from '../server/web-products.js';
import { normalizeReply, ChatError } from '../server/codex.js';

const url = 'https://www.example.com/vinho';
const offer = { name: 'Vinho Merlot', url, reference: 'turn0search1', price: 6990, detail: '750 ml' };
const result = {
  url,
  ref_id: 'turn0search1',
  title: 'Vinho Merlot 750 ml',
  snippet: 'Preço à vista R$ 69,90',
};
function search(...results) {
  const sources = new Map();
  collectSources(sources, { type: 'item.completed', item: { type: 'web_search', results } });
  return sources;
}
function answer(sources, ...web) {
  return normalizeReply(
    JSON.stringify({ text: 'Opções', kind: 'products', items: [], suggestions: [], web }),
    [],
    sources
  );
}

test('web cards use links and matching BRL amounts from this search, separate from the bag', () => {
  const sources = search(result, {
    url,
    ref_id: 'turn1view0',
    thumbnail_url: 'https://images.openai.com/example.png',
  });
  const response = answer(sources, { ...offer, url: 'https://wrong.example/' }, offer);
  assert.equal(response.kind, 'products');
  assert.deepEqual(response.items, []);
  assert.deepEqual(response.web, [
    {
      name: offer.name,
      url,
      price: 6990,
      store: 'example.com',
      detail: '750 ml',
      image: 'https://images.openai.com/example.png',
    },
  ]);
});

test('unconfirmed prices and unsupported thumbnails are omitted', () => {
  const sources = search({ ...result, thumbnail_url: 'https://www.example.com/tracker' });
  const [card] = answer(sources, { ...offer, price: 1490 }).web;
  assert.equal(card.price, null);
  assert.equal(card.image, null);
});

test('missing sources and non-HTTPS links cannot generate an external card', () => {
  assert.throws(() => answer(new Map(), offer), ChatError);
  assert.throws(() => answer(search({ ...result, url: 'javascript:void(0)' }), offer), ChatError);
  assert.throws(
    () => answer(search({ ...result, url: 'https://user:password@example.com/' }), offer),
    ChatError
  );
  const sources = new Map();
  collectSources(sources, { type: 'item.completed', item: { type: 'agent_message', results: [result] } });
  assert.equal(sources.size, 0);
});
