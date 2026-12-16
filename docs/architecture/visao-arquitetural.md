# FiscalDesk — Documentação de Arquitetura do Sistema (`v1.1.0`)

> **Controle Documental**
> - **Versão:** `v1.1.0` (Tag Git `v1.1.0` · Baseline anterior `v1.0.0`)
> - **Última atualização:** `2026-12-16`
> - **Status de segurança:** Auditado (`FD-AUD-01` a `FD-AUD-09` corrigidos) · **0 vulnerabilidades** (`npm audit` prod & dev)
> - **Versão visual em PDF:** [`FiscalDesk-Arquitetura-v1.1.0.pdf`](FiscalDesk-Arquitetura-v1.1.0.pdf)
> - **Referências complementares:** [README.md](../../README.md) · [CHANGELOG.md](../../CHANGELOG.md) · [SECURITY.md](../../SECURITY.md)
> - **Demo publicada (Vercel):** [fiscaldesk-seven.vercel.app](https://fiscaldesk-seven.vercel.app)

Este documento descreve a arquitetura full-stack, a modelagem relacional, a estratégia de segurança em profundidade, as regras puras de domínio e o registro padronizado de decisões e evolução arquitetural (**QUANDO / POR QUÊ / O QUÊ E COMO / VERIFICAÇÃO**) do **FiscalDesk**.

---

## 1. Propósito do Sistema e Visão Geral da Stack

Escritórios de contabilidade operam carteiras com dezenas de empresas distribuídas em quatro regimes tributários (**Simples Nacional**, **Lucro Presumido**, **Lucro Real** e **MEI**). O **FiscalDesk** centraliza a agenda de obrigações acessórias, controle de certificados digitais A1/A3, caixa de entrada documental, alertas operacionais, trilha de auditoria imutável e indicadores gerenciais em um painel multi-perfil (**Administrador**, **Analista**, **Cliente** e **3 personas demonstrativas somente leitura**).

| Camada | Tecnologias e Versões (`v1.1.0`) | Papel na Arquitetura |
| --- | --- | --- |
| **Front-end** | Next.js `16.5.2` (App Router), React `19.3.1`, TypeScript `5.7.3` (`strict`), Tailwind CSS `3.4.17`, Lucide React | Renderização híbrida (Server Components para dados + Client Components para interatividade), `React.useActionState` e design system interno (`11` primitivos em `src/components/ui/`). |
| **Borda e Back-end** | Next.js Proxy (`src/proxy.ts`), Server Actions, Route Handler (`/api/relatorios/export`), Zod `4.6.7` | Validação de sessão SSR, cabeçalhos HTTP endurecidos (`CSP`, `HSTS`, `X-Frame-Options: DENY`), mutações tipadas sem API REST redundante, 9 schemas Zod e exportação CSV segura. |
| **Dados e Auth** | Supabase PostgreSQL, Supabase Auth, `@supabase/ssr ^0.12.7`, `@supabase/supabase-js ^2.120.1`, RLS | Persistência relacional em 8 tabelas, 10 enums, 16 índices e 6 migrations (`0001` a `0006`); sessão em cookies HTTP e autorização reforçada em nível de linha no PostgreSQL. |
| **Qualidade e CI** | Vitest `5.1.2`, ESLint `9.39.0` (flat config), `tsc --noEmit`, GitHub Actions (Node `22`), Vercel | Pipeline com `npm audit --omit=dev --audit-level=high` bloqueante, `typecheck`, `lint`, `36` testes unitários (`8` arquivos), `7` testes RLS ao vivo e deploy contínuo. |

---

## 2. Arquitetura em Camadas e Fluxo de Requisições

A separação em 7 camadas impede que regras fiscais fiquem acopladas a componentes visuais ou consultas SQL:

```mermaid
flowchart TB
  UI["1. Navegador (React 19 + Tailwind + App Router)"]
  PX["2. Proxy SSR (src/proxy.ts + supabase/middleware.ts)\nSessão · Headers HTTP · 401 JSON em /api/* · Cache no-store"]
  SA["3. Server Actions e Route Handler\nsrc/features/*/actions.ts · /api/relatorios/export"]
  VAL["4. Validação Zod v4\nsrc/schemas/* (9 contratos, datas reais e filtros SSR)"]
  DOM["5. Domínio Puro (Determinístico)\nsrc/lib/domain/* (5 módulos sem banco/UI)"]
  SRV["6. Camada de Serviços\nsrc/services/* (9 serviços + auditoria central audit.ts)"]
  DB["7. Supabase PostgreSQL + Auth + RLS\n8 tabelas · 10 enums · 16 índices · 6 migrations · RPCs SECURITY DEFINER"]

  UI --> PX
  PX --> UI
  UI --> SA
  SA --> VAL
  VAL --> DOM
  SA --> SRV
  SRV --> DB
```

### Responsabilidade de cada diretório

| Diretório | Quantidade / Itens | Responsabilidade |
| --- | --- | --- |
| `src/app/` | `(auth)` + `(dashboard)` (9 páginas) + `/api/relatorios/export` | Server Components protegidos por sessão e papel, validação de `searchParams`, carregamento inicial de dados e exportação CSV UTF-8 com BOM. |
| `src/features/` | `9` módulos de negócio | `auth`, `dashboard`, `companies`, `obligations`, `certificates`, `documents`, `alerts`, `reports` e `rules` — cada domínio reúne suas próprias Server Actions e componentes client. |
| `src/schemas/` | `9` arquivos Zod v4 | `alert`, `auth`, `certificate`, `common` (datas reais de calendário), `company`, `document`, `filters` (filtros SSR), `obligation-rule` e `obligation`. |
| `src/services/` | `9` serviços | Consultas tipadas ao Supabase, proteção `sanitizeSearchTerm` contra operadores PostgREST, checagem `.select("id").single()` em mutações e gravação padronizada via `audit.ts`. |
| `src/lib/domain/` | `5` módulos puros | Regras determinísticas testadas em milissegundos sem dependência de banco ou UI (`obligations`, `metrics`, `certificates`, `documents`, `alerts`). |
| `src/lib/auth/` & `src/lib/` | Controle transversal | `permissions.ts` (RBAC), `redirect.ts` (`sanitizeRedirectPath` anti-Open Redirect), `rate-limit.ts` (`extractClientIp` + limite duplo IP/e-mail) e `csv.ts` (anti-CSV Injection). |
| `src/components/` | `app-shell.tsx` + `11` primitivos `ui/` | Shell responsivo com sidebar recolhível e componentes padronizados (botões, inputs, selects, modais, confirmação, paginação, badges, gráficos, skeletons e empty states). |
| `supabase/migrations/` | `6` migrations (`0001` a `0006`) | Enums, tabelas centrais, 16 índices, RLS inicial (`0004`), hardening v1 (`0005`) e hardening v2 (`0006`). |

---

## 3. Modelo de Dados Relacional e Integridade Fiscal

O banco PostgreSQL é versionado em **6 migrations SQL (`0001` a `0006`)** com extensão `pgcrypto`, identificadores `UUID`, **8 tabelas**, **10 tipos `ENUM`**, **16 índices** e funções auxiliares `SECURITY DEFINER` com `SET search_path = public`.

```mermaid
erDiagram
  profiles ||--o{ companies : "responsavel_id (admin/analista)"
  companies ||--o{ profiles : "empresa_id (cliente)"
  companies ||--o{ obligations : "empresa_id"
  profiles ||--o{ obligations : "responsavel_id (admin/analista)"
  companies ||--o{ certificates : "empresa_id"
  companies ||--o{ documents : "empresa_id"
  companies ||--o{ alerts : "empresa_id"

  profiles {
    uuid id PK
    text nome
    text email
    user_role papel
    uuid empresa_id FK
    boolean is_demo
  }

  companies {
    uuid id PK
    text razao_social
    text cnpj
    tax_regime regime_tributario
    text segmento
    uuid responsavel_id FK
    boolean ativo
  }

  obligation_rules {
    uuid id PK
    tax_regime regime_tributario
    obligation_type tipo_obrigacao
    smallint dia_vencimento
    boolean ativo
    text descricao
  }

  obligations {
    uuid id PK
    uuid empresa_id FK
    obligation_type tipo
    text competencia
    date vencimento
    obligation_status status
    uuid responsavel_id FK
    timestamptz entregue_em
  }

  certificates {
    uuid id PK
    uuid empresa_id FK
    certificate_type tipo
    text titular
    date validade
  }

  documents {
    uuid id PK
    uuid empresa_id FK
    text nome
    document_type tipo
    document_origin origem
    document_status status
  }

  alerts {
    uuid id PK
    uuid empresa_id FK
    alert_channel canal
    text mensagem
    alert_status status
    timestamptz agendado_para
    timestamptz enviado_em
  }

  audit_events {
    uuid id PK
    text entidade
    uuid entidade_id
    text acao
    uuid ator
    jsonb detalhes
    timestamptz criado_em
  }
```

### Garantias de integridade e funções SQL seguras
- **Unicidade fiscal:** `UNIQUE (empresa_id, competencia, tipo)` em `obligations` bloqueia duplicações manuais ou em lote.
- **Formato de competência:** `CHECK (competencia ~ '^(0[1-9]|1[0-2])/[0-9]{4}$')` impõe `MM/AAAA` no PostgreSQL; na camada Zod (`src/schemas/common.ts`), datas civis reais são validadas evitando datas impossíveis como `2026-02-30`.
- **Responsável operacional válido (`0006`):** `is_valid_operational_responsible(uuid)` impede atribuir `responsavel_id` em `companies` ou `obligations` a contas `cliente` ou `is_demo = true`.
- **Privacidade de perfis (`0006`):** `list_operational_analysts()` (`SECURITY DEFINER`) retorna apenas `(id, nome, papel)` de analistas/admins operacionais sem expor e-mails nem registros de clientes.
- **Espelhamento seguro da persona Analista Demo (`0006`):** `analyst_can_read_company(uuid)` permite leitura da carteira demonstrativa para `demo.analista@exemplo.com.br` (`is_demo = true`) mantendo bloqueio total de escrita.
- **Auditoria blindada (`0005` + `0006`):** `INSERT`/`UPDATE`/`DELETE` diretos em `audit_events` são revogados da role `authenticated`; toda gravação passa por `log_audit_event(...)` com allowlist de 7 entidades e 17 ações, limite de 4 KB em `p_detalhes` e validação de posse da carteira.

---

## 4. Estratégia de Segurança em Profundidade (`v1.1.0`)

Toda requisição percorre **4 barreiras independentes**:
1. **Borda HTTP (`next.config.mjs`):** `Content-Security-Policy` (`object-src 'none'`, `frame-ancestors 'none'`, `upgrade-insecure-requests` em produção), `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false` e `images.unoptimized: true` (`/_next/image` desabilitado).
2. **Proxy SSR (`src/proxy.ts` + `src/lib/supabase/middleware.ts`):** renova sessão Supabase via cookies HTTP, aplica `Cache-Control: private, no-store` em rotas autenticadas, retorna `401 JSON` para `/api/*` não autenticado e higieniza redirecionamentos via `sanitizeRedirectPath` (bloqueando `//`, `\`, caracteres de controle e rotas fora da allowlist).
3. **Servidor (Server Actions + Zod v4 + RBAC + Rate Limit):** `requireAuthenticatedProfile`, checagem de `canPerformAction`/`canAccessRoute`, rate limit duplo (IP extraído com segurança + e-mail normalizado, teto de `10.000` buckets), `.select("id").single()` nos `UPDATE`s e **acesso demonstrativo server-side (`loginDemoPersonaAction`)** usando `FISCALDESK_DEMO_PASSWORD` com verificação fail-closed de `profile.is_demo = true` (**zero senhas no cliente**).
4. **PostgreSQL RLS (`0004` + `0005` + `0006`):** RLS obrigatório nas 8 tabelas, role `anon` revogada por completo, trigger `prevent_profile_privilege_escalation` e políticas restritivas de `SELECT`/`INSERT`/`UPDATE`/`DELETE`.

### Matriz real de permissões por perfil (`v1.1.0`)

| Recurso / Módulo | Administrador (`is_demo = false`) | Analista (`is_demo = false`) | Cliente (`is_demo = false`) | 3 Personas Demo (`is_demo = true`) |
| --- | --- | --- | --- | --- |
| **Empresas** | Todas (leitura, escrita e exclusão) | Carteira atribuída (leitura; escrita própria) | Própria empresa (somente leitura) | Escopo do papel (somente leitura) |
| **Obrigações, Certificados e Documentos** | Todos (leitura, escrita e exclusão) | Carteira atribuída (leitura e escrita; **sem exclusão**) | Própria empresa (somente leitura) | Escopo do papel (somente leitura) |
| **Alertas demonstrativos** | Todos (leitura e escrita) | Carteira atribuída (leitura e escrita) | Bloqueado | Admin/Analista Demo (somente leitura); Cliente Demo bloqueado |
| **Relatórios e Exportação CSV** | Todos os dados | Carteira atribuída | Bloqueado | Admin/Analista Demo (somente leitura); Cliente Demo bloqueado |
| **Regras (`/configuracoes`)** | Leitura e escrita | Bloqueado | Bloqueado | **Bloqueado** (UI + RLS `0006`) |
| **Usuários (`/usuarios`) e `audit_events`** | Leitura completa | Próprio perfil / próprios eventos | Apenas próprio perfil | **Bloqueado** (apenas próprio `profile`, sem dump) |

---

## 5. Regras Puras de Domínio e Fluxos Operacionais

Os 5 módulos em `src/lib/domain/` executam de forma pura e determinística (sem banco ou UI):
1. **Atraso e geração mensal (`obligations.ts`):** obrigação entregue nunca fica atrasada; aberta atrasa se `vencimento < hoje`. A geração mensal consulta `obligation_rules`, calcula vencimentos por regime, remove duplicidades já existentes e grava em lote auditado após confirmação.
2. **KPIs gerenciais (`metrics.ts`):** taxa de entregas no prazo considera apenas obrigações efetivamente entregues (`entregue_em <= vencimento`), sem distorcer o denominador com pendências.
3. **Validade dinâmica de certificados (`certificates.ts`):** calcula `Válido`, `Vencendo em 30 dias`, `Vencendo em 15 dias` ou `Vencido` em tempo de execução — apenas metadados (`tipo`, `titular`, `validade`), nunca arquivos `.pfx`/`.p12` ou senhas.
4. **Classificação assistida de documentos (`documents.ts`):** normaliza `_`, `.` e `-` no nome do arquivo para sugerir `nota`, `extrato`, `folha` ou `guia` no funil `Recebido → Classificado → Lançado`, sempre exigindo confirmação manual.
5. **Deduplicação de alertas (`alerts.ts`):** avalia 5 condições operacionais impedindo duplicatas por `empresa_id + canal + mensagem`, com prévia explícita de WhatsApp e e-mail.
6. **Exportação CSV segura (`src/lib/csv.ts`):** neutraliza células iniciadas por `=`, `+`, `-`, `@` ou `|` (inclusive após espaços iniciais) antes da serialização UTF-8 com BOM em `/api/relatorios/export`.

---

## 6. Registro de Decisões e Evolução Arquitetural (`v1.0.0 → v1.1.0`)

Seguindo a padronização adotada no projeto (**QUANDO / POR QUÊ / O QUÊ E COMO / VERIFICAÇÃO**):

### Ciclo `v1.1.0` — Hardening Completo, Next.js 16 e Personas Demo Somente Leitura
- **QUANDO:** `2026-12-16` · Commits `3907162` e `e3ab2c1` · Tag anotada `v1.1.0` (sobre baseline `v1.0.0` / `e7e7166`).
- **POR QUÊ:** Auditoria white-box identificou `9` achados de segurança (`FD-AUD-01` a `FD-AUD-09`), `3` vulnerabilidades em dependências de produção (`next@14.2.35`, `postcss`, `zod@3.25.76`; `17` no total com dev), senha hardcoded de conta operacional irrestrita no bundle cliente (`login-form.tsx`), leitura excessiva em `profiles`/`audit_events`/`obligation_rules` via PostgREST pela conta demo, Open Redirect via barra invertida (`/\`), rate limit sujeito a spoofing de `X-Forwarded-For` e falta de validação de datas/filtros SSR.
- **O QUÊ E COMO:**
  - `FD-AUD-01`: upgrade para Next.js `16.5.2`, React `19.3.1`, Zod `4.6.7`, ESLint `9` (flat config) e Vitest `5`; migração `src/middleware.ts` → `src/proxy.ts`; `images.unoptimized: true`; `npm audit --omit=dev --audit-level=high` bloqueante no CI.
  - `FD-AUD-02`: remoção de todas as credenciais do bundle cliente e criação da Server Action `loginDemoPersonaAction` para 3 contas `is_demo = true` (`demo`, `demo.analista`, `demo.cliente`) via `FISCALDESK_DEMO_PASSWORD`.
  - `FD-AUD-03`, `FD-AUD-06`, `FD-AUD-07`: criação e aplicação da migration `0006_security_hardening_v2.sql` (políticas `SELECT` restritas, `list_operational_analysts()`, `analyst_can_read_company()`, `is_valid_operational_responsible()`, allowlist e limite 4 KB em `log_audit_event`), encadeamento `.select("id").single()` nos `UPDATE`s e remoção de permissões de exclusão do perfil `analista`.
  - `FD-AUD-04`, `FD-AUD-05`: `sanitizeRedirectPath` (anti-Open Redirect) e `extractClientIp` + limite duplo IP/e-mail + teto de 10.000 buckets em `rate-limit.ts`.
  - `FD-AUD-08`, `FD-AUD-09`: `HSTS`, `object-src 'none'`, `upgrade-insecure-requests`, `Cache-Control: private, no-store`, `401 JSON` em `/api/*`, `src/schemas/common.ts` e `filters.ts`, escape de `sanitizeSearchTerm` e hardening de `escapeCsvCell` contra `|` e espaços iniciais.
- **VERIFICAÇÃO:**
  - `npm audit --omit=dev --audit-level=high` e `npm audit` completo: **0 vulnerabilidades**.
  - `npm run typecheck`, `npm run lint` e `npm run build` (Next.js `16.5.2`): **PASSOU sem avisos**.
  - `npm run test:unit`: **8 arquivos / 36 testes passaram**.
  - `npm run test:rls` (ao vivo no Supabase `zjvxyrgxkutqoflxeoki`): **7/7 testes passaram**.
  - Produção validada em [fiscaldesk-seven.vercel.app](https://fiscaldesk-seven.vercel.app) (senhas operacionais rotacionadas, 3 personas demo somente leitura ativas).

---

## 7. Testes Automatizados, CI e Caminho de Evolução

O workflow [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) executa em Node `22` a cada `push`/`pull_request` em `main`: `npm ci` → `npm audit --omit=dev --audit-level=high` → `npm run typecheck` → `npm run lint` → `npm run test:unit` (`36` testes) → `npm run build`. A suíte `tests/integration/rls.test.ts` (`7` testes) valida o isolamento real diretamente no PostgreSQL do Supabase.

### Próximos passos de evolução arquitetural
1. **Mensageria real para alertas:** integrar o motor de deduplicação de `src/lib/domain/alerts.ts` a uma plataforma de filas/webhooks (como o próprio **PulseQueue**) para entregas assíncronas com retry e DLQ.
2. **Armazenamento de anexos:** adicionar Supabase Storage com buckets privados e URLs assinadas de curta duração vinculadas a `documents`.
3. **Multi-escritório (Multi-Tenant):** introduzir uma entidade `organizations` acima de `profiles` e `companies` caso o produto evolua de um escritório único para SaaS multi-escritório.
