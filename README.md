# FiscalDesk

Sistema web full-stack para gestão de obrigações fiscais, certificados digitais, entrada de documentos, alertas operacionais e indicadores gerenciais de escritórios de contabilidade.

Projeto desenvolvido para portfólio profissional com arquitetura de produto SaaS, autenticação real, controle de acesso por perfil em banco de dados (Row Level Security), regras de negócio isoladas e testes automatizados. Todos os dados utilizados no sistema são 100% fictícios e claramente identificados como demonstrativos.

---

## Sumário

1. [Problema que o sistema resolve](#1-problema-que-o-sistema-resolve)
2. [Processo de criação](#2-processo-de-criação)
3. [Funcionalidades implementadas](#3-funcionalidades-implementadas)
4. [Tecnologias utilizadas](#4-tecnologias-utilizadas)
5. [Arquitetura](#5-arquitetura)
6. [Modelo de dados](#6-modelo-de-dados)
7. [Estratégia de segurança](#7-estratégia-de-segurança)
8. [Estrutura de diretórios](#8-estrutura-de-diretórios)
9. [Como executar localmente](#9-como-executar-localmente)
10. [Configuração do Supabase](#10-configuração-do-supabase)
11. [Variáveis de ambiente](#11-variáveis-de-ambiente)
12. [Credenciais de demonstração](#12-credenciais-de-demonstração)
13. [Testes e CI](#13-testes-e-ci)
14. [Publicação e capturas de tela](#14-publicação-e-capturas-de-tela)
15. [Decisões técnicas](#15-decisões-técnicas)
16. [Limitações conhecidas](#16-limitações-conhecidas)
17. [Evoluções futuras](#17-evoluções-futuras)

---

## 1. Problema que o sistema resolve

Escritórios de contabilidade lidam mensalmente com dezenas ou centenas de clientes em diferentes regimes tributários (Simples Nacional, Lucro Presumido, Lucro Real e MEI), cada um com prazos distintos de obrigações acessórias e guias (DAS, DCTFWeb, SPED Fiscal, SPED Contribuições, Folha, IRPJ, ISS).

Quando esse controle depende de planilhas isoladas e mensagens dispersas:

- Obrigações vencem sem visibilidade prévia da gestão, gerando multas evitáveis para o cliente.
- Certificados digitais A1 e A3 expiram sem alerta antecipado, travando transmissões fiscais em dias críticos.
- Documentos enviados por clientes (notas, extratos, folhas, guias) ficam sem rastreio claro entre recebimento, classificação e lançamento.
- Gestores não conseguem medir com precisão a taxa real de entregas no prazo nem enxergar sobrecarga entre analistas.

O **FiscalDesk** centraliza a operação fiscal em um único painel com visibilidade por perfil (administrador, analista e cliente), histórico auditável de alterações e indicadores gerenciais derivados diretamente do banco de dados.

---

## 2. Processo de criação

O desenvolvimento foi conduzido em **seis fases incrementais**, cada uma com escopo fechado, validação de tipos, lint, testes automatizados e build de produção antes de avançar:

1. **Fase 1 — Fundação e Infraestrutura**: definição da identidade visual sóbria (azul-petróleo institucional `#0B4F6C`, superfícies neutras `#F6F8FA` e tipografia limpa), modelagem relacional em 4 migrations SQL versionadas, implementação de RLS nas 8 tabelas, seed demonstrativo, autenticação real com Supabase Auth, shell responsivo e pipeline de CI no GitHub Actions.
2. **Fase 2 — Agenda Fiscal e Gestão de Empresas**: construção das regras puras de domínio, CRUD de empresas com visão detalhada em 4 abas, agenda fiscal com filtros combinados, registro de entrega com auditoria e geração mensal em lote a partir da tabela configurável `obligation_rules`.
3. **Fase 3 — Dashboard Gerencial e Relatórios**: implementação dos 6 KPIs acionáveis (com cálculo estrito da taxa de entrega no prazo), 5 gráficos interativos filtráveis por competência/analista/empresa, 5 abas de relatórios e exportação CSV protegida contra CSV Injection.
4. **Fase 4 — Certificados Digitais e Documentos**: controle de certificados A1/A3 com cálculo dinâmico de status pela data atual e caixa de entrada de documentos com fluxo `Recebido → Classificado → Lançado` e sugestão assistida de categoria mediante confirmação manual.
5. **Fase 5 — Alertas e Automações Demonstrativas**: motor de regras para 5 condições operacionais com deduplicação, prévia de mensagem em formato WhatsApp/e-mail e simulação explícita de envio/falha registrada em auditoria.
6. **Fase 6 — Qualidade, Documentação e Publicação**: auditoria completa de segurança e qualidade, documentação arquitetural, guia de publicação e verificação de integridade do repositório.

---

## 3. Funcionalidades implementadas

### Implementado

- **Autenticação e controle de acesso**: login real com Supabase Auth, proteção de rotas via middleware e validação de perfil no servidor e no banco (`admin`, `analista`, `cliente` e conta demonstrativa somente leitura).
- **Dashboard gerencial (`/`)**:
  - 6 indicadores principais calculados diretamente do banco: obrigações do mês, entregues, percentual de entregas no prazo, atrasadas, vencendo nos próximos 7 dias e certificados vencendo em até 30 dias.
  - 5 visualizações: evolução por competência, distribuição por status, carga operacional por analista, empresas com mais atrasos e distribuição por regime tributário.
  - Filtros gerenciais por competência, analista e empresa, além de navegação direta para os registros correspondentes.
- **Agenda fiscal (`/agenda`)**: listagem com busca, filtros combinados (competência, tipo, status, responsável, janela de vencimento), ordenação, paginação, cards de destaque clicáveis, criação/edição, registro de entrega com data e responsável, histórico de auditoria e geração mensal em lote por regime tributário com prévia, confirmação explícita e prevenção de duplicidades.
- **Gestão de empresas (`/empresas` e `/empresas/[id]`)**: cadastro, edição, busca, filtros por regime/status/analista, ativação/desativação com confirmação e página detalhada em 4 abas (Obrigações, Certificados, Documentos e Histórico).
- **Regras configuráveis (`/configuracoes`)**: manutenção das regras demonstrativas da tabela `obligation_rules` com aviso explícito de que não substituem calendário fiscal oficial.
- **Relatórios e exportação (`/relatorios` e `/api/relatorios/export`)**: 5 visões (Obrigações, Atrasos, Por empresa, Por analista e Certificados) com exportação CSV filtrada, codificação UTF-8 com BOM e respeito às permissões do perfil.
- **Certificados digitais (`/certificados`)**: CRUD completo, filtros por empresa/tipo/validade, histórico de auditoria e status calculado dinamicamente (`Válido`, `Vencendo em 30 dias`, `Vencendo em 15 dias`, `Vencido`), sem armazenar senhas ou arquivos privados.
- **Caixa de entrada de documentos (`/documentos`)**: registro documental com origem (`portal`, `whatsapp`, `email`), fluxo `Recebido → Classificado → Lançado`, histórico de auditoria e sugestão assistida de categoria pelo nome do arquivo mediante confirmação explícita do usuário.
- **Alertas demonstrativos (`/alertas`)**: geração por 5 regras operacionais com prévia e deduplicação, visualização de mensagem no formato WhatsApp e e-mail, simulação explícita de processamento (`enviado` / `falhou`) e trilha de auditoria.
- **Usuários e permissões (`/usuarios`)**: visualização administrativa dos perfis ativos e respectivos papéis.

---

## 4. Tecnologias utilizadas

| Camada | Stack |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS, Lucide React |
| Backend | Next.js Server Actions, Route Handlers, Zod v4 |
| Banco de dados e Auth | Supabase PostgreSQL, Supabase Auth, `@supabase/ssr`, Row Level Security (RLS) |
| Qualidade e Testes | Vitest, ESLint, TypeScript `tsc --noEmit`, GitHub Actions |
| Infraestrutura | GitHub, Vercel, Supabase |

---

## 5. Arquitetura

A aplicação separa responsabilidades em módulos de domínio desacoplados:

- **`src/app/`**: rotas App Router, layouts protegidos e Route Handler de exportação CSV.
- **`src/features/`**: módulos autocontidos por domínio (Server Actions + componentes de cliente).
- **`src/services/`**: camada de consultas ao Supabase e gravação na tabela `audit_events`.
- **`src/lib/domain/`**: funções puras de negócio testadas de forma determinística.
- **`src/schemas/`**: schemas Zod usados para validar toda entrada no servidor.
- **`src/components/`**: design system reutilizável e shell responsivo com sidebar recolhível.

Para diagramas de camadas, diagrama entidade-relacionamento, matriz completa de permissões e registro de decisões (`QUANDO / POR QUÊ / O QUÊ E COMO / VERIFICAÇÃO`), consulte:
- **Versão Markdown:** [`docs/architecture/visao-arquitetural.md`](docs/architecture/visao-arquitetural.md)
- **Guia visual em PDF (`v1.1.0`):** [`docs/architecture/FiscalDesk-Arquitetura-v1.1.0.pdf`](docs/architecture/FiscalDesk-Arquitetura-v1.1.0.pdf)
- **Histórico de versões:** [`CHANGELOG.md`](CHANGELOG.md)

---

## 6. Modelo de dados

As migrations em `supabase/migrations/` versionam toda a estrutura do banco:

- `0001_enums_and_extensions.sql`: extensão `pgcrypto` e 10 tipos enumerados (`user_role`, `tax_regime`, `obligation_type`, `obligation_status`, `certificate_type`, `document_type`, `document_origin`, `document_status`, `alert_channel`, `alert_status`).
- `0002_core_tables.sql`: 8 tabelas (`profiles`, `companies`, `obligation_rules`, `obligations`, `certificates`, `documents`, `alerts`, `audit_events`), chaves primárias `UUID`, chaves estrangeiras, restrição `UNIQUE (empresa_id, competencia, tipo)` e triggers de `atualizado_em`.
- `0003_indexes.sql`: 16 índices para consultas operacionais e gerenciais.
- `0004_rls_and_security.sql`: habilitação de RLS em todas as tabelas, funções `SECURITY DEFINER`, políticas por papel (`admin`, `analista`, `cliente`), bloqueio de escrita para `is_demo = true` e trigger anti-escalonamento de privilégios em `profiles`.
- `0005_security_hardening.sql`: bloqueio de alteração de e-mail por não-admins, restrição de `DELETE` em tabelas operacionais exclusivamente para administradores, substituição de `INSERT` direto em `audit_events` pela RPC `log_audit_event` e endurecimento de privilégios SQL de `anon`/`authenticated`.
- `0006_security_hardening_v2.sql`: bloqueio de leitura direta de `profiles` de terceiros, `audit_events` e `obligation_rules` por `is_demo = true`, RPC segura `list_operational_analysts()` (sem e-mails), validação de `responsavel_id` em empresas/obrigações, suporte somente leitura para persona demo de analista e allowlist/limite de 4 KB em `log_audit_event`.

---

## 7. Estratégia de segurança

- **RLS obrigatório em todas as 8 tabelas**: o isolamento entre perfis é garantido no próprio PostgreSQL, impedindo acesso indevido ou IDOR mesmo via manipulação direta de requisições.
- **Validação dupla**: todas as permissões e entradas são verificadas tanto em Server Actions/Route Handlers (Zod + sessão) quanto no banco.
- **Proteção contra escalonamento de privilégios**: trigger no banco impede que usuários comuns alterem `papel`, `empresa_id` ou `is_demo` no próprio perfil.
- **Contas demonstrativas somente leitura seguras**: os botões rápidos do login autenticam exclusivamente nos perfis `demo@exemplo.com.br` (Admin Demo), `demo.analista@exemplo.com.br` (Analista Demo) e `demo.cliente@exemplo.com.br` (Cliente Demo) via Server Action (`is_demo = true`), sem expor senhas no bundle do cliente.
- **Separação de chaves**: `SUPABASE_SERVICE_ROLE_KEY` nunca é exposta ao navegador e é usada somente em scripts de provisionamento e na suíte de testes de integração RLS.
- **Auditoria contínua**: operações críticas (criação, edição, entrega, classificação, geração em lote e simulação de alertas) são registradas em `audit_events`.
- **Neutralização de CSV Injection**: valores exportados em `/api/relatorios/export` iniciados por `=`, `+`, `-` ou `@` são escapados automaticamente.
- **Headers HTTP e proteção de borda (`next.config.mjs`)**: aplicação configurada com `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` e rate limiting em login/exportação.
- **Política completa**: consulte [`SECURITY.md`](SECURITY.md) para detalhes de arquitetura de segurança, RLS, secrets, limitações residuais e divulgação responsável.

---

## 8. Estrutura de diretórios

```text
.
├── .github/workflows/ci.yml
├── docs/
│   ├── architecture/
│   │   ├── visao-arquitetural.md
│   │   └── FiscalDesk-Arquitetura-v1.1.0.pdf
│   └── screenshots/
├── scripts/
│   └── provision-demo.ts
├── src/
│   ├── app/
│   │   ├── (auth)/login/
│   │   ├── (dashboard)/
│   │   │   ├── page.tsx
│   │   │   ├── agenda/
│   │   │   ├── alertas/
│   │   │   ├── certificados/
│   │   │   ├── configuracoes/
│   │   │   ├── documentos/
│   │   │   ├── empresas/
│   │   │   ├── relatorios/
│   │   │   └── usuarios/
│   │   └── api/relatorios/export/
│   ├── components/
│   │   ├── layout/
│   │   └── ui/
│   ├── features/
│   │   ├── alerts/
│   │   ├── auth/
│   │   ├── certificates/
│   │   ├── companies/
│   │   ├── dashboard/
│   │   ├── documents/
│   │   ├── obligations/
│   │   ├── reports/
│   │   └── rules/
│   ├── lib/
│   │   ├── auth/
│   │   ├── domain/
│   │   └── supabase/
│   ├── schemas/
│   ├── services/
│   └── types/
├── supabase/
│   ├── migrations/
│   └── seed.sql
└── tests/
    ├── integration/rls.test.ts
    └── unit/
```

---

## 9. Como executar localmente

### Pré-requisitos

- Node.js 20+ (recomendado Node 22 LTS)
- npm 9+
- Projeto ativo no [Supabase](https://supabase.com/)

### Passo a passo

```bash
# 1. Clonar o repositório
git clone https://github.com/nandorochaba/FiscalDesk.git
cd FiscalDesk

# 2. Instalar dependências
npm install

# 3. Configurar variáveis de ambiente
cp .env.example .env.local
# Preencha NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY

# 4. Provisionar usuários demonstrativos no Supabase Auth (após aplicar as migrations)
npm run db:provision

# 5. Iniciar em modo desenvolvimento
npm run dev
```

A aplicação ficará disponível em `http://localhost:3000`.

---

## 10. Configuração do Supabase

1. Crie um novo projeto no Supabase.
2. No **SQL Editor** (ou via Supabase CLI), execute as migrations em ordem:
   - `supabase/migrations/0001_enums_and_extensions.sql`
   - `supabase/migrations/0002_core_tables.sql`
   - `supabase/migrations/0003_indexes.sql`
   - `supabase/migrations/0004_rls_and_security.sql`
   - `supabase/migrations/0005_security_hardening.sql`
   - `supabase/migrations/0006_security_hardening_v2.sql`
3. Em **Authentication → Providers → Email**, mantenha o login por e-mail ativo e desative o cadastro público (`Disable signups`), pois o acesso é controlado internamente.
4. Em **Authentication → URL Configuration**, configure `Site URL` e `Redirect URLs` com o endereço local (`http://localhost:3000`) e o domínio publicado na Vercel.
5. Com `SUPABASE_SERVICE_ROLE_KEY`, `FISCALDESK_ADMIN_PASSWORD` e `FISCALDESK_DEMO_PASSWORD` configuradas no `.env.local`, execute `npm run db:provision` para criar os usuários operacionais e os 3 perfis demonstrativos somente leitura no Supabase Auth.
6. Execute `supabase/seed.sql` no SQL Editor para popular as 12 empresas `(DEMO)`, regras de obrigações, 3 competências fiscais (`10/2026`, `11/2026` e `12/2026`), certificados, documentos e alertas.

---

## 11. Variáveis de ambiente

Consulte `.env.example` na raiz do projeto:

| Variável | Obrigatória | Escopo | Descrição |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Sim | Cliente e servidor | URL pública do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sim | Cliente e servidor | Chave pública (`anon`) do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Apenas provisionamento/testes | Somente servidor/CLI | Usada exclusivamente por `npm run db:provision` e `npm run test:rls`. Nunca configurar em `NEXT_PUBLIC_*` |
| `NEXT_PUBLIC_APP_URL` | Recomendada | Cliente e servidor | URL base da aplicação (local ou produção) |
| `FISCALDESK_ADMIN_PASSWORD` | Provisionamento/testes | Somente servidor/CLI | Senha privada das contas operacionais (`is_demo = false`, mínimo 12 caracteres). Nunca expor no cliente |
| `FISCALDESK_DEMO_PASSWORD` | Recomendada (vitrine) | Somente servidor | Senha exclusiva das 3 contas demonstrativas somente leitura (`is_demo = true`, usada pela Server Action de acesso rápido) |
| `ENABLE_DEMO_LOGIN` | Opcional | Somente servidor | Defina como `false` para desabilitar os botões de acesso demonstrativo na tela de login |

---

## 12. Contas demonstrativas e operacionais

Todos os registros são **exclusivamente fictícios**, com CNPJs demonstrativos não válidos (`00.000.101/0001-00` a `00.000.112/0001-00`) e e-mails no domínio `@exemplo.com.br`. Nenhuma senha é versionada no repositório ou embutida no bundle JavaScript.

### Contas demonstrativas somente leitura (`is_demo = true`, acesso rápido na tela de login)

| Perfil | E-mail | Escopo de acesso |
| --- | --- | --- |
| Administrador (Demo) | `demo@exemplo.com.br` | Visualização global (12 empresas) sem permissão de alterar/excluir registros ou acessar `/usuarios` e `/configuracoes` |
| Analista Fiscal (Demo) | `demo.analista@exemplo.com.br` | Visualização somente leitura da carteira demonstrativa de analista |
| Cliente (Demo) | `demo.cliente@exemplo.com.br` | Consulta somente leitura da própria empresa (`Alvorada Comércio (DEMO)`) |

### Contas operacionais (`is_demo = false`, senha definida exclusivamente via `FISCALDESK_ADMIN_PASSWORD`)

| Perfil | E-mail | Escopo de acesso |
| --- | --- | --- |
| Administrador | `admin@exemplo.com.br` | Gestão completa de empresas, obrigações, certificados, documentos, alertas, regras e usuários |
| Analista fiscal | `ana.lima@exemplo.com.br`, `bruno.costa@exemplo.com.br`, `carla.mendes@exemplo.com.br` | Operação restrita às empresas da própria carteira (sem exclusão definitiva nem área administrativa) |
| Cliente | `cliente.alvorada@exemplo.com.br` | Consulta somente da própria empresa (`Alvorada Comércio (DEMO)`) |

---

## 13. Testes e CI

### Comandos disponíveis

```bash
npm run typecheck   # Verificação de tipos TypeScript (strict)
npm run lint        # Verificação ESLint
npm run test:unit   # 29 testes unitários (regras fiscais, métricas, certificados, documentos, alertas, schemas e permissões)
npm run test:rls    # 5 testes de integração RLS contra instância Supabase ativa
npm run build       # Build de produção Next.js
```

### Integração Contínua

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) executa automaticamente em pushes para `main` e Pull Requests:

1. `npm ci`
2. `npm audit --omit=dev --audit-level=high`
3. `npm run typecheck`
4. `npm run lint`
5. `npm run test:unit`
6. `npm run build`

---

## 14. Publicação e capturas de tela

- **Aplicação publicada (Vercel)**: [https://fiscaldesk-seven.vercel.app](https://fiscaldesk-seven.vercel.app)
- **Repositório GitHub**: [https://github.com/nandorochaba/FiscalDesk](https://github.com/nandorochaba/FiscalDesk)

### Capturas reais da aplicação em produção

#### Visão geral (Dashboard gerencial)
![Dashboard gerencial do FiscalDesk](docs/screenshots/01-dashboard.png)

#### Agenda fiscal
![Agenda fiscal com filtros combinados e status](docs/screenshots/02-agenda-fiscal.png)

#### Detalhes da empresa em abas
![Visão detalhada da empresa em abas](docs/screenshots/03-empresa-detalhes.png)

#### Certificados digitais
![Controle de certificados digitais com status calculado](docs/screenshots/04-certificados.png)

#### Caixa de entrada de documentos
![Caixa de entrada de documentos com classificação assistida](docs/screenshots/05-documentos.png)

---

## 15. Decisões técnicas

- **Cálculo dinâmico em vez de status redundante no banco**: tanto o atraso de obrigações não entregues quanto a faixa de validade de certificados digitais são calculados a partir da data corrente, eliminando divergências causadas por jobs não executados.
- **Regras fiscais configuráveis em tabela dedicada (`obligation_rules`)**: evita hardcode de vencimentos no código-fonte e deixa transparente que o conjunto demonstrativo é configurável pelo escritório.
- **Defesa em profundidade com RLS**: a segurança não depende apenas da interface ou de checagens no frontend; todas as consultas passam pelas políticas do PostgreSQL.
- **Registro documental sem upload público**: para evitar exposição indevida de arquivos sem bucket privado configurado e auditado, o módulo de documentos mantém o registro documental completo com fluxo de status e trilha de auditoria.

---

## 16. Limitações conhecidas

- **Envio de alertas simulado**: o módulo `/alertas` simula o processamento (`enviado` / `falhou`) e registra auditoria no banco, sem realizar disparos reais via WhatsApp ou SMTP.
- **Armazenamento de arquivos**: o módulo `/documentos` registra metadados, origem e classificação documental, sem upload binário para storage externo nesta versão.
- **Regras fiscais demonstrativas**: os dias de vencimento em `obligation_rules` são exemplos configuráveis para demonstração e não representam um calendário oficial da Receita Federal ou de prefeituras.

---

## 17. Evoluções futuras

Os itens abaixo **não estão implementados** nesta versão e compõem o roadmap de evolução do produto:

- Integração real com API oficial do WhatsApp Business.
- Integração real com provedor de e-mail transacional.
- OCR automático para extração de dados de documentos fiscais.
- Importação e leitura automática de arquivos XML de NF-e/NFS-e.
- Integração bidirecional com sistemas contábeis e ERPs.
- Sincronização com calendário fiscal oficial atualizado por município e UF.
- Automações programadas em background (cron/filas) para geração periódica de obrigações e alertas.
