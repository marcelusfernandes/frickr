# Zé IA

Protótipo local de compras por conversa. Abra **Pergunta pro Zé** na loja, descreva a ocasião e refine a recomendação. Você pode comparar produtos, ajustar um kit e revisar o total na sacola. O catálogo local e a compra são simulados. A pesquisa na web consulta páginas reais. Não há pagamento nem entrega.

## Como rodar

Use Node.js 22.12 ou superior, npm e o Codex CLI disponível no terminal. A integração foi testada com o Codex CLI 0.173.0 e login do ChatGPT.

1. Execute `codex login status`. Se necessário, faça `codex login` e escolha a conta do ChatGPT.
2. Instale as dependências com `npm ci`.
3. Inicie com `npm run dev` e abra o endereço local exibido no terminal. Use `/#chat` para ir direto à conversa.

A interface roda no computador. Cada mensagem inicia uma execução efêmera do Codex e consome a cota da conta conectada. O modelo recebe o catálogo, as mensagens recentes e a composição da sacola. A chamada requer internet. Não coloque dados pessoais na conversa. O protótipo não precisa de chave da API nem de arquivo de ambiente.

## O que experimentar

- Peça “Mostre quatro cervejas em lata de 350 ml” e percorra o carrossel de produtos.
- Continue com “Agora monte um kit com dois guaranás de 2 L, um saco de gelo e um de carvão”. O catálogo soma R$ 55,78.
- Em **Ajustar itens**, retire um guaraná. Adicione o kit e confira R$ 45,79 na sacola.
- Abra uma nova conversa e volte pelo histórico. As conversas duram enquanto a página estiver aberta. A sacola fica salva no navegador até você remover os produtos.

## Implementação

A interface usa React, Vite e o [UI SDK da Vercel](https://github.com/vercel-labs/ui). O componente `ProductCard` combina `CarouselItem` e `Button` do SDK. Os componentes de `@ui-sdk/react/carousel` controlam as categorias e as prateleiras da loja e do chat. Os de `@ui-sdk/react/dialog` apresentam a sacola, o histórico e os painéis da loja. O layout prioriza a tela móvel do [Figma do Zé IA](https://www.figma.com/design/vGls9b6nntnmWmJdiPnPea/ze-ia?node-id=4-2).

O servidor do Vite atende `POST /api/chat` apenas em loopback. O Codex recebe o pedido em JSON e pode pesquisar na web. O acesso a comandos, aplicativos e plugins permanece desativado. O servidor valida as referências ao catálogo. A interface usa os preços locais em centavos para calcular os totais e só altera a sacola por ação do cliente. Endereço, pontos e cupons são ilustrativos. O ditado depende do suporte do navegador.

## Pesquisa na web

Digite na busca da loja e pressione Enter para pesquisar na web, ou peça no chat “Pesquise vinhos tintos brasileiros para acompanhar massa”. Os cards mostram o domínio de origem, o produto, uma descrição e a miniatura quando disponível. Use **Ver na loja** para abrir o link em outra aba. Você pode continuar com “Quero um parecido com o segundo”. O Zé pode consultar fontes públicas em qualquer domínio, inclusive para produtos fora do catálogo ou para refinar uma pesquisa anterior. Termos de pesquisa podem ser enviados ao serviço de busca. A resposta da web pode demorar mais que uma sugestão local.

A rota vincula cada opção externa a uma fonte presente nos eventos de busca do Codex dessa execução. Aceita somente páginas HTTPS. O preço em reais deve coincidir com um valor encontrado no título ou trecho retornado pela busca. Caso contrário, o preço fica em aberto. O valor pode mudar conforme data, região e condição de pagamento. Itens externos não são incluídos nos totais da sacola simulada.

## Verificação

- `npm test` executa os testes dos cards, do servidor, das recomendações e da sacola sem chamar o modelo.
- `npm run build` gera a versão de produção da interface.
- `npm run preview` serve a versão compilada com a rota local do chat. Hospedar apenas os arquivos estáticos não fornece essa rota.
