# Changelog — FiscalDesk

Todas as mudanças relevantes deste projeto são documentadas neste arquivo seguindo o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico (SemVer)](https://semver.org/lang/pt-BR/).

---

## [1.1.0] — 2026-12-16

### Contexto (Por quê foi feito)
Após auditoria white-box completa de segurança (Next.js App Router, Server Actions, Route Handlers, políticas RLS/RPCs no Supabase e árvore de dependências), foram identificados **9 achados de segurança** (`FD-AUD-01` a `FD-AUD-09`) e **17 avisos no `npm audit`** (3 em produção: 1 Crítico em `next@14.2.35`, 2 Altos em `postcss` e `zod@3.25.76`). Esta versão remedia todos os achados, ativa 3 personas demonstrativas somente leitura sem expor senhas no navegador e zera vulnerabilidades em produção e desenvolvimento.

### Segurança (O quê e Como foi feito)
- **`FD-AUD-01` (Crítica — Upgrade Next.js 16 + Zod v4 + CI):** atualização para `next@16.5.2`, `react@19.3.1`, `zod@^4.6.7`, `@supabase/ssr@^0.12.7`, `@supabase/supabase-js@^2.120.1`, `eslint@^9.39.0`, `eslint-config-next@16.5.2` e `vitest@^5.1.2`; migração de `src/middleware.ts` para `src/proxy.ts`, `.eslintrc.json` para `eslint.config.mjs`, `images.unoptimized: true` em `next.config.mjs` e etapa bloqueante `npm audit --omit=dev --audit-level=high` no `.github/workflows/ci.yml`.
- **`FD-AUD-02` (Alta — Acesso Demonstrativo Seguro Sem Senhas no Cliente):** removida a senha hardcoded de `src/features/auth/components/login-form.tsx`; criada a Server Action `loginDemoPersonaAction` para os 3 perfis somente leitura (`demo@exemplo.com.br`, `demo.analista@exemplo.com.br`, `demo.cliente@exemplo.com.br`) usando `FISCALDESK_DEMO_PASSWORD` no servidor com verificação *fail-closed* de `is_demo = true`; rotação das senhas das contas operacionais em `scripts/provision-demo.ts` (`FISCALDESK_ADMIN_PASSWORD` obrigatória e distinta).
- **`FD-AUD-03` (Alta — Paridade RLS em `profiles`, `audit_events` e `obligation_rules`):** migration `supabase/migrations/0006_security_hardening_v2.sql` bloqueando leitura direta de perfis de terceiros, logs administrativos e regras pela conta demo; criada RPC `list_operational_analysts()` sem e-mails/clientes e `analyst_can_read_company()` para leitura segura do analista demo.
- **`FD-AUD-04` (Média — Open Redirect):** criado `src/lib/auth/redirect.ts` (`sanitizeRedirectPath`) bloqueando `//`, barra invertida (`\`), caracteres de controle e rotas fora da allowlist da UI (incluindo `/api/*`).
- **`FD-AUD-05` (Média — Rate Limit de Login):** `extractClientIp` priorizando cabeçalhos de borda e salto confiável à direita de `x-forwarded-for`, limite duplo por IP e por e-mail normalizado e teto de `10.000` buckets em `src/lib/rate-limit.ts`.
- **`FD-AUD-06` (Média — Integridade de Auditoria e RLS Updates):** allowlist de entidades/ações, suporte a `obligation_batch` para analistas e limite de 4 KB em `log_audit_event`; tratamento de erros em `src/services/audit.ts`; `.select("id").single()` obrigatório nos `UPDATE`s de obrigações, certificados e regras.
- **`FD-AUD-07` (Média — Autorização e Validação):** restrição de `responsavel_id` em `companies`/`obligations` (app + RLS), remoção de `obligations:delete` e `certificates:delete` de `analista` em `src/lib/auth/permissions.ts` e validação de UUID/permissão em todas as `fetch*HistoryAction`.
- **`FD-AUD-08` (Baixa — Headers HTTP):** adicionados `Strict-Transport-Security`, `object-src 'none'` e `upgrade-insecure-requests` em `next.config.mjs`; `Cache-Control: private, no-store` e `401 JSON` em `/api/*` via `src/lib/supabase/middleware.ts`.
- **`FD-AUD-09` (Baixa — Filtros SSR, CSV e Docs):** validação de `searchParams` (`src/schemas/filters.ts`) e datas reais de calendário (`src/schemas/common.ts`), escape de `"%_*` em `sanitizeSearchTerm`, neutralização de espaços iniciais e `|` em `src/lib/csv.ts`, e inclusão das migrations `0005` e `0006` no `README.md` e `SECURITY.md`.

### Verificação
- `npm audit --omit=dev --audit-level=high` e `npm audit` completo: **0 vulnerabilidades**.
- `npm run typecheck`, `npm run lint`, `npm run build` (Next.js `16.5.2`) e `npm run test:unit` (**36/36**): **PASSOU**.
- `npm run test:rls` ao vivo contra o Supabase (`zjvxyrgxkutqoflxeoki`): **7/7** testes passaram; deploy validado em `https://fiscaldesk-seven.vercel.app`.

---

## [1.0.0] — 2026-12-15

### Adicionado
- Versão inicial completa do **FiscalDesk** (Next.js 14 App Router, Supabase Auth + PostgreSQL com RLS nas 8 tabelas, migrations `0001` a `0005`).
- Dashboard gerencial, agenda fiscal com geração mensal por regime, gestão de empresas, certificados digitais A1/A3, documentos com classificação assistida, alertas simulados, relatórios com exportação CSV e controle RBAC (`admin`, `analista`, `cliente` e conta `demo`).
