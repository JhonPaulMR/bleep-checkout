# 🛠️ Architecture / Software Design Document

**Projeto:** Bleep Checkout
**Versão:** 1.0.15 · fechamento da US13 (editar ou desativar produto)
**Última atualização:** 30/11/2026

> 🤖 **O `prd.md` responde _o quê_ o produto faz. Este responde _onde as coisas
> moram e como se chamam_.** Detalhe de tela — rota, componente, contrato —
> **não** se decide aqui: isso é trabalho da spec de cada história.

---

## 🤖 1. Fontes de Contexto para a IA

> Onde a IDE agêntica busca a verdade. **Isto é o índice; a configuração mora
> nos arquivos** — documento não configura ferramenta.

| Fonte | Onde configurar | Serve para |
| :---- | :-------------- | :--------- |
| Constituição da IA | `.agents/rules/utf-rules.md` (via `CLAUDE.md`) | Regras inegociáveis: fases do SDD, 2 rodadas, revisores distintos, Git |
| Fluxos da IA | `.agents/workflows/` | PRD, backlog, jornadas e tokens, architecture, setup, ciclo por Issue, ciclo por tarefa, tutor |
| Agentes (subagentes) | `.agents/agents/` (cascas em `.claude/`, `.cursor/` e `.opencode/`) | Implementador, revisores, auditor final e tutor |
| Ficha da disciplina | `docs/checklist.md` | Regras do projeto, IDs e entregas |
| Design | [protótipo navegável](https://jhonpaulmr.github.io/bleep-prototipo/) · [projeto no Stitch](https://stitch.google.com/preview/3188655804959236628) · `docs/design-tokens.md` | Telas, cores, tipografia, estados de botão |

---

## 📦 2. Stack Tecnológica

> Definição **estrita**: nenhuma dependência entra sem aparecer aqui. Esta
> seção e o `package.json` contam a mesma história, ou o projeto já se perdeu.
> Aqui fica só a **linha** de versão; o número exato vive no `package.json`.
> Linhas conferidas em 08/10/2026 no registro do npm.

- **Ambiente:** Node.js **24+ (LTS)**. O Angular 22+ não instala em Node 22 anterior à 22.22.
- **Módulos:** **ESM** (`"type": "module"` no `apps/api`), o padrão do gerador do NestJS 12+. Teste é `vi.fn()`, não `jest.fn()`.
- **Backend:** **NestJS 12+** + **Prisma ORM 7+** (driver `@prisma/adapter-pg`) + **PostgreSQL 17+**.
  - Dependências do backend: `@nestjs/config`, `@nestjs/jwt`, `@nestjs/swagger`, `class-validator`, `class-transformer`, `argon2` (hash de senha) e `mercadopago` (SDK oficial, sandbox).
- **Frontend:** **Angular 22+**.
- **Padrões de código do frontend (Angular):**
  - Componentes standalone (padrão atual — não se escreve `standalone: true`).
  - **Signals** para estado (ex.: o carrinho da venda).
  - Controle de fluxo `@if` / `@for` / `@switch` (não `*ngIf` / `*ngFor`).
  - `input()` / `output()` como funções; `inject()` em vez de injeção por construtor.
  - Lazy loading por rota de feature.
- **Estilo:** **Tailwind CSS 4+**. O HTML exportado do Stitch já vem em Tailwind. As cores, o espaçamento e a tipografia do tema vêm dos tokens do `docs/design-tokens.md`, pelo nome do papel (`primaria`, `perigo`…), nunca por hex solto no componente.
- **Testes:**

  | App | Ferramenta | O que cobre |
  | :-- | :--------- | :---------- |
  | `apps/api` | **Vitest** | Unidade: services e regras de domínio, sem banco |
  | `apps/api` | **Vitest + Supertest** | e2e: HTTP → banco real (Postgres do Docker) |
  | `apps/web` | **Vitest** (padrão do `ng test` no Angular 22+) | Services e componentes |
  | `apps/api` | **oxlint** (padrão do gerador do NestJS 12+) | Lint |
  | `apps/web` | **ESLint** com `angular-eslint` (via `ng add`) | Lint |

  **Comandos exatos**, a partir da raiz:

  ```bash
  npm test           # suíte dos dois apps
  npm run lint       # lint dos dois apps
  npm run test:e2e   # e2e da API — exige `docker compose up -d`
  ```

  Por app: `cd apps/api && npm test | npm run test:e2e | npm run lint` e `cd apps/web && npm test | npm run lint`.

### 🧱 2.1. Backend — regras estruturais

> Cada linha é um padrão cobrado por um ID da ficha. **É esta declaração que os
> revisores usam como critério fixo.**

| ID | Padrão |
| :-- | :----- |
| **ID6 · Camadas** | `Controller` só recebe e responde (HTTP) → `Service` tem a regra de negócio → `PrismaService` acessa o banco. Controller nunca acessa o Prisma; Service nunca conhece `Request`/`Response`. Um `Module` por domínio. |
| **ID7 · Entrada** | Toda entrada é um DTO com `class-validator`. `ValidationPipe` global com `whitelist: true`, `forbidNonWhitelisted: true` e `transform: true`. |
| **ID8 · Dados** | Acesso ao banco **só** via `PrismaService`. Operação que altera saldo, venda e pagamento juntos roda em `prisma.$transaction`. O débito de crédito é um update condicional (saldo ≥ total) para não deixar saldo negativo nem sob concorrência. Dinheiro em **centavos inteiros** (`Int`). |
| **ID9 · Autenticação** | `@nestjs/jwt`. `JwtAuthGuard` **global**, liberado com `@Public()` só no login e no webhook. `RolesGuard` **global** (registrado depois de `JwtAuthGuard`) com `@Roles('MANAGER' \| 'OPERATOR')` e comparação estrita (`required.some(r => r === user.role)`): `MANAGER` não opera o caixa e `OPERATOR` não acessa cadastros (RN13). Token JWT com validade de **12 horas** (somado ao timeout de 30 minutos por inatividade no front). Senha com `argon2`; o hash nunca sai na resposta. |
| **ID10 · Resposta e erro** | `ResponseInterceptor` global: sucesso sai como `{ data }`. `HttpExceptionFilter` global: erro sai como `{ statusCode, error, message, path, timestamp }`. Erros de domínio têm classe própria e viram **409** (conflito, ex.: código ou CPF duplicado) ou **422** (regra violada, ex.: saldo insuficiente). |
| **ID17 · Segredos** | `ConfigModule` com validação das variáveis no boot (a API não sobe sem elas): `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `MP_ACCESS_TOKEN`, `MP_PUBLIC_KEY`, `MP_WEBHOOK_SECRET`, `WEB_ORIGIN`. Só o `.env.example` vai para o repositório; o `.env` fica no `.gitignore`; os valores de produção ficam nas variáveis de ambiente do Render. |
| **ID18 · CI** | GitHub Actions em todo PR para a `main`: lint + teste dos dois apps + e2e da API com Postgres como *service* do job, além do check `explicacao`. |
| **ID19 · Deploy** | API no **Render** (Web Service). Banco no **Neon** (região São Paulo) com pooling: a `DATABASE_URL` (host `-pooler`) vai para o adapter em runtime; a `DIRECT_URL` (sem pooler) vai para o `prisma.config.ts` e é usada pelo `prisma migrate deploy`. Front no **Render** (Static Site), com rewrite de SPA (`/*` → `/index.html`). CORS liberado só para `WEB_ORIGIN`. |
| **ID20 · Gateway** | **Mercado Pago em sandbox (Checkout Transparente)**, atrás da interface `PaymentGateway` (implementação real `MercadoPagoGateway` no módulo `payments`, dublê nos testes; o TDD não depende de rede). Cartão (Card Payment Brick) e PIX nascem **no servidor**: um `Payment` ligado à `Sale`, com valor calculado a partir do banco (`Product.priceCents`), `external_reference = sale.id`, `idempotencyKey = payment.id`, `gatewayPaymentId` e QR Code (no PIX) devolvidos pelo gateway. |
| **ID21 · Webhook** | `POST /webhooks/mercadopago` (`@Public()`), nesta ordem: (1) valida o `x-signature` (HMAC-SHA256 com `MP_WEBHOOK_SECRET` e comparação em tempo constante `crypto.timingSafeEqual`) e recusa com `401` o que não bater; (2) ignora eventos que não sejam `type=payment`; (3) **consulta o pagamento no gateway** (`PaymentGateway.getPayment`), sem confiar só no corpo da notificação (404 encerra em `200`; falhas transitórias relançam erro para retry); (4) dentro de `prisma.$transaction`, grava `WebhookEvent` (`UNIQUE` em `gatewayEventId`), confere `external_reference` e valor, e aplica apenas transições permitidas pela máquina de estados com `updateMany` condicional em `Payment` e `Sale`. |

### 🌐 2.2. O contrato da API

> A documentação viva é gerada do código e servida pela própria API; o
> frontend deriva os contratos dela. Este documento **não mantém tabela de
> endpoints à mão**, e o arquivo gerado **não é commitado** — cópia no
> repositório desatualiza; a fonte é o endpoint vivo.

**Swagger (OpenAPI)** gerado com `@nestjs/swagger` a partir dos controllers e DTOs, servido em **`/docs`** (JSON em `/docs-json`). Os DTOs levam `@ApiProperty`, e as rotas protegidas declaram `@ApiBearerAuth()` (ID14).

---

## 🗂️ 3. Estrutura do Repositório (Monorepo)

> Uma pasta por aplicação, cada uma com o seu `package.json`, amarradas por
> **npm workspaces** (`"workspaces": ["apps/*"]` no `package.json` da raiz):
> um `npm install` na raiz instala os dois apps e existe **um único**
> `package-lock.json`, na raiz — é o que o `npm ci` do CI espera. Sem Nx ou
> Turborepo enquanto não houver código compartilhado de verdade — ferramenta
> sem problema para resolver é só custo.

```text
.
├── .agents/               # constituição, workflows e prompts dos agentes (§1)
├── .claude/ .cursor/ .opencode/   # cascas de cada ferramenta — só apontam para .agents/
├── .github/               # template de PR, Portão de Entendimento e CI
├── CLAUDE.md  AGENTS.md   # carregam a constituição em toda sessão
├── README.md              # a vitrine: o que é e como rodar
├── docker-compose.yml     # Postgres 17+ local (dev e e2e)
├── package.json           # workspaces (apps/*) + scripts com -w (test, lint, test:e2e)
├── docs/                  # prd.md, user-flows.md, design-tokens.md, este arquivo, checklist.md e guias
├── specs/                 # uma pasta por história implementada
└── apps/
    ├── api/               # NestJS 12+ + Prisma 7+
    │   ├── prisma/        # schema.prisma + migrations/
    │   ├── generated/     # cliente gerado pelo Prisma — fora do Git
    │   ├── prisma.config.ts   # carrega o .env via dotenv (a CLI do Prisma 7 não lê sozinha)
    │   ├── src/
    │   │   ├── common/    # ResponseInterceptor, HttpExceptionFilter, guards, @Roles, @Public, erros de domínio
    │   │   ├── config/    # ConfigModule + validação das variáveis
    │   │   ├── prisma/    # PrismaService (único ponto de acesso ao banco)
    │   │   └── modules/   # um módulo por domínio: auth, users, products, customers, sales, payments, webhooks
    │   │                  # (cada um: *.module, *.controller, *.service, dto/ e *.spec.ts ao lado)
    │   └── test/          # e2e (Vitest + Supertest)
    └── web/               # Angular 22+
        └── src/app/
            ├── core/      # auth (service, interceptor JWT, guards de rota por papel) e layout (cabeçalho por papel)
            ├── shared/ui/ # componentes reutilizáveis: botão com os 5 estados, selo de status da venda
            └── features/  # login, checkout (caixa + pagamento + PIX), pending-sales, products, customers, operators
                           # (cada uma: pages/, components/ e data/ — o *Service que fala com a API)
```

---

## 🏗️ 4. Arquitetura Frontend

> 📏 **A regra que vale para qualquer stack: componente não fala com o
> servidor.** Todo acesso à API passa por uma camada de repositório/serviço —
> mudança de contrato mexe só nessa camada, nunca nas telas.

- **Camada de dados:** cada feature tem `data/<feature>.service.ts` com `HttpClient`, o **único** lugar que conhece URL e formato da API. Ele desembrulha o `{ data }` do `ResponseInterceptor`. Componentes de página consomem o service; componentes de `components/` e de `shared/ui/` só recebem `input()` e emitem `output()`.
- **Dependências entre pastas:** `features/*` pode importar de `core/` e `shared/`. `shared/` não importa de `features/`. Uma feature não importa de outra; o que for comum sobe para `shared/` ou `core/`.
- **Autenticação no front (ID16):** o token JWT fica no `sessionStorage` (escolha consciente para esta etapa: encerra a sessão ao fechar a aba em caixa compartilhado e simplifica o consumo da API; a alternativa mais segura contra XSS seria cookie `httpOnly`, descartada pelo custo adicional de infraestrutura nesta fase). Um interceptor HTTP anexa `Authorization: Bearer`, e uma resposta 401 limpa a sessão e leva ao Login. Guards de rota (`canMatch`) separam as rotas do Operador (caixa e pendentes) das do Gerente (produtos, clientes e operadores). O menu do cabeçalho segue o papel.
- **Estado:** signals por feature (ex.: a venda em montagem). A confirmação do PIX é acompanhada por polling do status da venda no service da feature `checkout`, até ela sair de `PENDING`.

---

## 🗄️ 5. Arquitetura de Dados

### 📖 5.1. Glossário Técnico (Mapeamento)

> A ponte entre o português do negócio (PRD §2) e o inglês do código.
> **Dados e código em inglês, interface em português.**

| Termo PRD (PT-BR) | Entidade técnica (EN) | Atributos principais |
| :---------------- | :-------------------- | :------------------- |
| Gerente / Operador de caixa (Acesso) | `User` | `id`, `name`, `email` (único), `passwordHash`, `role` (`MANAGER` \| `OPERATOR`), `createdById?` (FK `User`), `createdAt` |
| Produto (Produto desativado) | `Product` | `id`, `name`, `barcode` (único, EAN-13), `priceCents`, `active`, `createdAt` |
| Cliente | `Customer` | `id`, `name`, `cpf` (único), `balanceCents` (≥ 0), `createdAt` |
| Crédito do cliente (movimentação) | `CreditTransaction` | `id`, `customerId`, `saleId?`, `type` (`INITIAL` \| `TOP_UP` \| `SALE_DEBIT`), `amountCents`, `createdAt` |
| Venda (Venda pendente) | `Sale` | `id`, `number`, `operatorId`, `customerId?`, `status` (`OPEN` \| `PENDING` \| `COMPLETED` \| `CANCELED`), `totalCents`, `createdAt`, `completedAt?` |
| Item de venda (Quantidade) | `SaleItem` | `id`, `saleId`, `productId`, `quantity` (> 0), `unitPriceCents`; único (`saleId`, `productId`) |
| Pagamento / Forma de pagamento (Cartão, PIX, Pagamento externo) | `Payment` | `id`, `saleId`, `method` (`CARD` \| `PIX` \| `CUSTOMER_CREDIT` \| `EXTERNAL_CREDIT` \| `EXTERNAL_DEBIT`), `status` (`PENDING` \| `APPROVED` \| `DECLINED` \| `ABANDONED`), `amountCents`, `gatewayPaymentId?` (único), `qrCode?`, `qrCodeBase64?`, `createdAt` |
| (confirmação do gateway) | `WebhookEvent` | `id`, `gatewayEventId` (único), `payload`, `processedAt` |

> O `CreditTransaction` é a trilha interna de cada movimentação de saldo,
> gravada na mesma transação que altera o `balanceCents`. Não é o extrato do
> cliente, que continua fora de escopo e sem tela.

**Termos do PRD que não viraram entidade** (o sistema não guarda uma lista deles, com id para cada um):

| Termo PRD | Onde mora | Por quê |
| :-------- | :-------- | :------ |
| Código de barras | atributo `Product.barcode` | Identifica um produto; não existe sem ele |
| Quantidade | atributo `SaleItem.quantity` | É um número do item, não uma coisa à parte |
| Venda pendente | valor `PENDING` de `Sale.status` | É um estado da venda |
| PIX · Pagamento externo · Forma de pagamento | valores de `Payment.method` | São o meio usado num pagamento |
| Simulador de caixa | tela (feature `checkout` do front) | É onde a venda é montada, não um dado guardado |

### 📊 5.2. Diagrama ER (Mermaid)

> Inclui as entidades que o escopo mínimo da ficha exige: Produto 1:N Item de
> venda e Cliente 1:N Venda, e a separação entre pedido (`Sale`) e pagamento
> (`Payment`) do ID20.
>
> **Já no banco:** `User` (`20261027015348_create_user` / `20261121130721_add_user_created_by`), `Product`, `Sale`, `SaleItem`, `Payment` e `WebhookEvent` (`20261124181202_create_sales_and_payments`, Issue #3), e `Customer`, `CreditTransaction` e `Sale.customerId` (`20261125195729_create_customers_and_credit_transactions`, Issue #2).

```mermaid
erDiagram
  User |o--o{ User : "cadastra"
  User ||--o{ Sale : "opera"
  Customer |o--o{ Sale : "identifica"
  Customer ||--o{ CreditTransaction : "movimenta"
  Sale ||--o{ SaleItem : "contém"
  Product ||--o{ SaleItem : "aparece em"
  Sale ||--o{ Payment : "é quitada por"
  Sale |o--o{ CreditTransaction : "debita"

  User {
    string id PK
    string name
    string email UK
    string passwordHash
    Role role
    string createdById FK
    datetime createdAt
  }
  Product {
    string id PK
    string name
    string barcode UK
    int priceCents
    boolean active
  }
  Customer {
    string id PK
    string name
    string cpf UK
    int balanceCents
  }
  CreditTransaction {
    string id PK
    string customerId FK
    string saleId FK
    CreditType type
    int amountCents
  }
  Sale {
    string id PK
    int number UK
    string operatorId FK
    string customerId FK
    SaleStatus status
    int totalCents
  }
  SaleItem {
    string id PK
    string saleId FK
    string productId FK
    int quantity
    int unitPriceCents
  }
  Payment {
    string id PK
    string saleId FK
    PaymentMethod method
    PaymentStatus status
    int amountCents
    string gatewayPaymentId
  }
  WebhookEvent {
    string id PK
    string gatewayEventId UK
    json payload
    datetime processedAt
  }
```

### 🌍 5.3. O banco por ambiente

| Ambiente | Onde roda | Como conecta |
| :--- | :--- | :--- |
| **Local** | PostgreSQL em Docker na máquina (`docker compose up -d`) — nasce na Atividade 08 | `DATABASE_URL` e `DIRECT_URL` no `.env`, fora do Git, as duas apontando para `localhost` |
| **CI** | PostgreSQL em container, como *service* do job do GitHub Actions | `DATABASE_URL` e `DIRECT_URL` definidas pelo próprio workflow, só para o banco descartável do job |
| **Produção** | Neon.tech, região AWS South America East 1 (São Paulo), com connection pooling | `DATABASE_URL` (host `-pooler`, runtime via `@prisma/adapter-pg`) e `DIRECT_URL` (host direto, migrations via `prisma.config.ts` e `prisma migrate deploy`) armazenadas nos secrets do Render |

> 🔒 Credenciais **nunca** aparecem no repositório — nem em código, nem em
> YAML, nem em doc. Só nos *secrets* da plataforma.

### 🔄 5.4. Fluxo de Pagamento, Máquina de Estados e Idempotência

**Quem decide o status do pedido (e por que o navegador não decide):**
- O navegador está fora do controle do servidor: qualquer pessoa pode abrir o DevTools, alterar valores ou forjar requisições dizendo que o pagamento foi aprovado. Por isso, o navegador **nunca** envia o preço da venda e **nunca** decide se a venda foi paga.
- O preço (`totalCents`) é sempre calculado no servidor a partir de `Product.priceCents` no banco (`POST /sales`). Os dados do cartão trafegam diretamente do **Card Payment Brick** para o Mercado Pago e nunca tocam a API do Bleep Checkout, que recebe apenas o token de uso único.
- O status de `Sale` e `Payment` só muda pelo que o **gateway (Mercado Pago)** informa diretamente ao servidor, servidor a servidor, por dois canais confiáveis:
  1. **Resposta síncrona da cobrança** (`POST /v1/payments` via `MercadoPagoGateway` com `MP_ACCESS_TOKEN`).
  2. **Webhook assinado** (`POST /webhooks/mercadopago`, rota `@Public()` protegida por assinatura HMAC-SHA256 em tempo constante `crypto.timingSafeEqual` com `MP_WEBHOOK_SECRET`), que sempre consulta o status real diretamente no gateway (`GET /v1/payments/{id}`) antes de atualizar qualquer registro.

**Máquina de estados (`Sale.status` e `Payment.status`):**

```mermaid
stateDiagram-v2
  [*] --> OPEN: POST /sales
  OPEN --> COMPLETED: Pagamento aprovado (Cartão, Crédito ou Externo)
  OPEN --> PENDING: Cartão in_process/pending ou PIX gerado
  OPEN --> CANCELED: POST /sales/:id/cancel
  PENDING --> COMPLETED: Webhook confirma approved
  PENDING --> OPEN: Webhook rejected ou POST /sales/:id/reopen (Payment → ABANDONED)
  PENDING --> CANCELED: POST /sales/:id/cancel (Payment → ABANDONED)
  COMPLETED --> [*]
  CANCELED --> [*]
```

| Entidade | Transições permitidas | Transições proibidas (recusadas / ignoradas) |
| :--- | :--- | :--- |
| **`Sale.status`** | `OPEN → COMPLETED`, `OPEN → PENDING`, `OPEN → CANCELED`, `PENDING → COMPLETED`, `PENDING → OPEN`, `PENDING → CANCELED` | `COMPLETED → OPEN \| PENDING \| CANCELED` (notificação atrasada ou cancelamento nunca regride venda paga); `CANCELED → OPEN \| PENDING \| COMPLETED`; qualquer no-op (`X → X`) |
| **`Payment.status`** | `PENDING → APPROVED`, `PENDING → DECLINED`, `PENDING → ABANDONED` | Qualquer saída de `APPROVED`, `DECLINED` ou `ABANDONED`; `PENDING → PENDING` |

**Como a idempotência é garantida dos dois lados:**
1. **Lado da cobrança (servidor → gateway):** o registro `Payment` é criado no banco **antes** de chamar o Mercado Pago, e o seu `id` é enviado em `requestOptions.idempotencyKey` (`X-Idempotency-Key`). Se houver falha de rede ou retentativa da mesma tentativa, o gateway devolve o resultado original sem cobrar duas vezes. Uma nova tentativa após recusa (`DECLINED`) cria outro `Payment` com nova chave.
2. **Lado do recebimento (gateway → servidor):**
   - Restrições `UNIQUE` no PostgreSQL em `Payment.gatewayPaymentId` e `WebhookEvent.gatewayEventId` impedem duplicidade mesmo sob entregas simultâneas.
   - A atualização de `Payment` e `Sale` ocorre dentro de `prisma.$transaction` com `updateMany` condicional no status esperado (`where: { id, status }`) e guarda da máquina de estados (`canTransitionPayment` / `canTransitionSale`): efeitos colaterais só rodam quando há transição real permitida, e a transição da `Sale` depende da transição efetiva do `Payment` vinculado. Notificações repetidas (incluindo resposta síncrona `approved` seguida de webhook `approved`) ou atrasadas respondem `200` sem efeito colateral.

---

## 🗺️ 6. Mapa de Domínios

> **Este índice cresce.** Não é para preencher agora: **uma linha por história
> implementada**. Ele diz **onde mora** cada domínio e quem o protege — rota e
> contrato ficam na documentação viva da API (§2.2) e na spec de cada história,
> nunca copiados aqui.

| Domínio | Módulo (pasta) | Guard | Dados (repository) | US |
| :------ | :------------- | :---- | :----------------- | :-- |
| Autenticação | `apps/api/src/modules/auth` | `JwtAuthGuard` global (`@Public()` em `/auth/login`) | `UsersService` / `PrismaService` | US09 (#10) |
| Usuários / Operadores | `apps/api/src/modules/users` | `JwtAuthGuard` + `RolesGuard` (`@Roles(Role.MANAGER)` em `POST/GET /users`; regra de dono em `GET /users/:id`) | `UsersService` / `PrismaService` | US10 (#11) |
| Produtos | `apps/api/src/modules/products` | `JwtAuthGuard` + `RolesGuard` (`@Roles(Role.MANAGER)` em `POST /products`, `PATCH /products/:id` e `PATCH /products/:id/deactivate`; `@Roles(Role.MANAGER, Role.OPERATOR)` em `GET /products` com `?search=`; `@Roles(Role.OPERATOR)` em `GET /products/barcode/:barcode`) | `ProductsService` / `PrismaService` | US01 (#1), US03 (#4), US06 (#3), US13 (#14) |
| Clientes | `apps/api/src/modules/customers` | `JwtAuthGuard` + `RolesGuard` (`@Roles(Role.MANAGER)` em `POST /customers` e `POST /customers/:id/credits`; `@Roles(Role.MANAGER, Role.OPERATOR)` em `GET /customers`) | `CustomersService` / `PrismaService` | US02 (#2), US12 (#13) |
| Vendas | `apps/api/src/modules/sales` | `JwtAuthGuard` + `RolesGuard` (`@Roles(Role.OPERATOR)` em `POST /sales` com `customerId` opcional, `GET /sales` com `?status=`, `GET /sales/:id`, `POST /sales/:id/cancel` e `POST /sales/:id/reopen`; regra de dono `operatorId === sub`) | `SalesService` / `PrismaService` | US04 (#5), US05 (#7), US06 (#3), US08 (#8), US11 (#12) |
| Pagamentos | `apps/api/src/modules/payments` | `JwtAuthGuard` + `RolesGuard` (`@Roles(Role.OPERATOR)` em `GET /payments/config` e `POST /sales/:id/payments/card\|pix\|credit\|external`; regra de dono) | `PaymentsService` / `PrismaService` + `PaymentGateway` | US05 (#7), US06 (#3), US07 (#6) |
| Webhooks | `apps/api/src/modules/webhooks` | `@Public()` em `POST /webhooks/mercadopago` protegido por HMAC-SHA256 (`WebhookSignatureValidator`) | `WebhooksService` / `PrismaService` + `PaymentGateway` | US06 (#3) |

---

## 📅 7. Histórico

| Data | Versão | O que mudou |
| :--- | :----- | :---------- |
| 08/10/2026 | 1.0.0 | Versão inicial via `/utf-architecture`: Angular 22+, NestJS 12+ + Prisma 7+ + PostgreSQL 17+, Neon, Render, Vercel, Mercado Pago sandbox |
| 09/10/2026 | 1.0.1 | `/utf-setup`: lint da API ratificado como **oxlint**, o padrão do gerador do NestJS 12+; o web segue com ESLint (`angular-eslint`) |
| 25/10/2026 | 1.0.2 | Fechamento da Atividade 08: adoção de **npm workspaces** (revoga o "sem workspaces" da 1.0.0, exigido pelo `npm install` único e pelo `npm ci` do CI), ESM ratificado, Prisma 7 + `@nestjs/config` instalados sem nenhum `model`, `.env.example` com `DATABASE_URL` e `DIRECT_URL` |
| 21/11/2026 | 1.0.3 | Fechamento da US10 (#11 / Atividade 13): `RolesGuard` global estrito, validade do token (12h + 30 min inatividade), justificativa do `sessionStorage`, relação `1:N` `User.createdById` no ER e Mapa de Domínios atualizado |
| 24/11/2026 | 1.0.4 | Fechamento da US06 (#3 / Atividade 14): Mercado Pago Checkout Transparente (Cartão + PIX) em sandbox, `MP_PUBLIC_KEY` no boot, `Product`/`Sale`/`SaleItem`/`Payment`/`WebhookEvent` no banco, seção §5.4 (máquina de estados com transições proibidas, autoridade do servidor e idempotência dos dois lados) e Mapa de Domínios atualizado |
| 25/11/2026 | 1.0.5 | Fechamento da Atividade 15 (deploy em produção): `prisma.config.ts` apontando para `DIRECT_URL`, API no Render (`https://bleep-checkout.onrender.com`), frontend no Render Static Site (`https://bleep-checkout-web.onrender.com`) com rewrite de SPA e banco Neon em São Paulo com pooling; tabela §5.3 e IDs 17/19 consolidados |
| 25/11/2026 | 1.0.6 | Fechamento da US01 (#1): cadastro de produtos (`POST /products` para `MANAGER`, `GET /products` para `MANAGER` e `OPERATOR`), tela de Produtos e cabeçalho alinhados ao protótipo navegável |
| 25/11/2026 | 1.0.7 | Fechamento da US02 (#2): migration de `Customer`, `CreditTransaction` e `Sale.customerId`, API `POST/GET /customers` com transação `INITIAL`, e tela de Clientes fiel ao protótipo navegável |
| 26/11/2026 | 1.0.8 | Fechamento da US12 (#13): recarga de crédito (`POST /customers/:id/credits` com incremento atômico e `CreditTransaction` `TOP_UP`) e modal de recarga habilitado na tela de Clientes |
| 26/11/2026 | 1.0.9 | Fechamento da US03 (#4): consulta por código de barras (`GET /products/barcode/:barcode`), filtro `?search=` em `GET /products` e simulador de caixa/modal de busca fiéis a `caixa.html` e `busca.html` |
| 26/11/2026 | 1.0.10 | Fechamento da US04 (#5): seletor de quantidade prévia (`Nº de unidades [F2]`) no simulador de caixa e no modal de busca por nome + cobertura e2e de rejeição `400` para quantidades inválidas em `POST /sales` |
| 26/11/2026 | 1.0.11 | Fechamento da US05 (#7): `customerId` opcional em `POST /sales`, `POST /sales/:id/payments/credit` com débito atômico condicional e `CreditTransaction` `SALE_DEBIT`, card/modal `Cliente da Venda [F3]` e opção `Crédito do cliente` na `CheckoutPage` |
| 27/11/2026 | 1.0.12 | Fechamento da US07 (#6): `POST /sales/:id/payments/external` com `PayExternalDto` e transação atômica, `CheckoutService.payExternal()` e opções `Crédito externo` / `Débito externo` com confirmação explícita na `CheckoutPage` |
| 27/11/2026 | 1.0.13 | Fechamento da US08 (#8): `POST /sales/:id/cancel` com transação atômica (`OPEN`/`PENDING` → `CANCELED` e `Payment PENDING` → `ABANDONED`, `422` em `COMPLETED`/`CANCELED`), `CheckoutService.cancelSale()`, resumo completo de venda `COMPLETED` e cancelamento com confirmação (`[F8]` e pagamento) na `CheckoutPage` |
| 27/11/2026 | 1.0.14 | Fechamento da US11 (#12): `GET /sales?status=PENDING` (isolado por operador), `POST /sales/:id/reopen` (`PENDING` → `OPEN` + `Payment PENDING` → `ABANDONED` em transação atômica), tela `PendingSalesPage` (`/pendentes`), link no cabeçalho do operador e retomada/troca de forma na `CheckoutPage` |
| 30/11/2026 | 1.0.15 | Fechamento da US13 (#14): `PATCH /products/:id` (com verificação de código de barras duplicado e preservação de `SaleItem.unitPriceCents`), `PATCH /products/:id/deactivate` (atualização condicional `422` se já inativo), `ProductsService.update()/deactivate()` e edição/desativação com confirmação explícita na `ProductsPage` |

---

## 🛑 O que ainda **não** está neste documento

Detalhes de funcionalidade — DTOs de endpoints específicos, máquinas de estado
de uma história — **não entram aqui**: nascem sob demanda no `spec.md` de cada
história. Este documento guarda só o que vale para o sistema inteiro.
