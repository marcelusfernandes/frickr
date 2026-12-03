import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { catalog } from '../src/catalog.js';

test('the SDK shelf separates local bag actions and external links', async (t) => {
  const vite = await createServer({
    configFile: false,
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => vite.close());
  const { default: Products } = await vite.ssrLoadModule('/src/Products.jsx');
  const render = (...items) =>
    renderToStaticMarkup(React.createElement(Products, { title: 'Resultados', items }));

  const local = render(catalog[0]);
  assert.match(local, /aria-label="Adicionar Brahma/);
  assert.doesNotMatch(local, /visit-store/);

  const product = { name: 'Vinho seco', url: 'https://example.com/wine', store: 'example.com', price: null };
  const external = render(product);
  assert.match(external, /href="https:\/\/example.com\/wine"/);
  assert.match(external, /rel="noopener noreferrer"/);
  assert.match(external, /Consultar preço/);
  assert.doesNotMatch(external, /add-item|R\$/);
  assert.match(render({ ...product, price: 4990 }), /49,90/);
  assert.match(render({ ...product, price: 799, from: true }), /A partir de R\$.*7,99/);
});
