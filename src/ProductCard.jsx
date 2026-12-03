import React, { useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { CarouselItem } from '@ui-sdk/react/carousel';
import { ExternalLink, Store } from 'lucide-react';
import { money } from './shopping.js';

function WebOffer({ product }) {
  const [failed, setFailed] = useState(false);
  return (
    <article className="web-offer">
      {product.image && !failed && (
        <div className="offer-image">
          <img src={product.image} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
        </div>
      )}
      <small className="offer-store">
        <Store size={14} />
        {product.store}
      </small>
      <h4>{product.name}</h4>
      {product.detail && <div className="offer-detail">{product.detail}</div>}
      <strong className={product.price == null ? 'unknown-price' : undefined}>
        {product.price == null
          ? 'Consultar preço'
          : (product.from ? 'A partir de ' : '') + money(product.price)}
      </strong>
      <Button
        className="visit-store"
        render={<a href={product.url} target="_blank" rel="noopener noreferrer" />}
        aria-label={'Ver ' + product.name + ' em ' + product.store + ' (nova aba)'}
      >
        Ver na loja <ExternalLink size={15} />
      </Button>
    </article>
  );
}

export default function ProductCard({ product, onAdd }) {
  return (
    <CarouselItem className={product.url ? 'web-tile' : 'product-tile'} aria-label={product.name}>
      {product.url ? (
        <WebOffer product={product} />
      ) : (
        <>
          <div className={'product-art art-' + product.id}>
            <img src={product.image} alt="" />
            <Button
              className="add-item"
              aria-label={'Adicionar ' + product.name}
              onClick={() => onAdd(product.id)}
            >
              <img alt="" src="/assets/plus.svg" />
            </Button>
          </div>
          <b>{money(product.price)}</b>
          <span>{product.name}</span>
        </>
      )}
    </CarouselItem>
  );
}
