import React, { useRef, useState } from 'react';
import {
  Carousel,
  CarouselContent,
  CarouselIndicatorGroup,
  CarouselIndicator,
  CarouselItem,
  CarouselViewport,
} from '@ui-sdk/react/carousel';
import { Search, ShoppingBag } from 'lucide-react';
import { catalog } from './catalog.js';
import { money, products } from './shopping.js';
import { Sheet } from './Sheet.jsx';
import Products from './Products.jsx';

const categories = [
  [
    ['cervejas', 'Cervejas'],
    ['destilados', 'Destilados'],
    ['ofertas', 'Ofertas'],
    ['salgadinhos', 'Salgadinhos'],
    ['nao-alcoolicos', 'Não alcoólicos'],
    ['vinhos', 'Vinhos'],
  ],
  [
    ['churrasco', 'Churrasco'],
    ['agua-gelo', 'Água e gelo'],
    ['chopp', 'Chopp'],
    ['drinks', 'Drinks'],
    ['zero-fit', 'Zero e fit'],
    ['sorvetes', 'Sorvetes'],
  ],
  [
    ['mercadinho', 'Mercadinho'],
    ['conveniencia', 'Conveniência'],
    ['sobremesas', 'Sobremesas'],
    ['todos', 'Todos'],
  ],
];
const shelves = [
  ['Recomendado Pra Você', ['brahma', 'amendoim', 'beats', 'pepsi']],
  ['Cervejas geladas', ['skol', 'brahma', 'spaten', 'corona', 'original-pack']],
  ['Pro churrasco', ['carvao', 'gelo', 'guarana', 'amendoim']],
];
const info = {
  Perfil: 'Você está navegando como visitante. Sua sacola fica salva neste navegador.',
  Entrega: 'Av. Juscelino Kubitschek, 1002. Endereço de demonstração, sem entrega real.',
  Notificações: 'Já conhece o Zé IA? Peça uma ideia de kit para o seu próximo rolê.',
  Pontos: 'Seu saldo de demonstração é de 344 pontos. O resgate fica fora desta simulação.',
  Cupons: 'Você não tem cupons disponíveis nesta demonstração.',
};

function Categories({ onChat }) {
  return (
    <Carousel aria-label="Categorias" className="categories">
      <h1>
        <img src="/home/titulo.svg" alt="Vai de que hoje?" />
      </h1>
      <CarouselViewport className="rail">
        <CarouselContent className="category-track">
          {categories.map((page, index) => (
            <CarouselItem key={index} className="category-page">
              {page.map(([image, label]) => (
                <button key={image} onClick={() => onChat('O que você tem em ' + label + '?')}>
                  <img src={'/home/' + image + '.png'} alt="" />
                  <span>{label}</span>
                </button>
              ))}
            </CarouselItem>
          ))}
        </CarouselContent>
      </CarouselViewport>
      <CarouselIndicatorGroup className="dots" aria-label="Páginas de categorias">
        {categories.map((_, index) => (
          <CarouselIndicator key={index} page={index + 1} aria-label={'Página ' + (index + 1)} />
        ))}
      </CarouselIndicatorGroup>
    </Carousel>
  );
}

const normalize = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export default function Home({ onChat, onBag, bagCount, bagTotal, onAdd }) {
  const [panel, setPanel] = useState('');
  const [query, setQuery] = useState('');
  const search = useRef(null);
  const feed = useRef(null);
  const term = query.trim();
  const matches = catalog.filter((p) => normalize(p.name).includes(normalize(term)));
  function start() {
    setQuery('');
    feed.current.scrollTop = 0;
  }
  return (
    <section className="home">
      <header className="store-header">
        <div className="store-top">
          <button aria-label="Perfil" className="profile" onClick={() => setPanel('Perfil')}>
            <img alt="" src="/home/usuario.svg" />
          </button>
          <button className="address" onClick={() => setPanel('Entrega')}>
            <span>Av. Juscelino Kubitschek, 1002</span>
            <img alt="" src="/home/endereco.svg" />
          </button>
          <button aria-label="Notificações" className="bell" onClick={() => setPanel('Notificações')}>
            <img alt="" src="/home/sino.svg" />
          </button>
        </div>
        <div className="store-search">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (term) onChat('Pesquise na web: ' + term);
            }}
          >
            <Search size={21} />
            <input
              type="search"
              aria-label="Buscar produtos"
              ref={search}
              maxLength={1450}
              value={query}
              placeholder="Busque por..."
              onChange={(e) => {
                setQuery(e.target.value);
                feed.current.scrollTop = 0;
              }}
            />
          </form>
          <button className="points" onClick={() => setPanel('Pontos')}>
            <img src="/home/pontos.svg" alt="" />
            344 pts
          </button>
        </div>
      </header>
      <div ref={feed} className="feed">
        {term ? (
          <>
            {matches.length ? (
              <Products key={term} title="No catálogo local" items={matches} onAdd={onAdd} />
            ) : (
              <p className="empty">Nenhum resultado no catálogo local.</p>
            )}
            <button className="ask-search" onClick={() => onChat('Pesquise na web: ' + term)}>
              Pesquisar “{term}” na web com o Zé
            </button>
          </>
        ) : (
          <>
            <Categories onChat={onChat} />
            <button className="banner" onClick={() => onChat('Quais opções de Skol você tem?')}>
              <img src="/home/banner-skol.png" alt="Skol para o feriado, litrinhos no precinho" />
            </button>
            {shelves.map(([title, ids]) => (
              <Products key={title} title={title} items={ids.map((id) => products.get(id))} onAdd={onAdd} />
            ))}
          </>
        )}
      </div>
      <div className="float-actions">
        {!!bagCount && (
          <button
            className="bag-pill"
            onClick={onBag}
            aria-label={'Ver sacola, ' + bagCount + (bagCount === 1 ? ' item' : ' itens')}
          >
            <ShoppingBag size={18} />
            {money(bagTotal)}
          </button>
        )}
        <button className="ask" onClick={() => onChat()}>
          <img src="/home/sparkle.svg" alt="" />
          Pergunta pro Zé
        </button>
      </div>
      <nav className="tabs" aria-label="Loja">
        {[
          ['inicio', 'Início', start],
          ['buscar', 'Busca', () => search.current.focus()],
          ['ze-compensa', 'Pontos', () => setPanel('Pontos')],
          ['cupom', 'Cupons', () => setPanel('Cupons')],
          ['pedidos', 'Pedidos', onBag],
        ].map(([icon, label, action]) => (
          <button
            key={icon}
            onClick={action}
            aria-current={(term ? icon === 'buscar' : icon === 'inicio') ? 'page' : undefined}
          >
            <img alt="" src={'/home/' + icon + '.svg'} />
            {label}
          </button>
        ))}
      </nav>
      <Sheet open={!!panel} title={panel} dismiss={() => setPanel('')}>
        <p>{info[panel]}</p>
        {panel === 'Notificações' && (
          <button className="primary" onClick={() => onChat()}>
            Pergunta pro Zé
          </button>
        )}
      </Sheet>
    </section>
  );
}
