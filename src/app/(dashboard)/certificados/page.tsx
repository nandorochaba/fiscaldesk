import type { Metadata } from "next";
import { CertificatesClient } from "@/features/certificates/components/certificates-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import type { CertificateComputedStatus } from "@/lib/domain/certificates";
import { listCertificates } from "@/services/certificates";
import { listAllScopedCompanies } from "@/services/companies";
import type { CertificateType } from "@/types/database";

export const metadata: Metadata = { title: "Certificados digitais" };

interface CertificadosPageProps {
  searchParams?: {
    q?: string;
    empresa_id?: string;
    tipo?: string;
    status?: string;
    page?: string;
  };
}

export default async function CertificadosPage({ searchParams }: CertificadosPageProps) {
  const profile = await requireAuthenticatedProfile("certificates");

  const q = searchParams?.q ?? "";
  const empresaId = searchParams?.empresa_id ?? "";
  const tipo = (searchParams?.tipo ?? "") as CertificateType | "";
  const status = (searchParams?.status ?? "") as CertificateComputedStatus | "";
  const page = Number(searchParams?.page ?? "1") || 1;

  const [paginated, companies] = await Promise.all([
    listCertificates({
      q,
      empresa_id: empresaId || undefined,
      tipo,
      status,
      page,
      pageSize: 10,
    }),
    listAllScopedCompanies(),
  ]);

  return (
    <CertificatesClient
      items={paginated.items}
      total={paginated.total}
      page={paginated.page}
      pageSize={paginated.pageSize}
      summary={paginated.summary}
      companies={companies}
      canWrite={canPerformAction(profile, "certificates:write")}
      initialFilters={{
        q,
        empresa_id: empresaId,
        tipo,
        status,
      }}
    />
  );
}
