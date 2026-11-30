---
issue: 14
status: aprovada
---

# US13 — Editar ou desativar produto

## O problema

Hoje, na tela de Produtos (`apps/web/src/app/features/products`), o gerente consegue apenas cadastrar novos produtos e visualizar o catálogo: os botões **Editar** e **Desativar** estão desabilitados (`TODO #14`) e a API (`apps/api/src/modules/products`) não expõe rotas para atualizar nome, código de barras ou preço nem para desativar um produto fora de linha. Com isso, qualquer correção de preço ou retirada de item do catálogo é impossível sem intervenção manual no banco.

## A história

**Como** gerente, **eu quero** editar ou desativar um produto cadastrado **para que** o catálogo do caixa reflita os preços e itens atuais.

## Critérios de aceite

- [ ] **CA1 — Dado** um produto cadastrado e um usuário com papel `MANAGER`, **quando** o gerente editar nome, código de barras e/ou preço unitário (`PATCH /products/:id` com `{ name, barcode, priceCents }` válidos, mantendo o próprio código de barras ou informando um novo código EAN-13 livre) pela tela de Produtos, **então** o servidor atualiza o registro do produto e retorna `200`, a tabela de Produtos exibe os dados atualizados, novas vendas criadas via `POST /sales` usam o novo `priceCents` e vendas já registradas mantêm inalterado o `unitPriceCents` aplicado na época (RN01, RN13, RN16).
- [ ] **CA2 — Dado** um produto cadastrado e um novo código de barras EAN-13 que já pertence a **outro** produto, **quando** o gerente tentar salvar a edição (`PATCH /products/:id`), **então** a API recusa com `409` (`"Já existe um produto com este código de barras."`) sem alterar o produto, e a UI exibe a mensagem de conflito no campo de código de barras mantendo o modal aberto para correção; payloads com nome vazio, código de barras inválido (fora de 13 dígitos) ou preço ≤ 0 são recusados com `400` pela API e validados na UI antes do envio (RN01).
- [ ] **CA3 — Dado** um produto ativo (`active: true`), **quando** o gerente clicar em **Desativar** na tela de Produtos e confirmar explicitamente no diálogo (**Confirmar desativação** → `PATCH /products/:id/deactivate`), **então** o servidor atualiza `active` para `false` retornando `200`, a tabela passa a exibir o selo **Desativado** (atualizando a contagem de produtos ativos e desabilitando o botão **Desativar** daquela linha), e no caixa o produto desativado não aparece na busca por nome (`GET /products` como `OPERATOR`), não é localizado por código de barras (`GET /products/barcode/:barcode` → `404`), e não pode ser incluído em nova venda (`POST /sales` → `422`), preservando-o intacto nas vendas antigas (RN13, RN16).
- [ ] **CA4 — Dado** um usuário com papel `OPERATOR`, **quando** tentar editar (`PATCH /products/:id`) ou desativar (`PATCH /products/:id/deactivate`) um produto, **então** a API recusa com `403`; se o produto não existir (`id` inexistente), responde `404` (`"Produto não encontrado."`) (RN13).
- [ ] **CA5 — Dado** um produto já desativado (`active: false`), **quando** uma requisição chegar a `PATCH /products/:id/deactivate`, **então** a API recusa com `422` (`"O produto já está desativado."`) sem alterar o registro; na UI, o botão **Desativar** desse produto permanece desabilitado.
- [ ] **CA6 — Dado** que o gerente abriu o modal de edição ou a confirmação de desativação, **quando** clicar em **Cancelar** / **Voltar**, pressionar `Esc` ou fechar a aba sem confirmar, **então** nenhuma requisição de alteração/desativação é enviada e o catálogo permanece inalterado; durante o envio de `PATCH /products/:id` ou `PATCH /products/:id/deactivate`, os botões ficam desabilitados em estado de carregamento evitando duplo clique, e em caso de falha de rede a UI exibe erro claro mantendo o modal aberto para nova tentativa.

## Fora de escopo

- Reativar um produto desativado (`active: false → true`).
- Excluir fisicamente (`DELETE`) um produto do banco de dados (produto desativado continua nas vendas antigas — Glossário Ubíquo e RN16).
- Histórico de alterações de preço de um produto.
- Edição ou desativação de produtos por `OPERATOR` (RN13).

## Abandono no meio

Não há jornada dedicada em `docs/user-flows.md` para US13; os pontos de abandono foram mapeados a partir de RN01, RN13 e RN16:

- **O gerente abre o modal de edição, altera alguns campos e fecha o modal, aperta `Esc` ou fecha a aba sem clicar em salvar.** Nenhuma chamada `PATCH /products/:id` é enviada e o produto continua com os dados originais (CA6).
- **O gerente clica em "Desativar", mas desiste clicando em "Voltar", apertando `Esc` ou fechando a aba antes de clicar em "Confirmar desativação".** Nenhuma chamada `PATCH /products/:id/deactivate` é enviada e o produto permanece `active: true` (CA6).
- **A conexão cai durante o salvamento da edição ou confirmação da desativação.** Os botões ficam desabilitados em carregamento enquanto a requisição está em andamento; se falhar antes de concluir, a UI exibe erro claro no modal e permite tentar novamente; se a desativação já tiver ocorrido no servidor, uma segunda tentativa recebe `422` (`"O produto já está desativado."`) sem corromper dados (CA5, CA6).

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| *(nenhuma — `Product.active`, `SaleItem.unitPriceCents` e os filtros `active: true` em `ProductsService`/`SalesService` já existem na `main`)* | — |

## Depende de

- `#1` (US01 — Cadastrar produto e tela de Produtos), já implementada na `main`.
- `#4` (US03 — Busca de produtos ativos no caixa), já implementada na `main`.

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |
