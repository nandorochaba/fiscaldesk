import type { Metadata } from "next";
import { CompaniesClient } from "@/features/companies/components/companies-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { taxRegimeValues } from "@/schemas/company";
import {
  parseOptionalEnum,
  parseOptionalUuid,
  parsePageNumber,
  parseSearchQuery,
} from "@/schemas/filters";
import { listAnalysts, listCompanies } from "@/services/companies";

export const metadata: Metadata = { title: "Empresas" };

const ACTIVE_FILTERS = ["true", "false"] as const;

interface EmpresasPageProps {
  searchParams?: Promise<{
    q?: string;
    regime?: string;
    ativo?: string;
    responsavel_id?: string;
    page?: string;
  }>;
}

export default async function EmpresasPage({ searchParams }: EmpresasPageProps) {
  const profile = await requireAuthenticatedProfile("companies");
  const resolved = searchParams ? await searchParams : undefined;

  const page = parsePageNumber(resolved?.page);
  const regime = parseOptionalEnum(resolved?.regime, taxRegimeValues);
  const ativo = parseOptionalEnum(resolved?.ativo, ACTIVE_FILTERS);
  const q = parseSearchQuery(resolved?.q);
  const responsavelId = parseOptionalUuid(resolved?.responsavel_id);

  const [paginated, analysts] = await Promise.all([
    listCompanies({
      q,
      regime,
      ativo,
      responsavel_id: responsavelId,
      page,
      pageSize: 10,
    }),
    listAnalysts(),
  ]);

  return (
    <CompaniesClient
      items={paginated.items}
      total={paginated.total}
      page={paginated.page}
      pageSize={paginated.pageSize}
      analysts={analysts}
      canWrite={canPerformAction(profile, "companies:write")}
      currentProfile={{
        id: profile.id,
        papel: profile.papel,
        is_demo: profile.is_demo,
      }}
      initialFilters={{
        q,
        regime,
        ativo,
        responsavel_id: responsavelId,
      }}
    />
  );
}
