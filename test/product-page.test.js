import assert from 'node:assert/strict';
import test from 'node:test';
import { enrichOffers, productDetails } from '../server/product-page.js';

const card = {
  name: 'Sucrilhos Original 240 g',
  url: 'https://shop.example/cereal',
  image: null,
  price: null,
};
const offer = {
  '@type': 'Offer',
  availability: 'https://schema.org/InStock',
  priceCurrency: 'BRL',
  price: '9.99',
};
const product = {
  '@type': 'Product',
  name: 'Cereal Sucrilhos® Original Kelloggs® 240g',
  image: ['/box.png'],
  offers: [offer],
};
const page = (data) =>
  '<meta property="og:image" content="/logo.png"><script type="application/ld+json">' +
  JSON.stringify(data) +
  '</script>';

test('the pack shot and promotional offer come from Product, not the social logo or unrelated prices', () => {
  assert.deepEqual(productDetails('R$ 12,99' + page(product), card), {
    price: 999,
    from: false,
    image: 'https://shop.example/box.png',
  });
  const graph = {
    '@graph': [
      { '@type': 'Organization', image: '/logo.png' },
      { ...product, image: { contentUrl: '/pack.jpg' }, offers: { ...offer, price: 12.39 } },
    ],
  };
  assert.deepEqual(productDetails(page(graph), card), {
    price: 1239,
    from: false,
    image: 'https://shop.example/pack.jpg',
  });
});

test('aggregate prices are qualified unless the range is a single price', () => {
  const aggregate = { '@type': 'AggregateOffer', priceCurrency: 'BRL', lowPrice: '7.99', highPrice: '13.99' };
  const details = productDetails(page({ ...product, offers: aggregate }), card);
  assert.equal(details.price, 799);
  assert.equal(details.from, true);
  assert.equal(
    productDetails(page({ ...product, offers: { ...aggregate, highPrice: '7.99' } }), card).from,
    false
  );
});

test('avoid mismatched packs, flavors, unavailable offers, foreign currency and logos', () => {
  for (const name of ['Sucrilhos Original 690g', 'Sucrilhos Chocolate 240g', 'Granola Original 240g']) {
    const result = productDetails(page({ ...product, name }), card);
    assert.equal(result.image, null);
    assert.equal(result.price, null);
  }
  for (const patch of [
    { priceCurrency: 'USD' },
    { availability: 'OutOfStock' },
    { priceValidUntil: '2020-01-01' },
    { price: 0 },
  ]) {
    const details = productDetails(
      page({ ...product, offers: { ...offer, ...patch }, image: '/brand-logo.png' }),
      card
    );
    assert.equal(details.price, null);
    assert.equal(details.image, null);
  }
});

test('one failed store does not suppress the rest or transfer another seller’s price', async () => {
  const stores = ['unknown', 'higher', 'lower'].map((store) => ({
    ...card,
    url: 'https://' + store + '.example/p',
  }));
  const result = await enrichOffers(stores, new AbortController().signal, async (url) => {
    if (url === stores[0].url) throw new Error('Timeout');
    return page({ ...product, offers: { ...offer, price: url === stores[1].url ? 12.39 : 10.98 } });
  });
  assert.deepEqual(
    result.map((x) => [x.url, x.price]),
    [
      [stores[2].url, 1098],
      [stores[1].url, 1239],
      [stores[0].url, null],
    ]
  );
});

test('malformed or missing markup gracefully falls back to search evidence', async () => {
  const [result] = await enrichOffers(
    [{ ...card, price: 1299 }],
    new AbortController().signal,
    async () => '<script type="application/ld+json">{bad}</script>'
  );
  assert.equal(result.price, 1299);
  assert.equal(result.image, null);
});
