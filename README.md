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

Digite na busca da loja e pressione Enter para pesquisar na web, ou peça no chat “Pesquise vinhos tintos brasileiros para acompanhar massa”. Os cards mostram o domínio de origem, o produto, uma descrição e a foto do produto quando disponível. Use **Ver na loja** para abrir o link em outra aba. Você pode continuar com “Quero um parecido com o segundo”. O Zé pode consultar fontes públicas em qualquer domínio, inclusive para produtos fora do catálogo ou para refinar uma pesquisa anterior. Termos de pesquisa podem ser enviados ao serviço de busca. A resposta da web pode demorar mais que uma sugestão local.

Para comparar ofertas, peça “Pesquise Sucrilhos Original 240 g no Mambo, Carrefour e Pão de Açúcar”. O servidor consulta em paralelo até seis páginas HTTPS encontradas pelo Codex. Lê os dados públicos de produto e oferta em JSON-LD, sem API comercial, login ou navegador automatizado. A etapa de leitura tem um limite compartilhado de 3,5 segundos e de 2 MB de HTML descompactado por página. Esse tempo se soma ao da pesquisa do Codex.

- O card usa a imagem do próprio produto. A miniatura da busca pode ser o logotipo da loja e é descartada.
- O preço em reais vem da oferta publicada pela loja. Faixas mostram **A partir de**. Uma página incompatível com o produto ou uma oferta indisponível não confirma preço.
- Quando a página não traz dados estruturados ou não responde, só usamos um preço sugerido se ele aparece no título ou trecho da própria fonte. Sem evidência, aparece **Consultar preço**. Os itens sem preço ficam por último.
- As lojas podem alterar valores conforme CEP, promoção, forma de pagamento e disponibilidade. Não consultamos frete ou preço personalizado. Os itens externos não entram na sacola simulada.

A [investigação #10](https://github.com/marcelusfernandes/frickr/issues/10) registra a comparação com o Google Shopping e as limitações da amostra.

## Verificação

- `npm test` executa os testes dos cards, do servidor, das recomendações e da sacola sem chamar o modelo.
- `npm run build` gera a versão de produção da interface.
- `npm run preview` serve a versão compilada com a rota local do chat. Hospedar apenas os arquivos estáticos não fornece essa rota.
