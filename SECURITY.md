# Política e Arquitetura de Segurança — FiscalDesk

Este documento descreve as precauções, controles implementados, limitações e diretrizes de segurança adotadas no **FiscalDesk**.

---

## 1. Arquitetura de segurança

O sistema aplica **defesa em profundidade** em três camadas independentes:

1. **Transporte e cabeçalhos HTTP (`next.config.mjs` / `src/proxy.ts`)**:
   - HTTPS obrigatório em produção com `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`) e `upgrade-insecure-requests`.
   - `Content-Security-Policy` restritiva (`object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, conexões restritas ao próprio domínio e `*.supabase.co`).
   - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` e `Permissions-Policy` bloqueando câmera, microfone e geolocalização.
   - `poweredByHeader: false`, `images.unoptimized: true` (desativando `/_next/image`) e `Cache-Control: private, no-store` em respostas privadas e exportações.
2. **Aplicação e servidor (Next.js 16 App Router + Server Actions + Route Handlers)**:
   - Middleware de sessão (`src/lib/supabase/middleware.ts`) protege todas as rotas privadas (retornando `401 JSON` para `/api/*` sem sessão).
   - Toda Server Action, página SSR e Route Handler revalida a sessão via `supabase.auth.getUser()`, valida entradas/filtros com **Zod v4** e verifica permissões em `src/lib/auth/permissions.ts` antes de acessar dados.
3. **Banco de dados (Supabase PostgreSQL + RLS)**:
   - Todas as 8 tabelas possuem **Row Level Security (RLS)** habilitado e privilégios SQL restritos (`anon` sem acesso direto às tabelas; `authenticated` sem `TRUNCATE/TRIGGER/REFERENCES`).

---

## 2. Estratégia de autenticação

- **Provedor**: Supabase Auth com e-mail e senha (`signInWithPassword`), gerenciado via cookies HTTP pela biblioteca `@supabase/ssr`.
- **Cadastro público desabilitado**: novos usuários não podem se auto-cadastrar pela interface pública.
- **Acesso demonstrativo seguro**: os botões de exploração na tela de login (`Administrador`, `Analista Fiscal` e `Cliente`) operam via Server Action dedicada (`loginDemoPersonaAction`), sem expor senhas no bundle do navegador, condicionada a `FISCALDESK_DEMO_PASSWORD` no servidor e com verificação fail-closed de `is_demo = true` após autenticar.
- **Proteção contra Open Redirect**: `sanitizeRedirectPath` rejeita URLs absolutas, `//`, barra invertida (`\`), caracteres de controle e rotas fora da allowlist de páginas internas (incluindo `/api/*`).
- **Rate limiting**: `loginAction` aplica limite por IP confiável (`x-vercel-forwarded-for`, `cf-connecting-ip`, `x-real-ip` ou salto confiável à direita de `x-forwarded-for`) **e** por e-mail normalizado, com teto rígido de memória (`10.000` buckets).

---

## 3. Estratégia de autorização

O controle de acesso combina **RBAC** (Admin, Analista, Cliente) com **isolamento por propriedade** e **modo demonstração**:

- **Administrador**: acesso integral às empresas, obrigações, certificados, documentos, alertas, relatórios e regras configuráveis.
- **Analista**: restrito às empresas sob sua responsabilidade (`companies.responsavel_id = auth.uid()`), sem acesso a configurações administrativas, gerenciamento de usuários, reatribuição de `responsavel_id` para terceiros ou exclusão definitiva de registros operacionais.
- **Cliente**: acesso exclusivamente em leitura à sua própria empresa (`profiles.empresa_id`), sem visualização de alertas internos ou relatórios gerenciais.
- **Contas demonstrativas (`is_demo = true`)**: bloqueadas para inserções, edições, exclusões, leitura direta de `profiles` de terceiros, `audit_events` e `obligation_rules` tanto na camada de aplicação quanto nas políticas e triggers do PostgreSQL.

---

## 4. Políticas RLS e integridade no banco

As migrations `0001` a `0006` em `supabase/migrations/` implementam:

- **Políticas em todas as 8 tabelas**: `profiles`, `companies`, `obligation_rules`, `obligations`, `certificates`, `documents`, `alerts` e `audit_events`.
- **Funções auxiliares `SECURITY DEFINER` com `search_path = public`**: `current_user_role()`, `current_user_company_id()`, `current_user_is_demo()`, `analyst_owns_company(uuid)`, `analyst_can_read_company(uuid)`, `is_valid_operational_responsible(uuid)`, `list_operational_analysts()` e `log_audit_event(...)`, com execução restrita a `authenticated`.
- **Privacidade de perfis**: `profiles_select_policy` limita leitura direta ao próprio perfil (ou admin não-demo); nomes de analistas para filtros e listagens são servidos pela RPC `list_operational_analysts()` sem expor e-mails nem perfis de clientes.
- **Proteção anti-escalonamento de privilégios**: trigger `trg_prevent_profile_privilege_escalation` impede que usuários não administradores alterem `papel`, `empresa_id`, `is_demo` ou `email` no próprio perfil.
- **Auditoria protegida**: `audit_events` bloqueia `INSERT`/`UPDATE`/`DELETE` diretos pelo cliente; gravações ocorrem exclusivamente pela função `log_audit_event`, que impõe allowlist de entidades/ações, limite de payload de 4 KB e verificação de papel/propriedade.

---

## 5. Gerenciamento de secrets

- Nenhuma credencial privilegiada, token ou chave privada é versionada no repositório nem embutida no bundle JavaScript do navegador.
- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` são públicas por natureza da arquitetura Supabase e operam sempre subordinadas ao RLS.
- `SUPABASE_SERVICE_ROLE_KEY` e `FISCALDESK_ADMIN_PASSWORD` nunca são expostas ao navegador; são usadas apenas em scripts locais de provisionamento (`npm run db:provision`) e na suíte de integração RLS (`npm run test:rls`).
- `FISCALDESK_DEMO_PASSWORD` permanece apenas no servidor para autenticação das 3 personas somente leitura (`is_demo = true`).
- O módulo de certificados digitais armazena apenas metadados (`tipo`, `titular`, `validade`), sem senhas ou arquivos privados (`.pfx`/`.p12`).

---

## 6. Proteção das APIs e contra ataques comuns

- **SQL / PostgREST Injection**: consultas via cliente tipado do Supabase/PostgREST com parâmetros vinculados, validação Zod de UUIDs/filtros SSR e sanitização explícita de `,`, `(`, `)`, `\`, `"`, `%`, `_` e `*` em buscas `.or()`.
- **CSV Injection**: a exportação em `/api/relatorios/export` valida parâmetros com Zod, aplica rate limiting por usuário autenticado e neutraliza células iniciadas por `=`, `+`, `-`, `@`, `|` ou caracteres de controle (inclusive precedidos por espaços).
- **IDOR / BOLA**: o uso de UUIDs na URL não concede acesso; todas as consultas passam pelo filtro RLS no PostgreSQL vinculado ao `auth.uid()`, e mutações via `UPDATE` validam `.select("id").single()` para evitar falsos sucessos.
- **Dados 100% fictícios**: ambiente público utiliza exclusivamente empresas `(DEMO)`, CNPJs demonstrativos não válidos e e-mails `@exemplo.com.br`.

---

## 7. Processo de atualização de dependências e verificação contínua

- O pipeline `.github/workflows/ci.yml` executa automaticamente em Node.js 22 a cada push ou Pull Request para `main`: `npm audit --omit=dev --audit-level=high` (bloqueante), `typecheck`, `lint`, `test:unit` e `build`.
- A stack principal (`Next.js 16`, `React 19`, `Zod 4`, `@supabase/ssr`) é mantida com **0 vulnerabilidades** conhecidas no `npm audit`.
- **Limitações conhecidas**: o rate limiting em memória atua por instância serverless (para múltiplas regiões em larga escala, complementar com WAF/Redis como Upstash e Turnstile no Supabase Auth).

---

## 8. Como reportar vulnerabilidades

Caso identifique qualquer falha de segurança neste projeto:

1. **Não** abra uma *issue* pública com detalhes exploráveis.
2. Envie o relato diretamente para **nandoxzyz@gmail.com** ou via contato profissional listado em [github.com/nandorochaba](https://github.com/nandorochaba), descrevendo o comportamento observado e os passos mínimos para reprodução.
3. Os relatos válidos serão analisados e corrigidos em migration ou patch versionado antes da divulgação.
