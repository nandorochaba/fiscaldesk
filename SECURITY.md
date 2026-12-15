# Política e Arquitetura de Segurança — FiscalDesk

Este documento descreve as precauções, controles implementados, limitações e diretrizes de segurança adotadas no **FiscalDesk**.

---

## 1. Arquitetura de segurança

O sistema aplica **defesa em profundidade** em três camadas independentes:

1. **Transporte e cabeçalhos HTTP (`next.config.mjs` / Vercel)**:
   - HTTPS obrigatório com `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`).
   - `Content-Security-Policy` restritiva (`frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, conexões restritas ao próprio domínio e `*.supabase.co`).
   - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` e `Permissions-Policy` bloqueando câmera, microfone e geolocalização.
   - `poweredByHeader: false` e `Cache-Control: no-store` em respostas privadas/exportações.
2. **Aplicação e servidor (Next.js App Router + Server Actions + Route Handlers)**:
   - Middleware de sessão (`src/lib/supabase/middleware.ts`) protege todas as rotas privadas.
   - Toda Server Action e Route Handler revalida a sessão via `supabase.auth.getUser()` e verifica permissões em `src/lib/auth/permissions.ts` antes de acessar dados.
   - Entradas são validadas no servidor com schemas **Zod** antes de qualquer operação no banco.
3. **Banco de dados (Supabase PostgreSQL + RLS)**:
   - Todas as 8 tabelas possuem **Row Level Security (RLS)** habilitado e privilégios SQL restritos (`anon` sem acesso direto às tabelas; `authenticated` sem `TRUNCATE/TRIGGER/REFERENCES`).

---

## 2. Estratégia de autenticação

- **Provedor**: Supabase Auth com e-mail e senha (`signInWithPassword`), gerenciado via cookies HTTP pela biblioteca `@supabase/ssr`.
- **Cadastro público desabilitado**: novos usuários não podem se auto-cadastrar pela interface pública.
- **Proteção contra Open Redirect**: o parâmetro `redirect` no login aceita apenas caminhos internos iniciados por `/` e rejeita `//`.
- **Rate limiting**: `loginAction` aplica limite por IP em janela deslizante para conter tentativas repetidas de força bruta.

---

## 3. Estratégia de autorização

O controle de acesso combina **RBAC** (Admin, Analista, Cliente) com **isolamento por propriedade** e **modo demonstração**:

- **Administrador**: acesso integral às empresas, obrigações, certificados, documentos, alertas, relatórios e regras configuráveis.
- **Analista**: restrito às empresas sob sua responsabilidade (`companies.responsavel_id = auth.uid()`), sem acesso a configurações administrativas, gerenciamento de usuários ou exclusão definitiva de registros operacionais.
- **Cliente**: acesso exclusivamente em leitura à sua própria empresa (`profiles.empresa_id`), sem visualização de alertas internos ou relatórios gerenciais.
- **Conta demonstrativa (`is_demo = true`)**: bloqueada para inserções, edições, exclusões e alterações administrativas tanto na camada de aplicação quanto nas políticas e triggers do PostgreSQL.

---

## 4. Políticas RLS e integridade no banco

As migrations em `supabase/migrations/` implementam:

- **Políticas em todas as 8 tabelas**: `profiles`, `companies`, `obligation_rules`, `obligations`, `certificates`, `documents`, `alerts` e `audit_events`.
- **Funções auxiliares `SECURITY DEFINER` com `search_path = public`**: `current_user_role()`, `current_user_company_id()`, `current_user_is_demo()`, `analyst_owns_company(uuid)` e `log_audit_event(...)`, com execução restrita a `authenticated`.
- **Proteção anti-escalonamento de privilégios**: trigger `trg_prevent_profile_privilege_escalation` impede que usuários não administradores alterem `papel`, `empresa_id`, `is_demo` ou `email` no próprio perfil.
- **Auditoria protegida**: `audit_events` não possui políticas de `UPDATE`/`DELETE` e não aceita `INSERT` direto pelo cliente autenticado; gravações ocorrem exclusivamente pela função `log_audit_event`, que valida o papel e a propriedade do recurso antes de registrar o evento.

---

## 5. Gerenciamento de secrets

- Nenhuma credencial privilegiada, token ou chave privada é versionada no repositório.
- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` são públicas por natureza da arquitetura Supabase e operam sempre subordinadas ao RLS.
- `SUPABASE_SERVICE_ROLE_KEY` nunca é exposta ao navegador nem configurada na Vercel; é utilizada apenas em scripts locais de provisionamento (`npm run db:provision`) e na suíte de integração RLS (`npm run test:rls`).
- O módulo de certificados digitais armazena apenas metadados (`tipo`, `titular`, `validade`), sem senhas ou arquivos privados (`.pfx`/`.p12`).

---

## 6. Proteção das APIs e contra ataques comuns

- **SQL Injection**: consultas realizadas via cliente tipado do Supabase/PostgREST com parâmetros vinculados, além de sanitização explícita de caracteres estruturais (`,`, `(`, `)`, `\`) em filtros `.or()`.
- **CSV Injection**: a exportação em `/api/relatorios/export` valida parâmetros com Zod, aplica rate limiting por usuário autenticado e neutraliza células iniciadas por `=`, `+`, `-` ou `@`.
- **IDOR / BOLA**: o uso de UUIDs na URL não concede acesso; todas as consultas passam pelo filtro RLS no PostgreSQL vinculado ao `auth.uid()`.
- **Dados 100% fictícios**: ambiente público utiliza exclusivamente empresas `(DEMO)`, CNPJs demonstrativos não válidos e e-mails `@exemplo.com.br`.

---

## 7. Processo de atualização de dependências e verificação contínua

- O pipeline `.github/workflows/ci.yml` valida automaticamente `typecheck`, `lint`, testes unitários (`vitest`) e `build` em cada push ou Pull Request para `main`.
- Auditorias periódicas com `npm audit` e atualizações de segurança são aplicadas nas séries suportadas.
- **Limitações conhecidas**: o rate limiting em memória atua por instância serverless (não distribuído entre regiões); o upgrade para Next.js 15/16 exige atualização prévia do runtime para Node.js 20+.

---

## 8. Como reportar vulnerabilidades

Caso identifique qualquer falha de segurança neste projeto:

1. **Não** abra uma *issue* pública com detalhes exploráveis.
2. Envie o relato diretamente para **nandoxzyz@gmail.com** ou via contato profissional listado em [github.com/nandorochaba](https://github.com/nandorochaba), descrevendo o comportamento observado e os passos mínimos para reprodução.
3. Os relatos válidos serão analisados e corrigidos em migration ou patch versionado antes da divulgação.
