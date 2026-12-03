import React from 'react';
import {
  Carousel,
  CarouselContent,
  CarouselNext,
  CarouselPrevious,
  CarouselViewport,
} from '@ui-sdk/react/carousel';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from './ProductCard.jsx';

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
            <ProductCard key={product.url ?? product.id} product={product} onAdd={onAdd} />
          ))}
        </CarouselContent>
      </CarouselViewport>
    </Carousel>
  );
}
