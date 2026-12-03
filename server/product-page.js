import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import { lookup } from 'node:dns';
import { get } from 'node:https';
import { isIP } from 'node:net';
import { Parser } from 'htmlparser2';
import ipaddr from 'ipaddr.js';

function publicUrl(value, base) {
  if (typeof value !== 'string' || !value.trim() || value.length > 2048) return null;
  const url = URL.parse(value, base);
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  if (
    !url.hostname.includes('.') ||
    isIP(url.hostname) ||
    url.hostname.startsWith('[') ||
    /\.(localhost|local|internal)\.?$/i.test(url.hostname)
  )
    return null;
  return url;
}

// Resolve only once, at connection time. Do not follow redirects or forward browser cookies.
function publicLookup(host, options, callback) {
  lookup(host, { all: true, family: options.family }, (error, addresses) => {
    if (error) return callback(error);
    const allowed = addresses.filter(({ address }) => ipaddr.process(address).range() === 'unicast');
    if (!allowed.length) return callback(new Error('No public address'));
    if (options.all) return callback(null, allowed);
    callback(null, allowed[0].address, allowed[0].family);
  });
}

async function readPage(address, signal) {
  const url = publicUrl(address);
  if (!url) return '';
  const response = await new Promise((resolve, reject) => {
    get(
      url,
      {
        lookup: publicLookup,
        agent: false,
        signal,
        headers: { Accept: 'text/html', 'Accept-Encoding': 'gzip, br, deflate' },
      },
      resolve
    ).on('error', reject);
  });
  if (response.statusCode !== 200 || !/^text\/html\b/i.test(response.headers['content-type'])) {
    response.destroy();
    return '';
  }
  const encoding = response.headers['content-encoding'];
  const decoder = new Map([
    ['gzip', createGunzip],
    ['br', createBrotliDecompress],
    ['deflate', createInflate],
  ]).get(encoding);
  const chunks = [];
  let size = 0;
  await pipeline(
    response,
    ...(decoder ? [decoder()] : []),
    async (stream) => {
      for await (const chunk of stream) {
        size += chunk.length;
        if (size > 2_000_000) throw new Error('Product page too large');
        chunks.push(chunk);
      }
    },
    { signal }
  );
  return Buffer.concat(chunks).toString('utf8');
}

const list = (value) => [value].flat().filter(Boolean);
const isType = (item, type) =>
  list(item?.['@type']).some((t) => t === type || t === 'https://schema.org/' + type);

function productsIn(html) {
  const products = [];
  let json = null;
  const parser = new Parser({
    onopentag(tag, attrs) {
      if (tag === 'script' && attrs.type?.split(';')[0].trim().toLowerCase() === 'application/ld+json')
        json = '';
    },
    ontext(text) {
      if (json !== null) json += text;
    },
    onclosetag(tag) {
      if (tag !== 'script' || json === null) return;
      const raw = json;
      json = null;
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        return;
      }
      for (const root of list(data)) {
        for (const item of [root, ...list(root['@graph']), ...list(root.mainEntity)]) {
          if (isType(item, 'Product') && typeof item.name === 'string') products.push(item);
        }
      }
    },
  });
  parser.end(html);
  return products;
}

function cents(value) {
  const match = /^(\d+)(?:[.,](\d{1,2})0*)?$/.exec(String(value).trim());
  if (!match) return null;
  const amount = Number(match[1] + (match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

function priceFor(offers) {
  const prices = [];
  for (const offer of list(offers)) {
    if (offer.priceCurrency !== 'BRL') continue;
    if (offer.availability && !/(^|\/)(InStock|LimitedAvailability|OnlineOnly)$/i.test(offer.availability))
      continue;
    if (
      offer.priceValidUntil &&
      String(offer.priceValidUntil).slice(0, 10) < new Date().toISOString().slice(0, 10)
    )
      continue;
    const aggregate = isType(offer, 'AggregateOffer');
    const price = cents(aggregate ? offer.lowPrice : offer.price);
    if (price) prices.push({ price, from: aggregate && cents(offer.highPrice) !== price });
  }
  if (!prices.length) return { price: null, from: false };
  const lowest = prices.sort((a, b) => a.price - b.price)[0];
  return { price: lowest.price, from: lowest.from || prices.some((p) => p.price !== lowest.price) };
}

function words(name) {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/&(?:apos|amp|#39);/g, ' ')
      .replace(/(\d)\s+(kg|ml|g|l)\b/g, '$1$2')
      .match(/[a-z0-9]+/g) ?? []
  );
}

function matches(name, expected) {
  const actual = new Set(words(name));
  const requested = words(expected);
  const variants = ['original', 'chocolate', 'zero', 'diet', 'light', 'integral', 'desnatado', 'tradicional'];
  if (
    variants.some((v) => actual.has(v) && !requested.includes(v)) &&
    variants.some((v) => requested.includes(v) && !actual.has(v))
  )
    return false;
  const sizes = requested.filter((word) => /^\d+(ml|kg|g|l)$/.test(word));
  if (sizes.some((size) => !actual.has(size))) return false;
  const terms = requested.filter(
    (word) => word.length > 2 && /[a-z]/.test(word) && !/^\d/.test(word) && !variants.includes(word)
  );
  return terms.length > 0 && terms.filter((term) => actual.has(term)).length >= Math.ceil(terms.length / 2);
}

export function productDetails(html, card) {
  const all = productsIn(html);
  if (!all.length) return null;
  const matchesForCard = all.filter((item) => matches(item.name, card.name));
  // A related product, different package or ambiguous list is not evidence for this card.
  if (matchesForCard.length !== 1) return { price: null, from: false, image: null };
  const product = matchesForCard[0];
  const images = list(product.image).map((img) => publicUrl(img.contentUrl ?? img.url ?? img, card.url));
  const photo = images.find(
    (img) => img && !/logo|favicon|placeholder|share-image|sem-foto/i.test(img.pathname)
  );
  return { ...priceFor(product.offers), image: photo?.href ?? null };
}

export async function enrichOffers(cards, signal, load = readPage) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(3500)]);
  const offers = await Promise.all(
    cards.map(async (card) => {
      // Generic search thumbnails can be storefront logos. Only use a product's own photo.
      const fallback = card;
      try {
        const details = productDetails(await load(card.url, deadline), card);
        return { ...fallback, ...details };
      } catch {
        signal.throwIfAborted();
        return fallback;
      }
    })
  );
  // Preserve the order of equally priced options. Never move a price to another seller.
  return offers.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
}
