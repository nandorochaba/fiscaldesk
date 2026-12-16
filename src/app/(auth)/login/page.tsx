import type { Metadata } from "next";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/features/auth/components/login-form";
import { sanitizeRedirectPath } from "@/lib/auth/redirect";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Acesso ao sistema",
};

interface LoginPageProps {
  searchParams?: Promise<{
    redirect?: string;
    erro?: string;
  }>;
}

function isDemoShowcaseEnabled(): boolean {
  if (process.env.ENABLE_DEMO_LOGIN === "false") {
    return false;
  }
  const demoPassword =
    process.env.FISCALDESK_DEMO_PASSWORD?.trim() ||
    process.env.DEMO_DEFAULT_PASSWORD?.trim() ||
    "";
  return demoPassword.length >= 6;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const configError = !isSupabaseConfigured() || resolvedSearchParams?.erro === "configuracao";
  const safeRedirect = resolvedSearchParams?.redirect
    ? sanitizeRedirectPath(resolvedSearchParams.redirect)
    : undefined;
  const demoLoginEnabled = !configError && isDemoShowcaseEnabled();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <BrandLogo />
          <p className="mt-2 text-sm text-ink-secondary">
            Gestão de obrigações fiscais e rotinas operacionais
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Entrar na plataforma</CardTitle>
            <CardDescription>
              Use suas credenciais de acesso ou explore um dos perfis demonstrativos somente leitura
              abaixo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm
              redirectTo={safeRedirect}
              configError={configError}
              demoLoginEnabled={demoLoginEnabled}
            />
          </CardContent>
        </Card>

        <p className="text-center text-xs text-ink-muted">
          Ambiente demonstrativo com dados fictícios. Cadastro público desabilitado.
        </p>
      </div>
    </div>
  );
}
