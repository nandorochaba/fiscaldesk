import type { Metadata } from "next";
import { AgendaClient } from "@/features/obligations/components/agenda-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import {
  parseOptionalCompetencia,
  parseOptionalEnum,
  parseOptionalUuid,
  parsePageNumber,
  parseSearchQuery,
} from "@/schemas/filters";
import { obligationStatusValues, obligationTypeValues } from "@/schemas/obligation";
import { listAllScopedCompanies, listAnalysts } from "@/services/companies";
import {
  listObligations,
  type DueFilter,
  type ObligationSort,
} from "@/services/obligations";

export const metadata: Metadata = { title: "Agenda fiscal" };

const DUE_FILTERS = ["atrasadas", "hoje", "proximos_3_dias", "proximos_7_dias"] as const;
const SORT_VALUES = ["vencimento_asc", "vencimento_desc", "empresa_asc", "status_asc"] as const;

interface AgendaPageProps {
  searchParams?: Promise<{
    q?: string;
    competencia?: string;
    tipo?: string;
    status?: string;
    responsavel_id?: string;
    vencimento?: string;
    sort?: string;
    page?: string;
  }>;
}

export default async function AgendaPage({ searchParams }: AgendaPageProps) {
  const profile = await requireAuthenticatedProfile("agenda");
  const resolved = searchParams ? await searchParams : undefined;

  const q = parseSearchQuery(resolved?.q);
  const competencia = parseOptionalCompetencia(resolved?.competencia);
  const tipo = parseOptionalEnum(resolved?.tipo, obligationTypeValues);
  const status = parseOptionalEnum(resolved?.status, obligationStatusValues);
  const responsavelId = parseOptionalUuid(resolved?.responsavel_id);
  const vencimento: DueFilter = parseOptionalEnum(resolved?.vencimento, DUE_FILTERS);
  const sort: ObligationSort =
    parseOptionalEnum(resolved?.sort, SORT_VALUES) || "vencimento_asc";
  const page = parsePageNumber(resolved?.page);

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
