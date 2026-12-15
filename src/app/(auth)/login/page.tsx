import type { Metadata } from "next";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/features/auth/components/login-form";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Acesso ao sistema",
};

interface LoginPageProps {
  searchParams?: {
    redirect?: string;
    erro?: string;
  };
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  const configError = !isSupabaseConfigured() || searchParams?.erro === "configuracao";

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
              Use suas credenciais de acesso ou selecione um perfil demonstrativo abaixo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm redirectTo={searchParams?.redirect} configError={configError} />
          </CardContent>
        </Card>

        <p className="text-center text-xs text-ink-muted">
          Ambiente demonstrativo com dados fictícios. Cadastro público desabilitado.
        </p>
      </div>
    </div>
  );
}
