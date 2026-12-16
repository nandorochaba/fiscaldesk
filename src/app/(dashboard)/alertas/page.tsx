import type { Metadata } from "next";
import { AlertsClient } from "@/features/alerts/components/alerts-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import {
  parseOptionalEnum,
  parseOptionalUuid,
  parsePageNumber,
  parseSearchQuery,
} from "@/schemas/filters";
import { listAlerts } from "@/services/alerts";
import { listAllScopedCompanies } from "@/services/companies";

export const metadata: Metadata = { title: "Alertas" };

const ALERT_CHANNELS = ["whatsapp", "email"] as const;
const ALERT_STATUSES = ["agendado", "enviado", "falhou"] as const;

interface AlertasPageProps {
  searchParams?: Promise<{
    q?: string;
    empresa_id?: string;
    canal?: string;
    status?: string;
    page?: string;
  }>;
}

export default async function AlertasPage({ searchParams }: AlertasPageProps) {
  const profile = await requireAuthenticatedProfile("alerts");
  const resolved = searchParams ? await searchParams : undefined;

  const q = parseSearchQuery(resolved?.q);
  const empresaId = parseOptionalUuid(resolved?.empresa_id);
  const canal = parseOptionalEnum(resolved?.canal, ALERT_CHANNELS);
  const status = parseOptionalEnum(resolved?.status, ALERT_STATUSES);
  const page = parsePageNumber(resolved?.page);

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
