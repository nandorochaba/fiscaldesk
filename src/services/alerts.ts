import {
  inferAlertCategory,
  type AlertCategory,
} from "@/lib/domain/alerts";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAnalystNameMap } from "@/services/companies";
import type {
  AlertChannel,
  AlertRecord,
  AlertStatus,
  AuditEvent,
} from "@/types/database";

export interface AlertListItem extends AlertRecord {
  empresa_nome: string;
  categoria: AlertCategory;
}

export interface AlertListFilters {
  q?: string;
  empresa_id?: string;
  canal?: AlertChannel | "";
  status?: AlertStatus | "";
  page?: number;
  pageSize?: number;
}

export interface AlertSummaryCounts {
  agendados: number;
  enviados: number;
  falhas: number;
}

export interface PaginatedAlerts {
  items: AlertListItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: AlertSummaryCounts;
}

export async function listAlerts(filters: AlertListFilters = {}): Promise<PaginatedAlerts> {
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, filters.pageSize ?? 10));

  let query = supabase
    .from("alerts")
    .select(
      "id, empresa_id, canal, mensagem, status, agendado_para, enviado_em, criado_em, empresa:companies!alerts_empresa_id_fkey(razao_social)"
    )
    .order("criado_em", { ascending: false })
    .limit(1000);

  if (filters.empresa_id) {
    query = query.eq("empresa_id", filters.empresa_id);
  }
  if (filters.canal) {
    query = query.eq("canal", filters.canal);
  }

  const { data } = await query;

  const rawRows = (data ?? []) as Array<
    AlertRecord & {
      empresa: { razao_social: string } | Array<{ razao_social: string }> | null;
    }
  >;

  const enriched: AlertListItem[] = rawRows.map((row) => {
    const emp = Array.isArray(row.empresa) ? row.empresa[0] : row.empresa;
    return {
      id: row.id,
      empresa_id: row.empresa_id,
      canal: row.canal,
      mensagem: row.mensagem,
      status: row.status,
      agendado_para: row.agendado_para,
      enviado_em: row.enviado_em,
      criado_em: row.criado_em,
      empresa_nome: emp?.razao_social ?? "Empresa",
      categoria: inferAlertCategory(row.mensagem),
    };
  });

  const summary: AlertSummaryCounts = {
    agendados: enriched.filter((a) => a.status === "agendado").length,
    enviados: enriched.filter((a) => a.status === "enviado").length,
    falhas: enriched.filter((a) => a.status === "falhou").length,
  };

  const searchTerm = filters.q?.trim().toLowerCase() ?? "";

  const filtered = enriched.filter((item) => {
    if (searchTerm) {
      const hay = `${item.empresa_nome} ${item.mensagem} ${item.canal}`.toLowerCase();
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

export async function getAlertAuditHistory(
  alertId: string
): Promise<Array<AuditEvent & { ator_nome: string }>> {
  const supabase = await createSupabaseServerClient();
  const [{ data }, analystNameMap] = await Promise.all([
    supabase
      .from("audit_events")
      .select("id, entidade, entidade_id, acao, ator, detalhes, criado_em, actor:profiles(nome)")
      .eq("entidade", "alert")
      .eq("entidade_id", alertId)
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
