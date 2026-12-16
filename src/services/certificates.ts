import {
  resolveCertificateStatus,
  type CertificateComputedStatus,
} from "@/lib/domain/certificates";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAnalystNameMap } from "@/services/companies";
import type { AuditEvent, Certificate, CertificateType } from "@/types/database";

export interface CertificateListItem extends Certificate {
  empresa_nome: string;
  empresa_cnpj: string;
  computed_status: CertificateComputedStatus;
  days_remaining: number;
}

export interface CertificateListFilters {
  q?: string;
  empresa_id?: string;
  tipo?: CertificateType | "";
  status?: CertificateComputedStatus | "";
  page?: number;
  pageSize?: number;
}

export interface CertificateSummaryCounts {
  vencidos: number;
  vencendo15: number;
  vencendo30: number;
  validos: number;
}

export interface PaginatedCertificates {
  items: CertificateListItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: CertificateSummaryCounts;
}

export async function listCertificates(
  filters: CertificateListFilters = {}
): Promise<PaginatedCertificates> {
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, filters.pageSize ?? 10));

  let query = supabase
    .from("certificates")
    .select(
      "id, empresa_id, tipo, titular, validade, criado_em, atualizado_em, empresa:companies!certificates_empresa_id_fkey(razao_social, cnpj)"
    )
    .order("validade", { ascending: true })
    .limit(1000);

  if (filters.empresa_id) {
    query = query.eq("empresa_id", filters.empresa_id);
  }
  if (filters.tipo) {
    query = query.eq("tipo", filters.tipo);
  }

  const { data } = await query;
  const now = new Date();

  const rawRows = (data ?? []) as Array<
    Certificate & {
      empresa:
        | { razao_social: string; cnpj: string }
        | Array<{ razao_social: string; cnpj: string }>
        | null;
    }
  >;

  const enriched: CertificateListItem[] = rawRows.map((row) => {
    const emp = Array.isArray(row.empresa) ? row.empresa[0] : row.empresa;
    const { status, daysRemaining } = resolveCertificateStatus(row.validade, now);
    return {
      id: row.id,
      empresa_id: row.empresa_id,
      tipo: row.tipo,
      titular: row.titular,
      validade: row.validade,
      criado_em: row.criado_em,
      atualizado_em: row.atualizado_em,
      empresa_nome: emp?.razao_social ?? "Empresa",
      empresa_cnpj: emp?.cnpj ?? "",
      computed_status: status,
      days_remaining: daysRemaining,
    };
  });

  const summary: CertificateSummaryCounts = {
    vencidos: enriched.filter((c) => c.computed_status === "vencido").length,
    vencendo15: enriched.filter((c) => c.computed_status === "vencendo_15").length,
    vencendo30: enriched.filter((c) => c.computed_status === "vencendo_30").length,
    validos: enriched.filter((c) => c.computed_status === "valido").length,
  };

  const searchTerm = filters.q?.trim().toLowerCase() ?? "";

  const filtered = enriched.filter((item) => {
    if (searchTerm) {
      const hay = `${item.empresa_nome} ${item.empresa_cnpj} ${item.titular} ${item.tipo}`.toLowerCase();
      if (!hay.includes(searchTerm)) return false;
    }
    if (filters.status && item.computed_status !== filters.status) {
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

export async function getCertificateAuditHistory(
  certificateId: string
): Promise<Array<AuditEvent & { ator_nome: string }>> {
  const supabase = await createSupabaseServerClient();
  const [{ data }, analystNameMap] = await Promise.all([
    supabase
      .from("audit_events")
      .select("id, entidade, entidade_id, acao, ator, detalhes, criado_em, actor:profiles(nome)")
      .eq("entidade", "certificate")
      .eq("entidade_id", certificateId)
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
