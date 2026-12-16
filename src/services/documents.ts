import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAnalystNameMap } from "@/services/companies";
import type {
  AuditEvent,
  DocumentOrigin,
  DocumentStatus,
  DocumentType,
  FiscalDocument,
} from "@/types/database";

export interface DocumentListItem extends FiscalDocument {
  empresa_nome: string;
}

export interface DocumentListFilters {
  q?: string;
  empresa_id?: string;
  tipo?: DocumentType | "";
  origem?: DocumentOrigin | "";
  status?: DocumentStatus | "";
  page?: number;
  pageSize?: number;
}

export interface DocumentSummaryCounts {
  recebidos: number;
  classificados: number;
  lancados: number;
}

export interface PaginatedDocuments {
  items: DocumentListItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: DocumentSummaryCounts;
}

export async function listDocuments(
  filters: DocumentListFilters = {}
): Promise<PaginatedDocuments> {
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, filters.pageSize ?? 10));

  let query = supabase
    .from("documents")
    .select(
      "id, empresa_id, nome, tipo, origem, status, criado_em, atualizado_em, empresa:companies!documents_empresa_id_fkey(razao_social)"
    )
    .order("criado_em", { ascending: false })
    .limit(1000);

  if (filters.empresa_id) {
    query = query.eq("empresa_id", filters.empresa_id);
  }
  if (filters.tipo) {
    query = query.eq("tipo", filters.tipo);
  }
  if (filters.origem) {
    query = query.eq("origem", filters.origem);
  }

  const { data } = await query;

  const rawRows = (data ?? []) as Array<
    FiscalDocument & {
      empresa: { razao_social: string } | Array<{ razao_social: string }> | null;
    }
  >;

  const enriched: DocumentListItem[] = rawRows.map((row) => {
    const emp = Array.isArray(row.empresa) ? row.empresa[0] : row.empresa;
    return {
      id: row.id,
      empresa_id: row.empresa_id,
      nome: row.nome,
      tipo: row.tipo,
      origem: row.origem,
      status: row.status,
      criado_em: row.criado_em,
      atualizado_em: row.atualizado_em,
      empresa_nome: emp?.razao_social ?? "Empresa",
    };
  });

  const summary: DocumentSummaryCounts = {
    recebidos: enriched.filter((d) => d.status === "recebido").length,
    classificados: enriched.filter((d) => d.status === "classificado").length,
    lancados: enriched.filter((d) => d.status === "lancado").length,
  };

  const searchTerm = filters.q?.trim().toLowerCase() ?? "";

  const filtered = enriched.filter((item) => {
    if (searchTerm) {
      const hay = `${item.nome} ${item.empresa_nome} ${item.tipo} ${item.origem}`.toLowerCase();
      if (!hay.includes(searchTerm)) return false;
    }
    if (filters.status && item.status !== filters.status) {
      return false;
    }
    return true;
  });

  const total = filtered.length;
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    summary,
  };
}

export async function getDocumentAuditHistory(
  documentId: string
): Promise<Array<AuditEvent & { ator_nome: string }>> {
  const supabase = await createSupabaseServerClient();
  const [{ data }, analystNameMap] = await Promise.all([
    supabase
      .from("audit_events")
      .select("id, entidade, entidade_id, acao, ator, detalhes, criado_em, actor:profiles(nome)")
      .eq("entidade", "document")
      .eq("entidade_id", documentId)
      .order("criado_em", { ascending: false })
      .limit(20),
    getAnalystNameMap(),
  ]);

  const rows = (data ?? []) as Array<
    AuditEvent & { actor: { nome: string } | Array<{ nome: string }> | null }
  >;

  return rows.map((ev) => {
    const rel = Array.isArray(ev.actor) ? ev.actor[0] : ev.actor;
    return {
      id: ev.id,
      entidade: ev.entidade,
      entidade_id: ev.entidade_id,
      acao: ev.acao,
      ator: ev.ator,
      detalhes: ev.detalhes,
      criado_em: ev.criado_em,
      ator_nome: rel?.nome ?? (ev.ator ? analystNameMap.get(ev.ator) : undefined) ?? "Sistema",
    };
  });
}
