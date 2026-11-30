# Parecer de Conformidade — Tarefa 3

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 (UI) — Editar nome, código de barras e/ou preço via modal pré-preenchido (`PATCH /products/:id`) e atualizar tabela | atendido | `apps/web/src/app/features/products/pages/products.page.ts:133-140`, `products.page.ts:156-190`, `products.page.html:139-150`, `products.page.html:189-198`, `products.page.spec.ts:586-658` |
| CA2 (UI) — Conflito `409` exibido no campo de código de barras mantendo modal aberto; validações locais de nome vazio, EAN-13 inválido e preço ≤ 0 antes do envio | atendido | `apps/web/src/app/features/products/pages/products.page.ts:72-91`, `products.page.ts:149-163`, `products.page.ts:197-206`, `products.page.html:242-276`, `products.page.spec.ts:660-740` |
| CA3 (UI) — Botão **Desativar** com diálogo de confirmação explícita (**Confirmar desativação** → `PATCH /products/:id/deactivate`) atualizando selo para **Desativado**, contador de ativos e desabilitando botão da linha | atendido | `apps/web/src/app/features/products/pages/products.page.ts:93-95`, `products.page.ts:213-247`, `products.page.html:123-135`, `products.page.html:151-163`, `products.page.html:357-414`, `products.page.spec.ts:844-889` |
| CA4 — API `403` para `OPERATOR` e `404` para produto inexistente | fora desta tarefa | Coberto na Tarefa 1 (API) |
| CA5 (UI) — Botão **Desativar** desabilitado para produto já desativado (`active: false`); exibição da mensagem `422` (`"O produto já está desativado."`) caso ocorra na confirmação | atendido | `apps/web/src/app/features/products/pages/products.page.html:154`, `products.page.ts:28-39`, `products.page.ts:214`, `products.page.spec.ts:203-230`, `products.page.spec.ts:891-936` |
| CA6 (UI) e Abandono no meio — **Cancelar** / **Voltar** / `Esc` sem enviar requisição; botões desabilitados em carregamento evitando duplo clique; erro de rede mantendo modal aberto para nova tentativa | atendido | `apps/web/src/app/features/products/pages/products.page.ts:142-147`, `products.page.ts:157`, `products.page.ts:208`, `products.page.ts:219-260`, `products.page.html:207`, `products.page.html:331-350`, `products.page.html:392-410`, `products.page.spec.ts:586-643`, `products.page.spec.ts:742-889`, `products.page.spec.ts:891-936` |
| Remoção de `TODO #14` e `actionsDisabled` | atendido | `apps/web/src/app/features/products/pages/products.page.html:137-164`, `products.page.ts:50-71` |

## Apontamentos

*(nenhum — `cd apps/web; npm test` passou com 18 arquivos / 201 testes, incluindo 21 em `products.page.spec.ts`; `cd apps/web; npm run lint` passou sem erros.)*
