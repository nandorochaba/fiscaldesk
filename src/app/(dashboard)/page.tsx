import type { Metadata } from "next";
import { DashboardClient } from "@/features/dashboard/components/dashboard-client";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { listAllScopedCompanies, listAnalysts } from "@/services/companies";
import { getDashboardData } from "@/services/dashboard";

export const metadata: Metadata = {
  title: "Visão geral",
};

interface OverviewPageProps {
  searchParams?: {
    competencia?: string;
    responsavel_id?: string;
    empresa_id?: string;
    acesso?: string;
  };
}

export default async function OverviewPage({ searchParams }: OverviewPageProps) {
  await requireAuthenticatedProfile("overview");

  const competencia = searchParams?.competencia ?? "";
  const responsavelId = searchParams?.responsavel_id ?? "";
  const empresaId = searchParams?.empresa_id ?? "";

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
      accessRestricted={searchParams?.acesso === "restrito"}
      initialFilters={{
        competencia,
        responsavel_id: responsavelId,
        empresa_id: empresaId,
      }}
    />
  );
}
