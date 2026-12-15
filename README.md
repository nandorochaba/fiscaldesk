# FiscalDesk

Sistema web full-stack para gestão de obrigações fiscais, certificados digitais, entrada documental e acompanhamento operacional de escritórios de contabilidade.

> Projeto de portfólio desenvolvido com dados 100% fictícios e foco em arquitetura modular, segurança com Row Level Security (RLS) no PostgreSQL e experiência de uso voltada à produtividade.

## Problema que resolve

Escritórios de contabilidade lidam diariamente com dezenas de empresas distribuídas entre diferentes regimes tributários (Simples Nacional, Lucro Presumido, Lucro Real e MEI), prazos recorrentes por competência, vencimento de certificados digitais e recebimento fragmentado de documentos. Quando esse controle depende de planilhas isoladas e mensagens dispersas, atrasos passam despercebidos, a carga dos analistas fica desequilibrada e a visibilidade gerencial se perde.

O **FiscalDesk** centraliza a rotina fiscal em uma única plataforma com controle de acesso por perfil (Administrador, Analista e Cliente), histórico de auditoria e indicadores baseados diretamente no banco de dados.

## Stack utilizada

- **Frontend:** Next.js 14 (App Router), React 18, TypeScript (`strict`), Tailwind CSS, Lucide React
- **Backend e Banco de Dados:** Next.js Server Actions, Supabase PostgreSQL, Supabase Auth (`@supabase/ssr`), Row Level Security (RLS), Zod
- **Qualidade e CI:** Vitest, ESLint, TypeScript typecheck, GitHub Actions

## Arquitetura e diretórios

```text
src/
├── app/              # Rotas App Router (autenticação e painel protegido)
├── components/       # Design system próprio (ui/) e shell responsivo (layout/)
├── features/         # Módulos funcionais isolados por domínio
├── hooks/            # Hooks reutilizáveis
├── lib/              # Clientes Supabase, sessão, matriz de permissões e utilitários
├── schemas/          # Validações Zod
├── services/         # Acesso a dados e serviços externos
└── types/            # Tipagens TypeScript espelhando o schema PostgreSQL

supabase/
├── migrations/       # Migrations SQL versionadas (schema, índices e RLS)
└── seed.sql          # Massa de dados demonstrativa 100% fictícia

tests/
├── unit/             # Testes unitários de permissões, validações e regras
└── integration/      # Testes de integração das políticas RLS por perfil
```

## Modelo de dados (Fase 1)

As migrations em `supabase/migrations/` criam e versionam 8 tabelas principais com identificadores UUID, chaves estrangeiras, índices compostos e RLS habilitado:

- `profiles` — perfis vinculados ao `auth.users` com papel (`admin`, `analista`, `cliente`) e flag `is_demo`
- `companies` — carteira de empresas atendidas, regime tributário e analista responsável
- `obligation_rules` — regras configuráveis demonstrativas por regime tributário
- `obligations` — obrigações fiscais por empresa, competência e tipo (com restrição anti-duplicidade)
- `certificates` — controle de validade de certificados digitais A1 e A3 (sem armazenamento de senhas ou arquivos privados)
- `documents` — caixa de entrada documental e etapas de classificação
- `alerts` — registro de alertas operacionais e histórico de processamento
- `audit_events` — trilha de auditoria das operações relevantes

## Segurança e permissões

- **RLS ativo em todas as tabelas** com funções auxiliares `SECURITY DEFINER` e `search_path` fixo.
- **Proteção contra escalonamento de privilégios** por trigger no PostgreSQL (impede que usuários comuns alterem seu próprio papel ou vínculo empresarial).
- **Conta demonstrativa restrita** validada tanto na camada de servidor quanto nas políticas RLS (bloqueia exclusões, alterações administrativas e gestão de usuários).
- **Cadastro público desabilitado** no Supabase Auth; `service_role` nunca exposta ao cliente.

## Como executar localmente

1. Instale as dependências:

```bash
npm install
```

2. Copie o arquivo de ambiente e preencha com as credenciais do seu projeto Supabase:

```bash
cp .env.example .env.local
```

3. Aplique as migrations em `supabase/migrations/` (na ordem `0001` a `0004`) no banco PostgreSQL do Supabase.

4. Provisione os usuários demonstrativos no Supabase Auth e aplique o `supabase/seed.sql`:

```bash
npm run db:provision
```

5. Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

## Credenciais demonstrativas (após provisionamento)

Todos os acessos utilizam e-mails fictícios no domínio `@exemplo.com.br` e senha padrão `FiscalDesk@2026` (configurável via `FISCALDESK_DEMO_PASSWORD` no provisionamento):

| Perfil | E-mail | Escopo |
| :--- | :--- | :--- |
| Conta Demonstrativa | `demo@exemplo.com.br` | Visualização geral em modo somente leitura |
| Administrador | `admin@exemplo.com.br` | Gestão completa do escritório |
| Analista Fiscal | `ana.lima@exemplo.com.br` | Somente empresas sob sua responsabilidade |
| Cliente | `cliente.alvorada@exemplo.com.br` | Somente dados da própria empresa |

## Scripts disponíveis

- `npm run dev` — servidor de desenvolvimento
- `npm run typecheck` — verificação estrita de tipos TypeScript
- `npm run lint` — análise estática com ESLint
- `npm run test:unit` — testes unitários
- `npm run test:rls` — testes de integração das políticas RLS contra o Supabase
- `npm run build` — build de produção

## Status das entregas

- **Implementado (Fase 1):** fundação Next.js + TypeScript strict + Tailwind, modelagem SQL completa com migrations e índices, políticas RLS com proteção contra escalonamento, seed fictício com 12 empresas e 3 competências, autenticação real via Supabase Auth, proteção de rotas, shell responsivo com design system base, testes unitários/RLS e CI.
- **Em evolução nas próximas fases:** Agenda Fiscal e Gestão de Empresas (Fase 2), Dashboard Gerencial e Relatórios CSV (Fase 3), Certificados Digitais e Documentos (Fase 4), Alertas demonstrativos (Fase 5) e publicação final na Vercel com capturas reais (Fase 6).
