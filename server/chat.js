import { catalog } from '../src/catalog.js';
import { maxBagQuantity } from '../src/shopping.js';
import { ChatError, getRecommendation } from './codex.js';

const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const localPeers = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const bodyLimit = 64 * 1024;

function isLocalRequest(req) {
  try {
    const host = new URL(`http://${req.headers.host}`);
    // Match the actual authority too, so credentials or path segments cannot mask a foreign Host.
    if (
      host.host !== req.headers.host ||
      !localHosts.has(host.hostname) ||
      !localPeers.has(req.socket.remoteAddress)
    )
      return false;
    if (req.headers['sec-fetch-site'] === 'cross-site') return false;
    const origin = req.headers.origin;
    return !origin || origin === host.origin || origin === `https://${host.host}`;
  } catch {
    return false;
  }
}

async function conversationFrom(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new ChatError(415, 'Envie a conversa em JSON.');
  }
  const oversized = () => new ChatError(413, 'A conversa é muito grande. Comece uma nova conversa.');
  if (Number(req.headers['content-length']) > bodyLimit) throw oversized();
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > bodyLimit) {
      req.resume();
      throw oversized();
    }
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ChatError(400, 'A conversa precisa ser um JSON válido.');
  }
  if (!Array.isArray(data?.messages) || data.messages.length === 0 || data.messages.at(-1)?.role !== 'user') {
    throw new ChatError(400, 'Envie uma mensagem para o Zé.');
  }
  const messages = data.messages.slice(-24).map((message) => {
    if (
      !message ||
      !['user', 'assistant'].includes(message.role) ||
      typeof message.content !== 'string' ||
      !message.content.trim() ||
      message.content.length > 4096
    ) {
      throw new ChatError(400, 'Cada mensagem deve ter de 1 a 4096 caracteres.');
    }
    return { role: message.role, content: message.content.trim() };
  });
  const bag = data.bag ?? [];
  if (
    !Array.isArray(bag) ||
    bag.length > catalog.length ||
    bag.some(
      (item) =>
        !item ||
        !catalog.some((product) => product.id === item.id) ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > maxBagQuantity
    )
  ) {
    throw new ChatError(400, 'A sacola contém um item ou quantidade inválida.');
  }
  return { messages, bag: bag.map(({ id, quantity }) => ({ id, quantity })) };
}

function sendJson(res, status, body) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

export function localChatPlugin(recommend = getRecommendation) {
  let active = 0;
  async function handle(req, res, next) {
    if (req.url?.split('?')[0] !== '/api/chat') return next();
    const controller = new AbortController();
    const onClose = () => controller.abort();
    res.once('close', onClose);
    try {
      if (!isLocalRequest(req)) throw new ChatError(403, 'O chat está disponível apenas neste computador.');
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        throw new ChatError(405, 'Use POST para enviar uma mensagem.');
      }
      const conversation = await conversationFrom(req);
      if (active >= 2)
        throw new ChatError(429, 'O Zé está respondendo outras mensagens. Tente de novo em instantes.');
      active++;
      try {
        sendJson(res, 200, await recommend(catalog, conversation, controller.signal));
      } finally {
        active--;
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        sendJson(res, error instanceof ChatError ? error.status : 500, {
          error:
            error instanceof ChatError
              ? error.message
              : 'Não foi possível preparar a resposta. Tente novamente.',
        });
      }
    } finally {
      res.off('close', onClose);
    }
  }
  const configure = (server) => {
    server.middlewares.use(handle);
  };
  return { name: 'ze-ia-local-chat', configureServer: configure, configurePreviewServer: configure };
}
