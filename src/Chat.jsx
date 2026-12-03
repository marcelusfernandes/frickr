import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  SendHorizontal,
  ChevronRight,
  History,
  MessageSquarePlus,
  Mic,
  ShoppingBag,
  Sparkles,
  Square,
} from 'lucide-react';
import Products from './Products.jsx';
import { starters } from './catalog.js';
import { money, products, total } from './shopping.js';

function Avatar({ size = 'small' }) {
  return (
    <span aria-hidden="true" className={'ze-avatar ' + size}>
      <img alt="" src={'/assets/sparkle-' + size + '.svg'} />
    </span>
  );
}

function Welcome({ send }) {
  return (
    <section className="welcome">
      <Avatar size="large" />
      <h1>Qual é o rolê de hoje?</h1>
      <p>Me conta o que você precisa que eu monto o pedido com o que tem gelado perto de você.</p>
      <div className="starters">
        {starters.map((starter) => (
          <button key={starter.label} onClick={() => send(starter.prompt)} className="starter">
            <span className="starter-art">
              <img src={starter.image} alt="" />
              {starter.secondImage && <img src={starter.secondImage} alt="" />}
            </span>
            <strong>{starter.label}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}

function Recommendations({ turn, change, openBag, updateKit }) {
  const items = (turn.items || []).filter((item) => products.has(item.id));
  const added = turn.added;
  const [editing, setEditing] = useState(false);
  const draft = items;
  if (!items.length) return null;
  const kit = draft.filter((item) => item.quantity > 0);
  function adjust(id, delta) {
    updateKit(turn.key, {
      items: draft.map((item) => (item.id === id ? { ...item, quantity: item.quantity + delta } : item)),
    });
  }

  if (turn.kind === 'kit')
    return (
      <section className="kit">
        <div className="kit-heading">
          <img alt="" src={starters[1].image} />
          <div>
            <b>Seu kit</b>
            <small>
              {kit.length} {kit.length === 1 ? 'produto' : 'produtos'}
            </small>
          </div>
        </div>
        <ul>
          {(editing ? draft : kit).map(({ id, quantity }) => {
            const item = products.get(id);
            return (
              <li key={id}>
                <img src={item.image} alt="" />
                <span>{item.name}</span>
                {editing ? (
                  <div className="stepper">
                    <button
                      aria-label={'Diminuir ' + item.name}
                      disabled={!quantity}
                      onClick={() => adjust(id, -1)}
                    >
                      −
                    </button>
                    <b>{quantity}</b>
                    <button
                      aria-label={'Aumentar ' + item.name}
                      disabled={quantity >= 99}
                      onClick={() => adjust(id, 1)}
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <small>×{quantity}</small>
                )}
                <b>{money(item.price * quantity)}</b>
              </li>
            );
          })}
        </ul>
        <div className="bag-total">
          <span>Total</span>
          <b>{money(total(kit))}</b>
        </div>
        <button
          className="primary"
          disabled={!kit.length}
          onClick={() => {
            setEditing(false);
            if (added) openBag();
            else {
              change(kit);
              updateKit(turn.key, { added: true });
            }
          }}
        >
          {added ? 'Ver sacola' : 'Adicionar tudo · ' + money(total(kit))}
        </button>
        {!added && (
          <button
            className="text-action"
            disabled={!kit.length && editing}
            onClick={() => setEditing(!editing)}
          >
            {editing ? 'Concluir ajustes' : 'Ajustar itens'}
          </button>
        )}
      </section>
    );

  return (
    <Products
      title={items.length === 1 ? 'Uma opção pra você' : items.length + ' opções pra você'}
      items={items.map(({ id }) => products.get(id))}
      onAdd={(id) => change([{ id, quantity: 1 }])}
    />
  );
}

const quickStarters = ['Gelo e carvão, rapidinho', 'Algo sem álcool', 'Pesquisar vinhos na web'];
const SpeechInput = window.SpeechRecognition || window.webkitSpeechRecognition;

export default function Chat({
  updateKit,
  turns,
  busy,
  error,
  send,
  cancel,
  retry,
  back,
  newChat,
  hasHistory,
  openHistory,
  openBag,
  bagCount,
  change,
}) {
  const [input, setInput] = useState('');
  const [micState, setMicState] = useState('');
  const recognition = useRef(null);
  const transcript = useRef(null);
  const inputRef = useRef(null);
  const last = turns.at(-1);
  const suggestions = turns.length ? (last?.suggestions ?? []) : quickStarters;

  useEffect(() => {
    const node = transcript.current;
    if (node && turns.length) node.scrollTop = node.scrollHeight;
  }, [turns, busy, error]);
  useEffect(() => () => recognition.current?.abort(), []);

  function dictate() {
    if (recognition.current) {
      recognition.current.stop();
      return;
    }
    const speech = new SpeechInput();
    speech.lang = 'pt-BR';
    recognition.current = speech;
    speech.onresult = (event) => {
      setInput((value) => (value + ' ' + event.results[0][0].transcript).trim().slice(0, 1500));
      inputRef.current?.focus();
    };
    speech.onerror = (event) =>
      setMicState(event.error === 'aborted' ? '' : 'Microfone indisponível. Digite sua pergunta.');
    speech.onend = () => {
      recognition.current = null;
      setMicState((text) => (text === 'Ouvindo…' ? '' : text));
    };
    try {
      speech.start();
      setMicState('Ouvindo…');
    } catch {
      recognition.current = null;
      setMicState('Microfone indisponível.');
    }
  }

  function submit(event) {
    event.preventDefault();
    if (busy) {
      cancel();
      return;
    }
    if (input.trim() && send(input.trim())) {
      setInput('');
      setMicState('');
    }
  }

  return (
    <section className="chat">
      <header className="chat-header">
        <button className="icon-btn" aria-label="Voltar para a loja" onClick={back}>
          <ArrowLeft />
        </button>
        <Avatar size="medium" />
        <div className="identity">
          <div>
            <b>Zé IA</b>
            <span className="beta">Beta</span>
          </div>
          {!turns.length && (
            <small>
              <img alt="" src="/assets/pin.svg" /> Av. Juscelino Kubitschek, 1002
            </small>
          )}
        </div>
        {(turns.length > 0 || hasHistory) && (
          <button className="icon-btn" aria-label="Histórico de conversas" onClick={openHistory}>
            <History />
          </button>
        )}
        <button className="icon-btn" aria-label="Nova conversa" onClick={newChat}>
          <MessageSquarePlus />
        </button>
      </header>
      <div className="transcript" ref={transcript}>
        {!turns.length ? (
          <Welcome send={send} />
        ) : (
          <div className="messages" role="log" aria-label="Conversa">
            {turns.map((turn) =>
              turn.role === 'user' ? (
                <p className="user-message" key={turn.key}>
                  {turn.text}
                </p>
              ) : (
                <article className="assistant-message" key={turn.key}>
                  <div className="speaker">
                    <Avatar />
                    <b>Zé IA</b>
                  </div>
                  <p>{turn.text}</p>
                  {turn.web?.length > 0 && (
                    <section className="web-results">
                      <Products
                        title={
                          turn.web.length === 1 ? 'Uma opção na web' : turn.web.length + ' opções na web'
                        }
                        items={turn.web}
                      />
                      <p>Confira preço e disponibilidade na loja. A sacola do Zé é só para itens locais.</p>
                    </section>
                  )}
                  <Recommendations updateKit={updateKit} turn={turn} change={change} openBag={openBag} />
                </article>
              )
            )}
            {busy && (
              <div className="waiting" role="status">
                <span className="spinner" />
                Buscando opções pra você…
              </div>
            )}
            {error && (
              <div className="chat-error" role="alert">
                {error}
                <button className="retry" onClick={retry}>
                  Tentar de novo
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      <footer className="composer">
        {!!bagCount && (
          <button className="bag-link" onClick={openBag}>
            <ShoppingBag size={16} /> Ver sacola ({bagCount}) <ChevronRight size={16} />
          </button>
        )}
        {!!suggestions.length && !busy && (
          <div className="quick-replies">
            {suggestions.map((text) => (
              <button key={text} onClick={() => send(text)}>
                {!turns.length && <Sparkles size={14} />} {text}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={submit}>
          <input
            ref={inputRef}
            type="text"
            value={input}
            maxLength={1500}
            disabled={busy}
            onChange={(e) => setInput(e.target.value)}
            aria-label="Pergunta pro Zé"
            placeholder="Pergunta pro Zé…"
          />
          {SpeechInput && !busy && (
            <button type="button" className="mic-btn" onClick={dictate} aria-label="Ditar pergunta">
              <Mic size={20} />
            </button>
          )}
          <button
            type="submit"
            className="send"
            disabled={!busy && !input.trim()}
            aria-label={busy ? 'Parar resposta' : 'Enviar pergunta'}
          >
            {busy ? (
              <Square size={16} fill="currentColor" />
            ) : (
              <SendHorizontal size={21} fill="currentColor" />
            )}
          </button>
        </form>
        {micState && <p role="status">{micState}</p>}
        <p>O Zé IA pode errar. Confira itens e preços antes de finalizar.</p>
      </footer>
    </section>
  );
}
