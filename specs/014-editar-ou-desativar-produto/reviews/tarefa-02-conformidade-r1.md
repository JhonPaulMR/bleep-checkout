# Parecer de Conformidade — Tarefa 2

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 — Chamada `PATCH /products/:id` com `{ name, barcode, priceCents }`, `encodeURIComponent(id)` e desembrulho de `{ data }` no `ProductsService` (parte de cliente HTTP da Tarefa 2) | atendido | `apps/web/src/app/features/products/data/products.service.ts:21-25,44-48` e `apps/web/src/app/features/products/data/products.service.spec.ts:77-104` |
| CA3 — Chamada `PATCH /products/:id/deactivate` com `encodeURIComponent(id)` e desembrulho de `{ data }` no `ProductsService` (parte de cliente HTTP da Tarefa 2) | atendido | `apps/web/src/app/features/products/data/products.service.ts:50-54` e `apps/web/src/app/features/products/data/products.service.spec.ts:106-130` |
| CA1 (demais partes: API e atualização na tabela/UI), CA2, CA3 (demais partes: API, confirmação explícita e filtros no caixa), CA4, CA5, CA6 | fora desta tarefa | Cobertos pela Tarefa 1 (API) e Tarefa 3 (`ProductsPage`) |

## Apontamentos
*(nenhum)*
