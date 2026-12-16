import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAnalystNameMap } from "@/services/companies";
import {
  diffCalendarDays,
  resolveDueHighlight,
  resolveEffectiveObligationStatus,
  type DueHighlight,
} from "@/lib/domain/obligations";
import type {
  AuditEvent,
  Obligation,
  ObligationStatus,
  ObligationType,
} from "@/types/database";

export interface ObligationListItem extends Obligation {
  empresa_nome: string;
  empresa_cnpj: string;
  responsavel_nome: string;
  effective_status: ObligationStatus;
  highlight: DueHighlight;
}

export type DueFilter = "" | "atrasadas" | "hoje" | "proximos_3_dias" | "proximos_7_dias";
export type ObligationSort = "vencimento_asc" | "vencimento_desc" | "empresa_asc" | "status_asc";

export interface ObligationListFilters {
  q?: string;
  competencia?: string;
  tipo?: ObligationType | "";
  status?: ObligationStatus | "";
  responsavel_id?: string;
  vencimento?: DueFilter;
  sort?: ObligationSort;
  page?: number;
  pageSize?: number;
}

export interface ObligationHighlightsSummary {
  atrasadas: number;
  venceHoje: number;
  vence3Dias: number;
  concluidas: number;
}

export interface PaginatedObligations {
  items: ObligationListItem[];
  total: number;
  page: number;
  pageSize: number;
  competencias: string[];
  highlights: ObligationHighlightsSummary;
}

export async function listObligations(
  filters: ObligationListFilters = {}
): Promise<PaginatedObligations> {
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, filters.pageSize ?? 12));

  let query = supabase
    .from("obligations")
    .select(
      "id, empresa_id, tipo, competencia, vencimento, status, responsavel_id, entregue_em, observacoes, criado_em, atualizado_em, empresa:companies!obligations_empresa_id_fkey(razao_social, cnpj), responsavel:profiles!obligations_responsavel_id_fkey(nome)"
    );

  if (filters.competencia) {
    query = query.eq("competencia", filters.competencia);
  }
  if (filters.tipo) {
    query = query.eq("tipo", filters.tipo);
  }
  if (filters.responsavel_id) {
    query = query.eq("responsavel_id", filters.responsavel_id);
  }

  const [{ data }, { data: compRows }, analystNameMap] = await Promise.all([
    query.order("vencimento", { ascending: true }).limit(1000),
    supabase.from("obligations").select("competencia").order("competencia", { ascending: false }).limit(1000),
    getAnalystNameMap(),
  ]);

  const rawRows = (data ?? []) as Array<
    Obligation & {
      empresa: { razao_social: string; cnpj: string } | Array<{ razao_social: string; cnpj: string }> | null;
      responsavel: { nome: string } | Array<{ nome: string }> | null;
    }
  >;

  const now = new Date();

  // Enriquecimento com status efetivo e destaque calculados pela data atual
  const enriched: ObligationListItem[] = rawRows.map((row) => {
    const companyRel = Array.isArray(row.empresa) ? row.empresa[0] : row.empresa;
    const analystRel = Array.isArray(row.responsavel) ? row.responsavel[0] : row.responsavel;
    const effective_status = resolveEffectiveObligationStatus(row, now);
    const highlight = resolveDueHighlight(row, now);

    return {
      id: row.id,
      empresa_id: row.empresa_id,
      tipo: row.tipo,
      competencia: row.competencia,
      vencimento: row.vencimento,
      status: row.status,
      responsavel_id: row.responsavel_id,
      entregue_em: row.entregue_em,
      observacoes: row.observacoes,
      criado_em: row.criado_em,
      atualizado_em: row.atualizado_em,
      empresa_nome: companyRel?.razao_social ?? "Empresa removida",
      empresa_cnpj: companyRel?.cnpj ?? "",
      responsavel_nome: analystRel?.nome ?? analystNameMap.get(row.responsavel_id) ?? "Não atribuído",
      effective_status,
      highlight,
    };
  });

  const competenciasSet = new Set<string>();
  for (const row of compRows ?? []) {
    if (typeof row.competencia === "string") {
      competenciasSet.add(row.competencia);
    }
  }

  // Destaques visuais sobre o recorte atual (antes dos filtros de status/vencimento)
  const highlights: ObligationHighlightsSummary = {
    atrasadas: enriched.filter((item) => item.highlight === "atrasada").length,
    venceHoje: enriched.filter((item) => item.highlight === "vence_hoje").length,
    vence3Dias: enriched.filter((item) => item.highlight === "vence_3_dias").length,
    concluidas: enriched.filter((item) => item.highlight === "concluida").length,
  };

  // Aplicação de filtros combinados (busca textual, status efetivo e janela de vencimento)
  const searchTerm = filters.q?.trim().toLowerCase() ?? "";

  const filtered = enriched.filter((item) => {
    if (searchTerm) {
      const haystack = `${item.empresa_nome} ${item.empresa_cnpj} ${item.tipo} ${item.competencia} ${item.responsavel_nome}`.toLowerCase();
      if (!haystack.includes(searchTerm)) return false;
    }

    if (filters.status && item.effective_status !== filters.status) {
      return false;
    }

    if (filters.vencimento) {
      const diff = diffCalendarDays(item.vencimento, now);
      if (filters.vencimento === "atrasadas" && item.effective_status !== "atrasada") {
        return false;
      }
      if (
        filters.vencimento === "hoje" &&
        (item.effective_status === "entregue" || diff !== 0)
      ) {
        return false;
      }
      if (
        filters.vencimento === "proximos_3_dias" &&
        (item.effective_status === "entregue" || diff < 0 || diff > 3)
      ) {
        return false;
      }
      if (
        filters.vencimento === "proximos_7_dias" &&
        (item.effective_status === "entregue" || diff < 0 || diff > 7)
      ) {
        return false;
      }
    }

    return true;
  });

  // Ordenação
  const sort = filters.sort ?? "vencimento_asc";
  filtered.sort((a, b) => {
    switch (sort) {
      case "vencimento_desc":
        return b.vencimento.localeCompare(a.vencimento);
      case "empresa_asc":
        return a.empresa_nome.localeCompare(b.empresa_nome, "pt-BR");
      case "status_asc":
        return a.effective_status.localeCompare(b.effective_status);
      case "vencimento_asc":
      default:
        return a.vencimento.localeCompare(b.vencimento);
    }
  });

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return {
    items,
    total,
    page,
    pageSize,
    competencias: Array.from(competenciasSet),
    highlights,
  };
}

export async function getObligationAuditHistory(
  obligationId: string
): Promise<Array<AuditEvent & { ator_nome: string }>> {
  const supabase = await createSupabaseServerClient();
  const [{ data }, analystNameMap] = await Promise.all([
    supabase
      .from("audit_events")
      .select("id, entidade, entidade_id, acao, ator, detalhes, criado_em, actor:profiles(nome)")
      .eq("entidade", "obligation")
      .eq("entidade_id", obligationId)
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
