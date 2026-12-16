import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAnalystNameMap } from "@/services/companies";
import {
  buildAnalystWorkload,
  buildCompetenciaEvolution,
  buildRegimeDistribution,
  buildStatusDistribution,
  buildTopOverdueCompanies,
  calculateDashboardKpis,
  type AnalystWorkloadItem,
  type CompanyOverdueItem,
  type CompetenciaEvolutionPoint,
  type DashboardKpis,
  type EnrichedObligationMetricRow,
  type RegimeDistributionItem,
  type StatusDistributionItem,
} from "@/lib/domain/metrics";
import {
  diffCalendarDays,
  resolveDueHighlight,
  resolveEffectiveObligationStatus,
  type DueHighlight,
} from "@/lib/domain/obligations";
import type {
  Certificate,
  Company,
  Obligation,
  ObligationStatus,
  ObligationType,
} from "@/types/database";

export interface DashboardFilters {
  competencia?: string;
  responsavel_id?: string;
  empresa_id?: string;
}

export interface AttentionObligationRow {
  id: string;
  empresa_id: string;
  empresa_nome: string;
  tipo: ObligationType;
  competencia: string;
  vencimento: string;
  responsavel_nome: string;
  effective_status: ObligationStatus;
  highlight: DueHighlight;
}

export interface ExpiringCertificateRow {
  id: string;
  empresa_id: string;
  empresa_nome: string;
  tipo: Certificate["tipo"];
  validade: string;
  days_remaining: number;
}

export interface DashboardData {
  kpis: DashboardKpis;
  evolution: CompetenciaEvolutionPoint[];
  statusDistribution: StatusDistributionItem[];
  analystWorkload: AnalystWorkloadItem[];
  topOverdueCompanies: CompanyOverdueItem[];
  regimeDistribution: RegimeDistributionItem[];
  attentionObligations: AttentionObligationRow[];
  expiringCertificates: ExpiringCertificateRow[];
  competencias: string[];
}

