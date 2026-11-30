# Plano — Issue #14

## Decisões técnicas

- **API — Produtos (`apps/api/src/modules/products/`):**
  - Novo DTO `UpdateProductDto` em `apps/api/src/modules/products/dto/update-product.dto.ts` com os campos validados (`name` `@IsString() @Transform(...) @IsNotEmpty()`, `barcode` `@IsString() @Matches(/^\d{13}$/)`, `priceCents` `@IsInt() @Min(1)`) e `@ApiProperty` para o Swagger (mesmas regras de `CreateProductDto`, exigindo os 3 campos obrigatórios da edição completa).
  - Novo endpoint `PATCH /products/:id` em `ProductsController` com `@Roles(Role.MANAGER)` e Swagger (`200`, `400`, `401`, `403`, `404`, `409`), delegando para `ProductsService.update(id, dto)`:
    1. Busca o produto por `id`: se não existir → `NotFoundException('Produto não encontrado.')` (`404`).
    2. Se `dto.barcode !== existing.barcode`, verifica duplicidade (`prisma.product.findUnique({ where: { barcode: dto.barcode } })`): se existir outro produto → `ConflictException('Já existe um produto com este código de barras.')` (`409`).
    3. Atualiza via `prisma.product.update({ where: { id }, data: { name: dto.name.trim(), barcode: dto.barcode, priceCents: dto.priceCents } })`, tratando erro `P2002` do Prisma como `ConflictException` (`409`) sob concorrência.
  - Novo endpoint `PATCH /products/:id/deactivate` em `ProductsController` com `@Roles(Role.MANAGER)` e Swagger (`200`, `401`, `403`, `404`, `422`), delegando para `ProductsService.deactivate(id)`:
    1. Busca o produto por `id`: se não existir → `NotFoundException('Produto não encontrado.')` (`404`).
    2. Se `!existing.active` → `UnprocessableEntityException('O produto já está desativado.')` (`422`).
    3. Executa atualização condicional `prisma.product.updateMany({ where: { id, active: true }, data: { active: false } })`: se `count === 0` → `UnprocessableEntityException('O produto já está desativado.')` (`422`), e retorna o produto atualizado via `prisma.product.findUniqueOrThrow({ where: { id } })`.
- **Frontend (`apps/web/src/app/features/products/`):**
  - `ProductsService`:
    - Adiciona `UpdateProductPayload` (`name`, `barcode`, `priceCents`), `update(id: string, payload: UpdateProductPayload): Observable<Product>` (`PATCH /products/${encodeURIComponent(id)}`) e `deactivate(id: string): Observable<Product>` (`PATCH /products/${encodeURIComponent(id)}/deactivate`), desembrulhando `{ data }`.
  - `ProductsPage`:
    - Remove `TODO #14` e `actionsDisabled = true`.
    - Reutiliza o modal de produto em modo criação (`editingProduct() === null`) ou edição (`editingProduct() !== null`, pré-preenchendo `name`, `barcode` e `price` formatado com vírgula, título `"Editar Produto"` e botão `"Salvar alterações"`), tratando `409` no campo de código de barras, validações locais, `Esc`/Cancelar sem disparar requisição, estado de carregamento bloqueando duplo clique e erro de rede.
    - Habilita o botão **Desativar** apenas para produtos com `product.active === true` (permanece desabilitado para já desativados), abrindo modal de confirmação explícita (**Confirmar desativação** / **Voltar** e `Esc`), atualizando o item na lista para `active: false` (atualizando selo **Desativado** e contador de produtos ativos), com estado de carregamento e tratamento de erro de rede.
- **Manutenção `#22` (fechamento):**
  - Corrigir as 5 ocorrências de `"operador"` → `"gerente"` nos critérios de US01 (`docs/prd.md:76-78`) e US02 (`docs/prd.md:88-89`) junto na etapa de atualização de documentação, fechando `Closes #14` e `Closes #22` no mesmo PR (`prisma.config.ts` já utiliza `DIRECT_URL`).

