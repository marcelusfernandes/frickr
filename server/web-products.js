// Only completed searches from this turn can supply links or thumbnails to the UI.
function httpsUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

export function collectSources(sources, event) {
  if (event.type !== 'item.completed' || event.item?.type !== 'web_search') return;
  for (const result of event.item.results ?? []) {
    const url = httpsUrl(result.url);
    if (!url) continue;
    const source = sources.get(url) ?? { url, prices: new Set(), image: null };
    const thumbnail = httpsUrl(result.thumbnail_url);
    if (thumbnail && new URL(thumbnail).hostname === 'images.openai.com') source.image = thumbnail;
    const evidence = [result.title, result.snippet].join(' ');
    for (const match of evidence.matchAll(/R\$\s*([\d.]+),(\d{2})\b/gi)) {
      source.prices.add(Number(match[1].replaceAll('.', '') + match[2]));
    }
    sources.set(url, source);
    if (result.ref_id) sources.set(result.ref_id, source);
  }
}

export function webProducts(selections, sources) {
  const products = new Map();
  for (const choice of selections) {
    const source = sources.get(httpsUrl(choice?.url)) ?? sources.get(choice?.reference);
    const name = typeof choice?.name === 'string' ? choice.name.trim().slice(0, 140) : '';
    if (!source || !name || products.has(source.url)) continue;
    const { url, image, prices } = source;
    products.set(url, {
      name,
      url,
      image,
      store: new URL(url).hostname.replace(/^www\./, ''),
      price:
        Number.isSafeInteger(choice.price) && choice.price > 0 && prices.has(choice.price)
          ? choice.price
          : null,
      detail: typeof choice.detail === 'string' ? choice.detail.trim().slice(0, 100) : '',
    });
    if (products.size === 6) break;
  }
  return [...products.values()];
}
