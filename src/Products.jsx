import React from 'react';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselViewport,
} from '@ui-sdk/react/carousel';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { money } from './shopping.js';

export default function Products({ title, items, onAdd }) {
  return (
    <Carousel className="shelf" aria-label={title} align="start">
      <div className="shelf-heading">
        <h3>{title}</h3>
        <CarouselPrevious aria-label="Produtos anteriores">
          <ChevronLeft size={20} />
        </CarouselPrevious>
        <CarouselNext aria-label="Próximos produtos">
          <ChevronRight size={22} />
        </CarouselNext>
      </div>
      <CarouselViewport className="rail">
        <CarouselContent className="product-track">
          {items.map((product) => (
            <CarouselItem key={product.id} className="product-tile" aria-label={product.name}>
              <div className={'product-art art-' + product.id}>
                <img src={product.image} alt="" />
                <button
                  className="add-item"
                  aria-label={'Adicionar ' + product.name}
                  onClick={() => onAdd(product.id)}
                >
                  <img alt="" src="/assets/plus.svg" />
                </button>
              </div>
              <b>{money(product.price)}</b>
              <span>{product.name}</span>
            </CarouselItem>
          ))}
        </CarouselContent>
      </CarouselViewport>
    </Carousel>
  );
}