export async function getDashboardData(filters: DashboardFilters = {}): Promise<DashboardData> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  let obQuery = supabase
    .from("obligations")
    .select(
      "id, empresa_id, tipo, competencia, vencimento, status, responsavel_id, entregue_em, empresa:companies!obligations_empresa_id_fkey(razao_social), responsavel:profiles!obligations_responsavel_id_fkey(nome)"
    )
    .limit(1000);

  if (filters.responsavel_id) {
    obQuery = obQuery.eq("responsavel_id", filters.responsavel_id);
  }
  if (filters.empresa_id) {
    obQuery = obQuery.eq("empresa_id", filters.empresa_id);
  }

  let compQuery = supabase
    .from("companies")
    .select("id, razao_social, regime_tributario, responsavel_id, ativo")
    .limit(500);
  if (filters.responsavel_id) {
    compQuery = compQuery.eq("responsavel_id", filters.responsavel_id);
  }
  if (filters.empresa_id) {
    compQuery = compQuery.eq("id", filters.empresa_id);
  }

  let certQuery = supabase
    .from("certificates")
    .select(
      "id, empresa_id, tipo, titular, validade, empresa:companies!certificates_empresa_id_fkey(razao_social, responsavel_id)"
    )
    .limit(500);
  if (filters.empresa_id) {
    certQuery = certQuery.eq("empresa_id", filters.empresa_id);
  }

  const [obRes, compRes, certRes, analystNameMap] = await Promise.all([
    obQuery,
    compQuery,
    certQuery,
    getAnalystNameMap(),
  ]);

  const rawObs = (obRes.data ?? []) as Array<
    Pick<
      Obligation,
      "id" | "empresa_id" | "tipo" | "competencia" | "vencimento" | "status" | "responsavel_id" | "entregue_em"
    > & {
      empresa: { razao_social: string } | Array<{ razao_social: string }> | null;
      responsavel: { nome: string } | Array<{ nome: string }> | null;
    }
  >;

  const allScopedObligations: EnrichedObligationMetricRow[] = rawObs.map((row) => {
    const emp = Array.isArray(row.empresa) ? row.empresa[0] : row.empresa;
    const resp = Array.isArray(row.responsavel) ? row.responsavel[0] : row.responsavel;
    return {
      id: row.id,
      empresa_id: row.empresa_id,
      tipo: row.tipo,
      competencia: row.competencia,
      vencimento: row.vencimento,
      status: row.status,
      responsavel_id: row.responsavel_id,
      entregue_em: row.entregue_em,
      empresa_nome: emp?.razao_social ?? "Empresa",
      responsavel_nome: resp?.nome ?? analystNameMap.get(row.responsavel_id) ?? "Não atribuído",
    };
  });

  // Lista de competências disponíveis para o seletor de período
  const competenciasSet = new Set<string>();
  for (const ob of allScopedObligations) {
    competenciasSet.add(ob.competencia);
  }
  const competencias = Array.from(competenciasSet).sort((a, b) => {
    const [ma, ya] = a.split("/");
    const [mb, yb] = b.split("/");
    return Number(yb) * 100 + Number(mb) - (Number(ya) * 100 + Number(ma));
  });

  // Obrigações filtradas pelo período selecionado (quando informado)
  const periodObligations = filters.competencia
    ? allScopedObligations.filter((ob) => ob.competencia === filters.competencia)
    : allScopedObligations;

  const companies = (compRes.data ?? []) as Array<
    Pick<Company, "id" | "razao_social" | "regime_tributario" | "responsavel_id" | "ativo">
  >;

  const rawCerts = (certRes.data ?? []) as Array<
    Pick<Certificate, "id" | "empresa_id" | "tipo" | "titular" | "validade"> & {
      empresa:
        | { razao_social: string; responsavel_id: string }
        | Array<{ razao_social: string; responsavel_id: string }>
        | null;
    }
  >;

  const filteredCerts = rawCerts
    .map((cert) => {
      const emp = Array.isArray(cert.empresa) ? cert.empresa[0] : cert.empresa;
      return {
        id: cert.id,
        empresa_id: cert.empresa_id,
        empresa_nome: emp?.razao_social ?? cert.titular,
        empresa_responsavel_id: emp?.responsavel_id ?? "",
        tipo: cert.tipo,
        validade: cert.validade,
        days_remaining: diffCalendarDays(cert.validade, now),
      };
    })
    .filter((cert) =>
      filters.responsavel_id ? cert.empresa_responsavel_id === filters.responsavel_id : true
    );

  const kpis = calculateDashboardKpis({
    obligations: periodObligations,
    certificates: filteredCerts,
    referenceDate: now,
  });

  // Evolução usa todas as competências do escopo (empresa/analista) para manter série temporal legível
  const evolution = buildCompetenciaEvolution(allScopedObligations, now);
  const statusDistribution = buildStatusDistribution(periodObligations, now);
  const analystWorkload = buildAnalystWorkload(periodObligations, now);
  const topOverdueCompanies = buildTopOverdueCompanies(periodObligations, now);
  const regimeDistribution = buildRegimeDistribution(companies);

  const attentionObligations: AttentionObligationRow[] = periodObligations
    .map((ob) => ({
      id: ob.id,
      empresa_id: ob.empresa_id,
      empresa_nome: ob.empresa_nome,
      tipo: ob.tipo,
      competencia: ob.competencia,
      vencimento: ob.vencimento,
      responsavel_nome: ob.responsavel_nome,
      effective_status: resolveEffectiveObligationStatus(ob, now),
      highlight: resolveDueHighlight(ob, now),
    }))
    .filter((ob) => ob.effective_status !== "entregue")
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento))
    .slice(0, 6);

  const expiringCertificates: ExpiringCertificateRow[] = filteredCerts
    .filter((cert) => cert.days_remaining <= 45)
    .sort((a, b) => a.days_remaining - b.days_remaining)
    .slice(0, 6)
    .map((cert) => ({
      id: cert.id,
      empresa_id: cert.empresa_id,
      empresa_nome: cert.empresa_nome,
      tipo: cert.tipo,
      validade: cert.validade,
      days_remaining: cert.days_remaining,
    }));

  return {
    kpis,
    evolution,
    statusDistribution,
    analystWorkload,
    topOverdueCompanies,
    regimeDistribution,
    attentionObligations,
    expiringCertificates,
    competencias,
  };
}
