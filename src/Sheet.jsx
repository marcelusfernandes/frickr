import React from 'react';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { X, Minus, Plus, ShoppingBag } from 'lucide-react';
import { maxBagQuantity, money, products, total } from './shopping.js';

export function Sheet({ open, dismiss, title, children }) {
  return (
    <Dialog
      presentation="sheet"
      open={open}
      onOpenChange={(next) => {
        if (!next) dismiss();
      }}
    >
      <DialogContent className="ze-sheet">
        <header className="sheet-heading">
          <DialogTitle>{title}</DialogTitle>
          <DialogClose className="icon-btn" aria-label="Fechar">
            <X />
          </DialogClose>
        </header>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function Bag({ items, change }) {
  return items.length ? (
    <>
      <ul className="bag-items">
        {items.map(({ id, quantity }) => {
          const product = products.get(id);
          return (
            <li key={id}>
              <img src={product.image} alt="" />
              <div>
                <strong>{product.name}</strong>
                <span>{money(product.price * quantity)}</span>
              </div>
              <div className="stepper">
                <button
                  aria-label={'Diminuir ' + product.name}
                  onClick={() => change([{ id, quantity: -1 }])}
                >
                  <Minus size={15} />
                </button>
                <b>{quantity}</b>
                <button
                  disabled={quantity >= maxBagQuantity}
                  aria-label={'Aumentar ' + product.name}
                  onClick={() => change([{ id, quantity: 1 }])}
                >
                  <Plus size={15} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="bag-total">
        <span>Total</span>
        <b>{money(total(items))}</b>
      </div>
      <p className="small-note">Sacola de demonstração. Os itens ficam salvos neste navegador.</p>
    </>
  ) : (
    <div className="empty">
      <ShoppingBag />
      <p>Sua sacola está vazia.</p>
    </div>
  );
}
