import type { Metadata } from "next";
import { DocumentsClient } from "@/features/documents/components/documents-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import {
  documentOriginValues,
  documentStatusValues,
  documentTypeValues,
} from "@/schemas/document";
import {
  parseOptionalEnum,
  parseOptionalUuid,
  parsePageNumber,
  parseSearchQuery,
} from "@/schemas/filters";
import { listAllScopedCompanies } from "@/services/companies";
import { listDocuments } from "@/services/documents";

export const metadata: Metadata = { title: "Documentos" };

interface DocumentosPageProps {
  searchParams?: Promise<{
    q?: string;
    empresa_id?: string;
    tipo?: string;
    origem?: string;
    status?: string;
    page?: string;
  }>;
}

export default async function DocumentosPage({ searchParams }: DocumentosPageProps) {
  const profile = await requireAuthenticatedProfile("documents");
  const resolved = searchParams ? await searchParams : undefined;

  const q = parseSearchQuery(resolved?.q);
  const empresaId = parseOptionalUuid(resolved?.empresa_id);
  const tipo = parseOptionalEnum(resolved?.tipo, documentTypeValues);
  const origem = parseOptionalEnum(resolved?.origem, documentOriginValues);
  const status = parseOptionalEnum(resolved?.status, documentStatusValues);
  const page = parsePageNumber(resolved?.page);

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
