import { catalog } from './catalog.js';

export const maxBagQuantity = 999;
export const products = new Map(catalog.map((item) => [item.id, item]));
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const money = (cents) => currency.format(cents / 100);
export const total = (items) =>
  items.reduce((sum, { id, quantity }) => sum + products.get(id).price * quantity, 0);

export function readBag() {
  try {
    const saved = JSON.parse(localStorage.getItem('ze-ia.bag') || '[]');
    return saved.filter(
      (item) =>
        products.has(item.id) &&
        Number.isSafeInteger(item.quantity) &&
        item.quantity > 0 &&
        item.quantity <= maxBagQuantity
    );
  } catch {
    return [];
  }
}

export function changeBag(previous, changes) {
  const amounts = new Map(previous.map((item) => [item.id, item.quantity]));
  for (const { id, quantity } of changes) {
    if (products.has(id) && Number.isSafeInteger(quantity)) {
      amounts.set(id, Math.max(0, Math.min(maxBagQuantity, (amounts.get(id) || 0) + quantity)));
    }
  }
  return Array.from(amounts, ([id, quantity]) => ({ id, quantity })).filter((item) => item.quantity > 0);
}