## Tarefas

- [ ] **Tarefa 1 — Implementar `PATCH /products/:id` e `PATCH /products/:id/deactivate` na API (unit + e2e)**
  - Cobre: CA1 (edição de produto preservando `unitPriceCents` em vendas antigas e usando novo preço em novas vendas), CA2 (`409` em código de barras duplicado de outro produto, permitindo manter o próprio; `400` para payload inválido), CA3 (desativação `active: false` bloqueando busca por nome/barcode/`POST /sales` e preservando vendas antigas), CA4 (`403` para `OPERATOR` e `404` para produto inexistente), CA5 (`422` `"O produto já está desativado."` para produto já `active: false`)
  - Teste primeiro: testes unitários em `products.service.spec.ts` (`update` mantendo barcode, alterando barcode livre, `409` duplicado/P2002, `404`; `deactivate` em ativo, `404`, `422` já desativado/corrida `count === 0`) e testes e2e em `apps/api/test/products.e2e-spec.ts` contra PostgreSQL real cobrindo `PATCH /products/:id` (`200` + preservação de `SaleItem.unitPriceCents` em venda antiga e novo preço em nova venda, `400`, `401`, `403`, `404`, `409`) e `PATCH /products/:id/deactivate` (`200` + invisibilidade em `GET /products`, `404` em `GET /products/barcode/:barcode`, `422` em `POST /sales` preservando venda antiga, `401`, `403`, `404`, `422` já desativado); falham porque DTO, rotas e métodos ainda não existem
  - Arquivos previstos: `apps/api/src/modules/products/dto/update-product.dto.ts`, `apps/api/src/modules/products/products.controller.ts`, `apps/api/src/modules/products/products.service.ts`, `apps/api/src/modules/products/products.service.spec.ts`, `apps/api/test/products.e2e-spec.ts`

- [ ] **Tarefa 2 — Adicionar `update()` e `deactivate()` ao `ProductsService`**
  - Cobre: CA1 (`PATCH /products/:id` com `encodeURIComponent(id)`), CA3 (`PATCH /products/:id/deactivate` com `encodeURIComponent(id)`)
  - Teste primeiro: testes unitários em `products.service.spec.ts` validando `update()` e `deactivate()` enviando `PATCH` para as URLs codificadas e desembrulhando `{ data }`; falham porque os métodos ainda não existem
  - Arquivos previstos: `apps/web/src/app/features/products/data/products.service.ts`, `apps/web/src/app/features/products/data/products.service.spec.ts`

- [ ] **Tarefa 3 — Habilitar edição e desativação com confirmação explícita na `ProductsPage`**
  - Cobre: CA1 (abrir edição pré-preenchida, salvar e atualizar tabela), CA2 (erro `409` no campo de código de barras e validações de formulário mantendo modal aberto), CA3 (botão **Desativar** + confirmação explícita atualizando selo para **Desativado**, contador de ativos e desabilitando o botão), CA5 (botão **Desativar** desabilitado para produto já desativado), CA6 (desistência por **Cancelar**/**Voltar**/`Esc` sem chamar API, botões desabilitados em carregamento durante envio e erro de rede mantendo modal aberto para nova tentativa; remoção de `TODO #14`)
  - Teste primeiro: testes em `products.page.spec.ts` cobrindo edição bem-sucedida, conflito `409` no campo de barcode, validações na edição, desistência por Cancelar/`Esc` na edição e na desativação, desativação confirmada atualizando selo e contador, botão desabilitado em produto já desativado, estado de carregamento contra duplo clique e erro de rede; falham porque os botões ainda estão desabilitados e os fluxos não existem
  - Arquivos previstos: `apps/web/src/app/features/products/pages/products.page.ts`, `apps/web/src/app/features/products/pages/products.page.html`, `apps/web/src/app/features/products/pages/products.page.spec.ts`

## Critérios sem tarefa

*(nenhum)*
