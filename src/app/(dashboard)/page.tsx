import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CalendarDays, FileText, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getRoleLabel } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Visão geral",
};

export default async function OverviewPage({
  searchParams,
}: {
  searchParams?: { acesso?: string };
}) {
  const profile = await requireAuthenticatedProfile("overview");
  const supabase = createSupabaseServerClient();

  const [companiesRes, obligationsRes, certificatesRes, documentsRes] = await Promise.all([
    supabase.from("companies").select("id", { count: "exact", head: true }),
    supabase.from("obligations").select("id", { count: "exact", head: true }),
    supabase.from("certificates").select("id", { count: "exact", head: true }),
    supabase.from("documents").select("id", { count: "exact", head: true }),
  ]);

  const metrics = [
    {
      label: "Empresas no escopo",
      value: companiesRes.count ?? 0,
      href: "/empresas",
      icon: Building2,
    },
    {
      label: "Obrigações registradas",
      value: obligationsRes.count ?? 0,
      href: "/agenda",
      icon: CalendarDays,
    },
    {
      label: "Certificados digitais",
      value: certificatesRes.count ?? 0,
      href: "/certificados",
      icon: ShieldCheck,
    },
    {
      label: "Documentos recebidos",
      value: documentsRes.count ?? 0,
      href: "/documentos",
      icon: FileText,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Visão geral</h1>
          <p className="text-sm text-ink-secondary">
            Acompanhe a operação fiscal do escritório.
          </p>
        </div>
        <Badge tone={profile.is_demo ? "warning" : "brand"} dot>
          {getRoleLabel(profile.papel, profile.is_demo)}
        </Badge>
      </div>

      {searchParams?.acesso === "restrito" ? (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          Seu perfil atual não tem permissão para acessar a área solicitada.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Link key={metric.label} href={metric.href} className="group block">
              <Card className="transition-shadow group-hover:shadow-card-hover">
                <CardContent className="flex items-start justify-between p-5">
                  <div>
                    <p className="text-sm font-medium text-ink-secondary">{metric.label}</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary tabular-nums">
                      {metric.value}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <Icon className="h-5 w-5" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Fundação operacional conectada</CardTitle>
          <CardDescription>
            Os contadores acima refletem consultas reais ao banco de dados filtradas automaticamente pelas políticas RLS do seu perfil.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-ink-secondary">
          O painel analítico completo (evolução por competência, distribuição por status, carga por analista e relatórios exportáveis) será habilitado na Fase 3, após a conclusão da Agenda Fiscal e Gestão de Empresas na Fase 2.
        </CardContent>
      </Card>
    </div>
  );
}
