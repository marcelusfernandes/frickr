import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { localChatPlugin } from '../server/chat.js';
import { ChatError, normalizeReply } from '../server/codex.js';
import { catalog } from '../src/catalog.js';
import { maxBagQuantity } from '../src/shopping.js';

const messages = [
  { role: 'user', content: 'Um kit para o churrasco' },
  { role: 'assistant', content: 'Gelo e carvão' },
  { role: 'user', content: 'Acrescente dois guaranás' },
];
const kit = {
  text: 'Aqui vai seu kit atualizado.',
  kind: 'kit',
  items: [
    { id: 'gelo', quantity: 1 },
    { id: 'carvao', quantity: 1 },
    { id: 'guarana', quantity: 2 },
  ],
  suggestions: ['Trocar o refrigerante'],
};

// Exercise the same middleware as Vite without invoking the subscriber's Codex account.
async function startChat(t, recommend) {
  const server = createServer();
  localChatPlugin(recommend).configureServer({
    middlewares: { use: (handler) => server.on('request', handler) },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  return (data) =>
    fetch(origin + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(data),
    });
}

test('chat forwards the conversation and the bag, using only local catalog prices', async (t) => {
  const bag = [{ id: 'guarana', quantity: maxBagQuantity }];
  const recommend = t.mock.fn(async () => kit);
  const send = await startChat(t, recommend);
  const response = await send({ messages, bag: [{ ...bag[0], price: 1 }] });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), kit);
  const [products, conversation] = recommend.mock.calls[0].arguments;
  assert.deepEqual(products, catalog);
  assert.deepEqual(conversation, { messages, bag });
});

test('invalid messages or bag contents never start a model turn', async (t) => {
  const recommend = t.mock.fn();
  const send = await startChat(t, recommend);
  for (const data of [
    { messages: [] },
    { messages: messages.slice(0, 2) },
    { messages: [{ role: 'user', content: '  ' }] },
    { messages, bag: [{ id: 'unknown', quantity: 1 }] },
    { messages, bag: [{ id: 'gelo', quantity: maxBagQuantity + 1 }] },
  ]) {
    const response = await send(data);
    assert.equal(response.status, 400);
    assert.ok((await response.json()).error);
  }
  assert.equal(recommend.mock.callCount(), 0);
});

test('a runtime error reaches the chat and allows another attempt', async (t) => {
  const recommend = t.mock.fn(async () => kit);
  recommend.mock.mockImplementationOnce(async () => {
    throw new ChatError(429, 'Tente mais tarde.');
  });
  const send = await startChat(t, recommend);
  const response = await send({ messages });
  assert.equal(response.status, 429);
  assert.deepEqual(await response.json(), { error: 'Tente mais tarde.' });
  assert.deepEqual(await (await send({ messages })).json(), kit);
});

test('model output is reduced to distinct catalog entries and useful suggestions', () => {
  const raw = {
    ...kit,
    items: [...kit.items, kit.items[0]],
    suggestions: [...kit.suggestions, '', ' Trocar o refrigerante '],
  };
  assert.deepEqual(normalizeReply(JSON.stringify(raw), catalog), kit);
  for (const item of [
    { id: 'unknown', quantity: 1 },
    { id: 'gelo', quantity: 0 },
    { id: 'gelo', quantity: 1.5 },
  ]) {
    assert.throws(() => normalizeReply(JSON.stringify({ ...kit, items: [item] }), catalog));
  }
});
