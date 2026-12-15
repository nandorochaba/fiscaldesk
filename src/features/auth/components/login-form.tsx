"use client";

import * as React from "react";
import { useFormState, useFormStatus } from "react-dom";
import { AlertCircle, KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loginAction, type AuthActionState } from "@/features/auth/actions";

const INITIAL_STATE: AuthActionState = { error: null };

interface QuickAccount {
  label: string;
  role: string;
  email: string;
}

const DEMO_QUICK_ACCOUNTS: QuickAccount[] = [
  { label: "Conta Demonstrativa", role: "Somente leitura", email: "demo@exemplo.com.br" },
  { label: "Administrador", role: "Acesso completo", email: "admin@exemplo.com.br" },
  { label: "Analista Fiscal", role: "Carteira própria", email: "ana.lima@exemplo.com.br" },
  { label: "Cliente", role: "Empresa própria", email: "cliente.alvorada@exemplo.com.br" },
];

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" size="lg" loading={pending}>
      Entrar no FiscalDesk
    </Button>
  );
}

interface LoginFormProps {
  redirectTo?: string;
  configError?: boolean;
}

export function LoginForm({ redirectTo, configError = false }: LoginFormProps) {
  const [state, formAction] = useFormState(loginAction, INITIAL_STATE);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");

  function fillDemoAccount(targetEmail: string) {
    setEmail(targetEmail);
    setPassword("FiscalDesk@2026");
  }

  return (
    <div className="space-y-6">
      {configError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            Conexão com o Supabase ainda não configurada neste ambiente. Defina{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> e{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> para autenticar.
          </p>
        </div>
      ) : null}

      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{state.error}</p>
        </div>
      ) : null}

      <form action={formAction} className="space-y-4">
        {redirectTo ? <input type="hidden" name="redirect" value={redirectTo} /> : null}

        <Input
          name="email"
          type="email"
          label="E-mail corporativo"
          placeholder="nome@exemplo.com.br"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <Input
          name="password"
          type="password"
          label="Senha"
          placeholder="••••••••"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <SubmitButton />
      </form>

      <div className="border-t border-surface-border pt-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-medium text-ink-secondary">
          <KeyRound className="h-3.5 w-3.5 text-brand-700" />
          <span>Perfis demonstrativos (preenchimento rápido)</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {DEMO_QUICK_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              onClick={() => fillDemoAccount(account.email)}
              className="rounded-lg border border-surface-border bg-surface-canvas px-3 py-2 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              <span className="block text-xs font-semibold text-ink-primary">{account.label}</span>
              <span className="block text-[11px] text-ink-muted">{account.role}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-700" />
          <span>Autenticação real via Supabase Auth com isolamento por perfil (RLS).</span>
        </div>
      </div>
    </div>
  );
}
