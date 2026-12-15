# Arquitetura Técnica — FiscalDesk

Este documento descreve a arquitetura, a modelagem de dados, a estratégia de segurança e as decisões de engenharia adotadas na construção do **FiscalDesk**.

## 1. Visão Geral em Camadas

O FiscalDesk foi estruturado sobre **Next.js (App Router)** com **TypeScript em modo strict** e **Supabase (PostgreSQL + Auth + Row Level Security)**, separando explicitamente a camada de apresentação, as ações de servidor, o acesso a dados, as validações e as regras puras de domínio.

```mermaid
flowchart TB
  UI["Interface Web (Next.js App Router + Tailwind + Lucide)"]
  MW["Middleware de Sessão (Supabase SSR)"]
  SA["Server Actions e Route Handlers"]
  VAL["Validação de Entrada (Zod Schemas)"]
  DOM["Regras de Domínio Puras (src/lib/domain)"]
  SRV["Serviços de Consulta e Auditoria (src/services)"]
  DB["Supabase PostgreSQL + Auth + RLS"]

  UI --> MW
  MW --> UI
  UI --> SA
  SA --> VAL
  VAL --> DOM
  SA --> SRV
  SRV --> DB
```

### Responsabilidade de cada camada

| Camada | Diretório | Responsabilidade |
| --- | --- | --- |
| Rotas e páginas | `src/app/` | Server Components protegidos por sessão e papel, carregamento inicial de dados e endpoint de exportação CSV (`/api/relatorios/export`). |
| Módulos funcionais | `src/features/` | Server Actions (`actions.ts`) e componentes interativos por domínio (agenda, empresas, certificados, documentos, alertas, dashboard, relatórios, regras e autenticação). |
| Serviços de dados | `src/services/` | Consultas tipadas ao Supabase e gravação centralizada na trilha de auditoria (`audit.ts`). |
| Domínio puro | `src/lib/domain/` | Funções determinísticas sem acoplamento ao banco ou UI: cálculo de atraso, geração mensal por regime, indicadores gerenciais, status de certificado por data, sugestão assistida de documentos e deduplicação de alertas. |
| Validação | `src/schemas/` | Schemas Zod aplicados antes de qualquer mutação no servidor. |
| Design System | `src/components/ui/` | Biblioteca interna reutilizável (botões, inputs, selects, modais, confirmação, paginação, badges, gráficos, estados vazios e skeletons). |
| Banco e segurança | `supabase/` | Migrations SQL versionadas (`0001` a `0004`), funções auxiliares `SECURITY DEFINER`, políticas RLS e seed demonstrativo. |

---

## 2. Modelo de Dados

O banco relacional possui 8 tabelas principais e 10 tipos enumerados, todos com identificadores `UUID`, chaves estrangeiras e timestamps gerenciados automaticamente por triggers `atualizado_em`.

