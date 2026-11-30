# Parecer de Conformidade — Tarefa 1

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 — `PATCH /products/:id` como `MANAGER` atualiza `name`/`barcode`/`priceCents` (mantendo o próprio barcode ou usando novo EAN-13 livre) retornando `200`, novas vendas usam o novo `priceCents` e vendas antigas preservam `unitPriceCents` (parte API) | atendido | `apps/api/src/modules/products/products.controller.ts:103-124`, `apps/api/src/modules/products/products.service.ts:49-81`, `apps/api/test/products.e2e-spec.ts` |
| CA2 — `PATCH /products/:id` recusa com `409` (`"Já existe um produto com este código de barras."`) sem alterar o produto quando o barcode pertence a outro produto, e recusa com `400` payload inválido (nome vazio/espaços, barcode fora de 13 dígitos, `priceCents <= 0`, campos extras) (parte API) | atendido | `apps/api/src/modules/products/dto/update-product.dto.ts:5-25`, `apps/api/src/modules/products/products.service.ts:57-80`, `apps/api/test/products.e2e-spec.ts` |
| CA3 — `PATCH /products/:id/deactivate` como `MANAGER` atualiza `active` para `false` retornando `200`, oculta o produto em `GET /products` como `OPERATOR`, retorna `404` em `GET /products/barcode/:barcode`, bloqueia `POST /sales` com `422` e preserva vendas antigas intactas (parte API) | atendido | `apps/api/src/modules/products/products.controller.ts:126-146`, `apps/api/src/modules/products/products.service.ts:83-109`, `apps/api/test/products.e2e-spec.ts` |
| CA4 — `OPERATOR` recebe `403` em `PATCH /products/:id` e `PATCH /products/:id/deactivate`; `id` inexistente retorna `404` (`"Produto não encontrado."`) | atendido | `apps/api/src/modules/products/products.controller.ts:104,127`, `apps/api/src/modules/products/products.service.ts:53-55,87-89`, `apps/api/test/products.e2e-spec.ts` |
| CA5 — `PATCH /products/:id/deactivate` em produto já `active: false` recusa com `422` (`"O produto já está desativado."`) sem alterar o registro (incluindo proteção contra corrida via `updateMany` condicional — cenário de abandono/queda de rede) (parte API) | atendido | `apps/api/src/modules/products/products.service.ts:90-104`, `apps/api/src/modules/products/products.service.spec.ts`, `apps/api/test/products.e2e-spec.ts` |
| CA6 — Interações de UI (cancelar/`Esc`/fechar aba, estado de carregamento, erro de rede) e partes de UI de CA1/CA2/CA3/CA5 | fora desta tarefa | Coberto nas Tarefas 2 e 3 |

## Apontamentos
*(nenhum)*

Evidência de execução:
- `cd apps/api; npm test` → 13 arquivos, 197 testes passaram (incluindo 19 em `products.service.spec.ts`).
- `cd apps/api; npx vitest run --config ./vitest.config.e2e.ts test/products.e2e-spec.ts` → 43 testes passaram contra PostgreSQL real.
- `cd apps/api; npm run lint` → 0 avisos, 0 erros.
- Glossário e escopo conferidos contra `docs/architecture.md` e `spec.md`: nenhuma divergência de nomenclatura e nenhum comportamento fora de escopo (sem reativação, sem `DELETE`, campo `active` bloqueado no `PATCH /products/:id`).
