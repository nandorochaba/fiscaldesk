import type { Metadata } from "next";
import { DocumentsClient } from "@/features/documents/components/documents-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { listAllScopedCompanies } from "@/services/companies";
import { listDocuments } from "@/services/documents";
import type { DocumentOrigin, DocumentStatus, DocumentType } from "@/types/database";

export const metadata: Metadata = { title: "Documentos" };

interface DocumentosPageProps {
  searchParams?: {
    q?: string;
    empresa_id?: string;
    tipo?: string;
    origem?: string;
    status?: string;
    page?: string;
  };
}

export default async function DocumentosPage({ searchParams }: DocumentosPageProps) {
  const profile = await requireAuthenticatedProfile("documents");

  const q = searchParams?.q ?? "";
  const empresaId = searchParams?.empresa_id ?? "";
  const tipo = (searchParams?.tipo ?? "") as DocumentType | "";
  const origem = (searchParams?.origem ?? "") as DocumentOrigin | "";
  const status = (searchParams?.status ?? "") as DocumentStatus | "";
  const page = Number(searchParams?.page ?? "1") || 1;

  const [paginated, companies] = await Promise.all([
    listDocuments({
      q,
      empresa_id: empresaId || undefined,
      tipo,
      origem,
      status,
      page,
      pageSize: 10,
    }),
    listAllScopedCompanies(),
  ]);

  return (
    <DocumentsClient
      items={paginated.items}
      total={paginated.total}
      page={paginated.page}
      pageSize={paginated.pageSize}
      summary={paginated.summary}
      companies={companies}
      canWrite={canPerformAction(profile, "documents:write")}
      initialFilters={{
        q,
        empresa_id: empresaId,
        tipo,
        origem,
        status,
      }}
    />
  );
}
