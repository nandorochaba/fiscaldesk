import type { Metadata } from "next";
import { CompaniesClient } from "@/features/companies/components/companies-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { listAnalysts, listCompanies } from "@/services/companies";
import type { TaxRegime } from "@/types/database";

export const metadata: Metadata = { title: "Empresas" };

interface EmpresasPageProps {
  searchParams?: {
    q?: string;
    regime?: string;
    ativo?: string;
    responsavel_id?: string;
    page?: string;
  };
}

export default async function EmpresasPage({ searchParams }: EmpresasPageProps) {
  const profile = await requireAuthenticatedProfile("companies");
  const page = Number(searchParams?.page ?? "1") || 1;
  const regime = (searchParams?.regime ?? "") as TaxRegime | "";
  const ativo = (searchParams?.ativo ?? "") as "true" | "false" | "";
  const q = searchParams?.q ?? "";
  const responsavelId = searchParams?.responsavel_id ?? "";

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
