"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { AlertCircle, KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  loginAction,
  loginDemoPersonaAction,
  type AuthActionState,
  type DemoPersona,
} from "@/features/auth/actions";

const INITIAL_STATE: AuthActionState = { error: null };

interface DemoShowcaseProfile {
  persona: DemoPersona;
  label: string;
  role: string;
}

const DEMO_SHOWCASE_PROFILES: DemoShowcaseProfile[] = [
  {
    persona: "admin",
    label: "Administrador (Demo)",
    role: "Visão global • somente leitura",
  },
  {
    persona: "analista",
    label: "Analista Fiscal (Demo)",
    role: "Carteira própria • somente leitura",
  },
  {
    persona: "cliente",
    label: "Cliente (Demo)",
    role: "Empresa própria • somente leitura",
  },
];

function SubmitButton({ disabled }: { disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" size="lg" loading={pending} disabled={disabled}>
      Entrar no FiscalDesk
    </Button>
  );
}

interface LoginFormProps {
  redirectTo?: string;
  configError?: boolean;
  demoLoginEnabled?: boolean;
}

export function LoginForm({
  redirectTo,
  configError = false,
  demoLoginEnabled = false,
}: LoginFormProps) {
  const [state, formAction] = React.useActionState(loginAction, INITIAL_STATE);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [demoError, setDemoError] = React.useState<string | null>(null);
  const [demoLoading, setDemoLoading] = React.useState<DemoPersona | null>(null);

  async function handleDemoLogin(persona: DemoPersona) {
    setDemoError(null);
    setDemoLoading(persona);
    try {
      const result = await loginDemoPersonaAction(persona, redirectTo);
      if (result?.error) {
        setDemoError(result.error);
      }
    } finally {
      setDemoLoading(null);
    }
  }

  const displayedError = demoError ?? state.error;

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

      {displayedError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{displayedError}</p>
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

        <SubmitButton disabled={demoLoading !== null} />
      </form>

      {demoLoginEnabled ? (
        <div className="border-t border-surface-border pt-5">
          <div className="mb-3 flex items-center gap-2 text-xs font-medium text-ink-secondary">
            <KeyRound className="h-3.5 w-3.5 text-brand-700" />
            <span>Acesso demonstrativo (somente leitura)</span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {DEMO_SHOWCASE_PROFILES.map((profile) => {
              const isLoading = demoLoading === profile.persona;
              return (
                <button
                  key={profile.persona}
                  type="button"
                  disabled={demoLoading !== null}
                  onClick={() => handleDemoLogin(profile.persona)}
                  className="flex items-center justify-between rounded-lg border border-surface-border bg-surface-canvas px-3 py-2 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    <span className="block text-xs font-semibold text-ink-primary">
                      {profile.label}
                    </span>
                    <span className="block text-[11px] text-ink-muted">{profile.role}</span>
                  </span>
                  <span className="text-[11px] font-medium text-brand-700">
                    {isLoading ? "Entrando..." : "Explorar"}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-700" />
            <span>
              Sessões demonstrativas autenticadas no servidor com isolamento RLS e bloqueio de
              escrita no banco.
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