```mermaid
erDiagram
  profiles ||--o{ companies : "responsavel_id"
  companies ||--o{ profiles : "empresa_id (cliente)"
  companies ||--o{ obligations : "empresa_id"
  profiles ||--o{ obligations : "responsavel_id"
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

### Garantias de integridade

- **Unicidade fiscal**: `UNIQUE (empresa_id, competencia, tipo)` em `obligations` impede duplicação de obrigações no mesmo mês/empresa/tipo tanto na criação manual quanto na geração em lote.
- **Formato de competência**: restrição `CHECK (competencia ~ '^(0[1-9]|1[0-2])/[0-9]{4}$')` garante padronização `MM/AAAA`.
- **Regras desacopladas de código**: `obligation_rules` armazena regras demonstrativas configuráveis por regime tributário, permitindo manutenção pela tela `/configuracoes` sem deploy.
- **Indexação orientada à operação**: 16 índices dedicados (`0003_indexes.sql`) cobrem filtros por empresa, responsável, competência, status, vencimento, validade de certificados e trilha de auditoria.

---

## 3. Estratégia de Segurança e Controle de Acesso

A segurança segue o princípio de **defesa em profundidade**: toda permissão é validada na camada de servidor (Middleware + `requireAuthenticatedProfile` + verificações em Server Actions) e reforçada no banco via **Row Level Security (RLS)** em todas as 8 tabelas.

### Matriz de permissões por perfil

| Recurso / Operação | Administrador | Analista | Cliente | Conta Demo (`is_demo = true`) |
| --- | --- | --- | --- | --- |
| Empresas | Todas (leitura e escrita) | Carteira atribuída (leitura) | Própria empresa (leitura) | Todas (somente leitura) |
| Obrigações fiscais | Todas (leitura e escrita) | Carteira atribuída (leitura e escrita) | Própria empresa (leitura) | Todas (somente leitura) |
| Certificados digitais | Todos (leitura e escrita) | Carteira atribuída (leitura e escrita) | Própria empresa (leitura) | Todos (somente leitura) |
| Documentos | Todos (leitura e escrita) | Carteira atribuída (leitura e escrita) | Própria empresa (leitura) | Todos (somente leitura) |
| Alertas demonstrativos | Todos (leitura e escrita) | Carteira atribuída (leitura e escrita) | Própria empresa (leitura) | Todos (somente leitura) |
| Relatórios e exportação CSV | Todos | Carteira atribuída | Bloqueado | Todos (somente leitura) |
| Regras de geração (`/configuracoes`) | Leitura e escrita | Bloqueado | Bloqueado | Somente leitura |
| Usuários e permissões (`/usuarios`) | Leitura | Bloqueado | Bloqueado | Somente leitura |

### Controles adicionais

- **Anti-escalonamento de privilégios**: trigger no PostgreSQL (`prevent_profile_privilege_escalation`) impede que usuários não administradores alterem `papel`, `empresa_id` ou `is_demo` no próprio registro em `profiles`.
- **Proteção contra IDOR**: mesmo que um UUID de outro cliente ou empresa seja informado na URL ou payload, as políticas RLS filtram e bloqueiam a operação no banco.
- **Isolamento da `service_role`**: a chave administrativa nunca é exposta ao navegador e só é utilizada em scripts de provisionamento local (`scripts/provision-demo.ts`) e testes de integração RLS.
- **Proteção contra CSV Injection**: células exportadas em `/api/relatorios/export` iniciadas por `=`, `+`, `-` ou `@` são neutralizadas antes da serialização UTF-8 com BOM.
- **Zero armazenamento de segredos de certificados**: o módulo de certificados guarda apenas metadados operacionais (`tipo`, `titular`, `validade`), sem senhas ou arquivos `.pfx`/`.p12`.

---

## 4. Regras de Domínio Críticas

1. **Atraso de obrigação (`src/lib/domain/obligations.ts`)**: uma obrigação nunca é marcada como atrasada depois de entregue; quando não entregue, considera-se atrasada se `vencimento < data_atual`.
2. **Taxa de entregas no prazo (`src/lib/domain/metrics.ts`)**: calculada exclusivamente sobre obrigações efetivamente entregues no período filtrado, comparando `entregue_em` com `vencimento`, sem misturar pendências no denominador.
3. **Status dinâmico de certificados (`src/lib/domain/certificates.ts`)**: derivado em tempo de execução a partir de `validade` versus data atual (`vencido`, `vencendo_15`, `vencendo_30`, `valido`), evitando estados obsoletos salvos no banco.
4. **Classificação assistida de documentos (`src/lib/domain/documents.ts`)**: analisa o nome do arquivo normalizando separadores (`_`, `.`, `-`) e propõe categoria (`nota`, `extrato`, `folha`, `guia`), exigindo confirmação explícita do operador antes da gravação.
5. **Deduplicação de alertas (`src/lib/domain/alerts.ts`)**: avalia as 5 condições operacionais e evita recriar alertas já existentes para a mesma combinação `empresa_id + canal + mensagem`.
