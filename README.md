# Bleep Checkout

Sistema de gerenciamento de produtos, clientes e vendas com um simulador de caixa voltado para operações de balcão.

O Bleep Checkout resolve a necessidade de registrar produtos e clientes, montar uma venda de forma rápida a partir do código de barras ou da busca por nome e registrar pagamentos com PIX, crédito do cliente ou meios processados externamente.

## Autores

- [João Paulo Marques Rodrigues](https://github.com/JhonPaulMR)

## Documentação

- [PRD — requisitos do produto](docs/prd.md)
- [Jornadas de usuário](docs/user-flows.md)
- [Tokens de design](docs/design-tokens.md)
- [Arquitetura](docs/architecture.md)
- [Checklist da disciplina](docs/checklist.md)

## Protótipo

- [Protótipo navegável](https://jhonpaulmr.github.io/bleep-prototipo/) — abre sem login; o botão **Mapa do protótipo** lista todas as telas.

## Stack

- NestJS
- Prisma
- PostgreSQL
- Angular

## Em produção

- **Frontend:** https://bleep-checkout-web.onrender.com
- **API:** https://bleep-checkout.onrender.com
- **Swagger (documentação da API):** https://bleep-checkout.onrender.com/docs

> O plano gratuito do Render hiberna a API após ~15 minutos sem acesso; a primeira requisição após a hibernação pode levar cerca de 1 minuto para acordar o serviço.

## Quick Start

Pré-requisitos: Node.js (com npm) e Docker (com Docker Compose).

1. **Clonar o repositório e instalar dependências** (instala todos os workspaces do monorepo):

   ```bash
   git clone https://github.com/JhonPaulMR/bleep-checkout.git
   cd bleep-checkout
   npm install
   ```

2. **Subir o PostgreSQL local** (inicia o container definido em `docker-compose.yml` com usuário `bleep`, senha `bleep`, banco `bleep_checkout` na porta `5432`):

   ```bash
   docker compose up -d
   ```

3. **Configurar as variáveis de ambiente da API**: copie `apps/api/.env.example` para `apps/api/.env` e preencha banco (`DATABASE_URL`, `DIRECT_URL`), autenticação/CORS (`JWT_SECRET`, `WEB_ORIGIN`), acessos iniciais (`SEED_*`) e credenciais sandbox do Mercado Pago (`MP_ACCESS_TOKEN`, `MP_PUBLIC_KEY`, `MP_WEBHOOK_SECRET`):

   ```bash
   cp apps/api/.env.example apps/api/.env
   ```

   Exemplo para o banco local do passo anterior:

   ```env
   DATABASE_URL="postgresql://bleep:bleep@localhost:5432/bleep_checkout?schema=public"
   DIRECT_URL="postgresql://bleep:bleep@localhost:5432/bleep_checkout?schema=public"
   JWT_SECRET="troque-por-um-segredo-longo-e-aleatorio"
   WEB_ORIGIN="http://localhost:4200"
   SEED_MANAGER_EMAIL="gerente@teste.local"
   SEED_MANAGER_PASSWORD="Gerente@123"
   SEED_OPERATOR_EMAIL="operador@teste.local"
   SEED_OPERATOR_PASSWORD="Operador@123"
   MP_ACCESS_TOKEN="cole-seu-access-token-sandbox-aqui"
   MP_PUBLIC_KEY="cole-sua-public-key-sandbox-aqui"
   MP_WEBHOOK_SECRET="cole-seu-webhook-secret-aqui"
   ```

4. **Aplicar migrations, gerar o Prisma Client e popular o seed** (cria as tabelas, gera a tipagem do Prisma e insere os usuários iniciais configurados em `apps/api/.env`):

   ```bash
   cd apps/api
   npx prisma migrate deploy
   npx prisma generate
   npx prisma db seed
   cd ../..
   ```

5. **Subir a API e o Frontend** (API em `http://localhost:3000`, Swagger em `http://localhost:3000/docs`, Frontend Angular em `http://localhost:4200`):

   ```bash
   # API (desenvolvimento com reload automático)
   npm run start:dev -w apps/api

   # Frontend (em outro terminal)
   npm run start -w apps/web
   ```

6. **Rodar testes e lint** (unitários de API + Web, e2e contra PostgreSQL local e lint de ambos os workspaces):

   ```bash
   npm test
   npm run test:e2e
   npm run lint
   ```
