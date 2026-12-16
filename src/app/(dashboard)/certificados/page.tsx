import type { Metadata } from "next";
import { CertificatesClient } from "@/features/certificates/components/certificates-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { certificateTypeValues } from "@/schemas/certificate";
import {
  parseOptionalEnum,
  parseOptionalUuid,
  parsePageNumber,
  parseSearchQuery,
} from "@/schemas/filters";
import { listCertificates } from "@/services/certificates";
import { listAllScopedCompanies } from "@/services/companies";

export const metadata: Metadata = { title: "Certificados digitais" };

const CERT_COMPUTED_STATUSES = ["vencido", "vencendo_15", "vencendo_30", "valido"] as const;

interface CertificadosPageProps {
  searchParams?: Promise<{
    q?: string;
    empresa_id?: string;
    tipo?: string;
    status?: string;
    page?: string;
  }>;
}

export default async function CertificadosPage({ searchParams }: CertificadosPageProps) {
  const profile = await requireAuthenticatedProfile("certificates");
  const resolved = searchParams ? await searchParams : undefined;

  const q = parseSearchQuery(resolved?.q);
  const empresaId = parseOptionalUuid(resolved?.empresa_id);
  const tipo = parseOptionalEnum(resolved?.tipo, certificateTypeValues);
  const status = parseOptionalEnum(resolved?.status, CERT_COMPUTED_STATUSES);
  const page = parsePageNumber(resolved?.page);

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
