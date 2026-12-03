import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, MessageCircle } from 'lucide-react';
import Home from './Home.jsx';
import Chat from './Chat.jsx';
import { Bag, Sheet } from './Sheet.jsx';
import { changeBag, products, readBag, total } from './shopping.js';

const newSession = () => ({ id: crypto.randomUUID(), turns: [] });

function modelHistory(turn) {
  let content = turn.text;
  if (turn.items?.length) {
    content +=
      '\nProdutos apresentados: ' +
      turn.items
        .filter((item) => item.quantity > 0)
        .map(({ id, quantity }) => quantity + ' × ' + products.get(id)?.name)
        .join(', ');
  }
  if (turn.web?.length) {
    const previous = turn.web.map(({ name, store, price, detail, from }, index) =>
      [
        index + 1,
        name,
        store,
        price == null ? 'preço não confirmado' : (from ? 'a partir de ' : '') + price + ' centavos',
        detail,
      ].join(' | ')
    );
    content += '\nOpções da web na ordem exibida:\n' + previous.join('\n');
  }
  return { role: turn.role, content: content.slice(0, 4096) };
}

export default function App() {
  const [page, setPage] = useState(location.hash === '#chat' ? 'chat' : 'home');
  const [sessions, setSessions] = useState(() => [newSession()]);
  const [selected, setSelected] = useState(sessions[0].id);
  const [bag, setBag] = useState(readBag);
  const [sheet, setSheet] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const active = useRef(null);
  const session = sessions.find((item) => item.id === selected);
  const turns = session.turns;
  const bagCount = bag.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    const changePage = () => setPage(location.hash === '#chat' ? 'chat' : 'home');
    window.addEventListener('hashchange', changePage);
    return () => window.removeEventListener('hashchange', changePage);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem('ze-ia.bag', JSON.stringify(bag));
    } catch {
      /* Storage may be unavailable in private mode. */
    }
  }, [bag]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 1900);
    return () => clearTimeout(timer);
  }, [notice]);

  function openBag() {
    setNotice('');
    setSheet('bag');
  }

  function change(changes) {
    setBag((previous) => changeBag(previous, changes));
    if (!sheet && changes.some((item) => item.quantity > 0)) setNotice('Adicionado à sacola');
  }

  function setTurns(id, updated) {
    setSessions((previous) => previous.map((item) => (item.id === id ? { ...item, turns: updated } : item)));
  }

  function updateKit(key, patch) {
    setSessions((previous) =>
      previous.map((item) =>
        item.id !== selected
          ? item
          : {
              ...item,
              turns: item.turns.map((turn) => (turn.key === key ? { ...turn, ...patch } : turn)),
            }
      )
    );
  }

  function cancel() {
    if (!active.current) return;
    active.current.abort();
    active.current = null;
    setBusy(false);
    setError('Resposta interrompida.');
  }

  function newChat() {
    cancel();
    setError('');
    setSheet(null);
    if (!turns.length) return;
    const next = newSession();
    setSessions((previous) => [...previous.filter((item) => item.turns.length), next]);
    setSelected(next.id);
  }

  async function answer(thread, id) {
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    try {
      const recent = thread.slice(-15);
      if (recent[0].role === 'assistant') recent.shift();
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: recent.map(modelHistory), bag }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'O Codex não conseguiu responder.');
      if (controller.signal.aborted) return;
      const reply = { ...result, key: crypto.randomUUID(), role: 'assistant' };
      setSessions((previous) =>
        previous.map((item) => (item.id !== id ? item : { ...item, turns: [...item.turns, reply] }))
      );
    } catch (reason) {
      if (!controller.signal.aborted)
        setError(
          reason instanceof TypeError ? 'Não foi possível conectar ao servidor local.' : reason.message
        );
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  function send(text) {
    if (active.current || typeof text !== 'string' || !text.trim()) return false;
    const thread = [...turns, { key: crypto.randomUUID(), role: 'user', text: text.trim() }];
    setTurns(selected, thread);
    void answer(thread, selected);
    return true;
  }

  function navigate(next) {
    setSheet(null);
    setNotice('');
    setPage(next);
    location.hash = next === 'chat' ? 'chat' : '';
  }

  return (
    <main className="app-shell">
      {page === 'home' ? (
        <Home
          onChat={(prompt) => {
            navigate('chat');
            if (typeof prompt === 'string') send(prompt);
          }}
          onBag={openBag}
          bagCount={bagCount}
          bagTotal={total(bag)}
          onAdd={(id, quantity = 1) => change([{ id, quantity }])}
        />
      ) : (
        <Chat
          updateKit={updateKit}
          hasHistory={sessions.some((item) => item.turns.length)}
          key={selected}
          turns={turns}
          busy={busy}
          error={error}
          send={send}
          retry={() => {
            if (!active.current) void answer(turns, selected);
          }}
          cancel={cancel}
          back={() => navigate('home')}
          newChat={newChat}
          openHistory={() => setSheet('history')}
          openBag={openBag}
          bagCount={bagCount}
          change={change}
        />
      )}
      <Sheet open={sheet === 'bag'} dismiss={() => setSheet(null)} title="Sua sacola">
        <Bag items={bag} change={change} />
      </Sheet>
      <Sheet open={sheet === 'history'} dismiss={() => setSheet(null)} title="Suas conversas">
        {sessions.some((item) => item.turns.length) ? (
          <ul className="history-list">
            {sessions
              .filter((item) => item.turns.length)
              .slice()
              .reverse()
              .map((item) => (
                <li key={item.id}>
                  <button
                    onClick={() => {
                      if (item.id !== selected) {
                        cancel();
                        setError('');
                        setSelected(item.id);
                      }
                      setSheet(null);
                    }}
                  >
                    <MessageCircle size={18} />
                    <span>{item.turns[0].text}</span>
                    <ChevronRight size={16} />
                  </button>
                </li>
              ))}
          </ul>
        ) : (
          <p className="empty">Suas conversas desta sessão aparecem aqui.</p>
        )}
      </Sheet>
      {!!notice && !sheet && (
        <div role="status" className="toast">
          {notice}
          <button onClick={openBag}>Ver sacola</button>
        </div>
      )}
    </main>
  );
}
