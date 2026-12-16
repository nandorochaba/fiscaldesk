import type { Metadata } from "next";
import { DashboardClient } from "@/features/dashboard/components/dashboard-client";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { parseOptionalCompetencia, parseOptionalUuid } from "@/schemas/filters";
import { listAllScopedCompanies, listAnalysts } from "@/services/companies";
import { getDashboardData } from "@/services/dashboard";

export const metadata: Metadata = {
  title: "Visão geral",
};

interface OverviewPageProps {
  searchParams?: Promise<{
    competencia?: string;
    responsavel_id?: string;
    empresa_id?: string;
    acesso?: string;
  }>;
}

export default async function OverviewPage({ searchParams }: OverviewPageProps) {
  await requireAuthenticatedProfile("overview");
  const resolved = searchParams ? await searchParams : undefined;

  const competencia = parseOptionalCompetencia(resolved?.competencia);
  const responsavelId = parseOptionalUuid(resolved?.responsavel_id);
  const empresaId = parseOptionalUuid(resolved?.empresa_id);

  const [dashboardData, analysts, companies] = await Promise.all([
    getDashboardData({
      competencia: competencia || undefined,
      responsavel_id: responsavelId || undefined,
      empresa_id: empresaId || undefined,
    }),
    listAnalysts(),
    listAllScopedCompanies(),
  ]);

  return (
    <DashboardClient
      data={dashboardData}
      analysts={analysts}
      companies={companies}
      accessRestricted={resolved?.acesso === "restrito"}
      initialFilters={{
        competencia,
        responsavel_id: responsavelId,
        empresa_id: empresaId,
      }}
    />
  );
}
