import type { Metadata } from "next";
import { AgendaClient } from "@/features/obligations/components/agenda-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { listAllScopedCompanies, listAnalysts } from "@/services/companies";
import {
  listObligations,
  type DueFilter,
  type ObligationSort,
} from "@/services/obligations";
import type { ObligationStatus, ObligationType } from "@/types/database";

export const metadata: Metadata = { title: "Agenda fiscal" };

interface AgendaPageProps {
  searchParams?: {
    q?: string;
    competencia?: string;
    tipo?: string;
    status?: string;
    responsavel_id?: string;
    vencimento?: string;
    sort?: string;
    page?: string;
  };
}

export default async function AgendaPage({ searchParams }: AgendaPageProps) {
  const profile = await requireAuthenticatedProfile("agenda");

  const q = searchParams?.q ?? "";
  const competencia = searchParams?.competencia ?? "";
  const tipo = (searchParams?.tipo ?? "") as ObligationType | "";
  const status = (searchParams?.status ?? "") as ObligationStatus | "";
  const responsavelId = searchParams?.responsavel_id ?? "";
  const vencimento = (searchParams?.vencimento ?? "") as DueFilter;
  const sort = (searchParams?.sort ?? "vencimento_asc") as ObligationSort;
  const page = Number(searchParams?.page ?? "1") || 1;

  const [paginated, companies, analysts] = await Promise.all([
    listObligations({
      q,
      competencia,
      tipo,
      status,
      responsavel_id: responsavelId,
      vencimento,
      sort,
      page,
      pageSize: 12,
    }),
    listAllScopedCompanies(),
    listAnalysts(),
  ]);

  return (
    <AgendaClient
      items={paginated.items}
      total={paginated.total}
      page={paginated.page}
      pageSize={paginated.pageSize}
      competencias={paginated.competencias}
      highlights={paginated.highlights}
      companies={companies}
      analysts={analysts}
      canWrite={canPerformAction(profile, "obligations:write")}
      canManageRules={canPerformAction(profile, "rules:manage")}
      initialFilters={{
        q,
        competencia,
        tipo,
        status,
        responsavel_id: responsavelId,
        vencimento,
        sort,
      }}
    />
  );
}
