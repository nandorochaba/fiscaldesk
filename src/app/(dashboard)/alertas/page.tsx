import type { Metadata } from "next";
import { AlertsClient } from "@/features/alerts/components/alerts-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { listAlerts } from "@/services/alerts";
import { listAllScopedCompanies } from "@/services/companies";
import type { AlertChannel, AlertStatus } from "@/types/database";

export const metadata: Metadata = { title: "Alertas" };

interface AlertasPageProps {
  searchParams?: {
    q?: string;
    empresa_id?: string;
    canal?: string;
    status?: string;
    page?: string;
  };
}

export default async function AlertasPage({ searchParams }: AlertasPageProps) {
  const profile = await requireAuthenticatedProfile("alerts");

  const q = searchParams?.q ?? "";
  const empresaId = searchParams?.empresa_id ?? "";
  const canal = (searchParams?.canal ?? "") as AlertChannel | "";
  const status = (searchParams?.status ?? "") as AlertStatus | "";
  const page = Number(searchParams?.page ?? "1") || 1;

  const [paginated, companies] = await Promise.all([
    listAlerts({
      q,
      empresa_id: empresaId || undefined,
      canal,
      status,
      page,
      pageSize: 10,
    }),
    listAllScopedCompanies(),
  ]);

  return (
    <AlertsClient
      items={paginated.items}
      total={paginated.total}
      page={paginated.page}
      pageSize={paginated.pageSize}
      summary={paginated.summary}
      companies={companies}
      canWrite={canPerformAction(profile, "alerts:write")}
      initialFilters={{
        q,
        empresa_id: empresaId,
        canal,
        status,
      }}
    />
  );
}
