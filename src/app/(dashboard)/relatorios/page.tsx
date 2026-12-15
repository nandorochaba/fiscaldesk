import type { Metadata } from "next";
import { ReportsClient } from "@/features/reports/components/reports-client";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { listAllScopedCompanies, listAnalysts } from "@/services/companies";
import { getDashboardData } from "@/services/dashboard";
import {
  generateReportData,
  isValidReportType,
  type ReportType,
} from "@/services/reports";

export const metadata: Metadata = { title: "Relatórios" };

interface RelatoriosPageProps {
  searchParams?: {
    tipo?: string;
    competencia?: string;
    responsavel_id?: string;
    empresa_id?: string;
  };
}

export default async function RelatoriosPage({ searchParams }: RelatoriosPageProps) {
  await requireAuthenticatedProfile("reports");

  const rawType = searchParams?.tipo ?? "obrigacoes";
  const tipo: ReportType = isValidReportType(rawType) ? rawType : "obrigacoes";
  const competencia = searchParams?.competencia ?? "";
  const responsavelId = searchParams?.responsavel_id ?? "";
  const empresaId = searchParams?.empresa_id ?? "";

  const [report, dash, analysts, companies] = await Promise.all([
    generateReportData(tipo, {
      competencia: competencia || undefined,
      responsavel_id: responsavelId || undefined,
      empresa_id: empresaId || undefined,
    }),
    getDashboardData(),
    listAnalysts(),
    listAllScopedCompanies(),
  ]);

  return (
    <ReportsClient
      report={report}
      competencias={dash.competencias}
      analysts={analysts}
      companies={companies}
      initialFilters={{
        tipo,
        competencia,
        responsavel_id: responsavelId,
        empresa_id: empresaId,
      }}
    />
  );
}
