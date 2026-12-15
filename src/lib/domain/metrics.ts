import {
  diffCalendarDays,
  OBLIGATION_STATUS_LABELS,
  resolveEffectiveObligationStatus,
  TAX_REGIME_LABELS,
} from "@/lib/domain/obligations";
import type {
  Certificate,
  Company,
  Obligation,
  ObligationStatus,
  TaxRegime,
} from "@/types/database";

export interface EnrichedObligationMetricRow
  extends Pick<
    Obligation,
    "id" | "empresa_id" | "tipo" | "competencia" | "vencimento" | "status" | "responsavel_id" | "entregue_em"
  > {
  empresa_nome: string;
  responsavel_nome: string;
}

export interface DashboardKpis {
  totalObligations: number;
  deliveredCount: number;
  deliveredOnTimeCount: number;
  /** Percentual de entregas no prazo considerando exclusivamente obrigações entregues (null se não houver entregas). */
  onTimeDeliveryRate: number | null;
  overdueCount: number;
  dueNext7DaysCount: number;
  certificatesExpiring30DaysCount: number;
  certificatesExpiredCount: number;
}

export interface CompetenciaEvolutionPoint {
  competencia: string;
  total: number;
  entregues: number;
  atrasadas: number;
}

export interface StatusDistributionItem {
  status: ObligationStatus;
  label: string;
  count: number;
  percentage: number;
}

export interface AnalystWorkloadItem {
  responsavel_id: string;
  responsavel_nome: string;
  total: number;
  entregues: number;
  em_andamento: number;
  pendentes: number;
  atrasadas: number;
}

export interface CompanyOverdueItem {
  empresa_id: string;
  empresa_nome: string;
  atrasadas: number;
  total: number;
}

export interface RegimeDistributionItem {
  regime: TaxRegime;
  label: string;
  count: number;
  percentage: number;
}

/**
 * Compara apenas a data (YYYY-MM-DD) da entrega com a data de vencimento.
 * Entregas feitas até o dia do vencimento (inclusive) contam como "no prazo".
 */
export function isDeliveredOnTime(
  obligation: Pick<Obligation, "status" | "vencimento" | "entregue_em">
): boolean {
  if (obligation.status !== "entregue" && !obligation.entregue_em) {
    return false;
  }
  if (!obligation.entregue_em) {
    return false;
  }

  const deliveredDatePart = obligation.entregue_em.slice(0, 10);
  const dueDatePart = obligation.vencimento.slice(0, 10);
  return deliveredDatePart <= dueDatePart;
}

/**
 * Calcula o percentual de entregas no prazo considerando SOMENTE obrigações efetivamente entregues.
 * Não mistura obrigações pendentes ou atrasadas não entregues no denominador.
 */
export function calculateOnTimeDeliveryRate(
  obligations: Array<Pick<Obligation, "status" | "vencimento" | "entregue_em">>
): { deliveredCount: number; deliveredOnTimeCount: number; rate: number | null } {
  const delivered = obligations.filter(
    (item) => item.status === "entregue" || item.entregue_em !== null
  );

  if (delivered.length === 0) {
    return { deliveredCount: 0, deliveredOnTimeCount: 0, rate: null };
  }

  const deliveredOnTimeCount = delivered.filter((item) => isDeliveredOnTime(item)).length;
  const rate = Math.round((deliveredOnTimeCount / delivered.length) * 100);

  return {
    deliveredCount: delivered.length,
    deliveredOnTimeCount,
    rate,
  };
}

export function calculateDashboardKpis(params: {
  obligations: Array<Pick<Obligation, "status" | "vencimento" | "entregue_em">>;
  certificates: Array<Pick<Certificate, "validade">>;
  referenceDate?: Date;
}): DashboardKpis {
  const { obligations, certificates, referenceDate = new Date() } = params;

  const { deliveredCount, deliveredOnTimeCount, rate } = calculateOnTimeDeliveryRate(obligations);

  let overdueCount = 0;
  let dueNext7DaysCount = 0;

  for (const ob of obligations) {
    const effective = resolveEffectiveObligationStatus(ob, referenceDate);
    if (effective === "atrasada") {
      overdueCount += 1;
    } else if (effective !== "entregue") {
      const days = diffCalendarDays(ob.vencimento, referenceDate);
      if (days >= 0 && days <= 7) {
        dueNext7DaysCount += 1;
      }
    }
  }

  let certificatesExpiring30DaysCount = 0;
  let certificatesExpiredCount = 0;

  for (const cert of certificates) {
    const days = diffCalendarDays(cert.validade, referenceDate);
    if (days < 0) {
      certificatesExpiredCount += 1;
    } else if (days <= 30) {
      certificatesExpiring30DaysCount += 1;
    }
  }

  return {
    totalObligations: obligations.length,
    deliveredCount,
    deliveredOnTimeCount,
    onTimeDeliveryRate: rate,
    overdueCount,
    dueNext7DaysCount,
    certificatesExpiring30DaysCount,
    certificatesExpiredCount,
  };
}

function competenciaSortKey(comp: string): number {
  const [mm, yyyy] = comp.split("/");
  return Number(yyyy ?? 0) * 100 + Number(mm ?? 0);
}

export function buildCompetenciaEvolution(
  obligations: Array<Pick<Obligation, "competencia" | "status" | "vencimento" | "entregue_em">>,
  referenceDate: Date = new Date()
): CompetenciaEvolutionPoint[] {
  const map = new Map<string, CompetenciaEvolutionPoint>();

  for (const ob of obligations) {
    const effective = resolveEffectiveObligationStatus(ob, referenceDate);
    const current = map.get(ob.competencia) ?? {
      competencia: ob.competencia,
      total: 0,
      entregues: 0,
      atrasadas: 0,
    };
    current.total += 1;
    if (effective === "entregue") current.entregues += 1;
    if (effective === "atrasada") current.atrasadas += 1;
    map.set(ob.competencia, current);
  }

  return Array.from(map.values()).sort(
    (a, b) => competenciaSortKey(a.competencia) - competenciaSortKey(b.competencia)
  );
}

export function buildStatusDistribution(
  obligations: Array<Pick<Obligation, "status" | "vencimento" | "entregue_em">>,
  referenceDate: Date = new Date()
): StatusDistributionItem[] {
  const order: ObligationStatus[] = ["entregue", "pendente", "em_andamento", "atrasada"];
  const counts: Record<ObligationStatus, number> = {
    entregue: 0,
    pendente: 0,
    em_andamento: 0,
    atrasada: 0,
  };

  for (const ob of obligations) {
    const effective = resolveEffectiveObligationStatus(ob, referenceDate);
    counts[effective] += 1;
  }

  const total = obligations.length;

  return order.map((status) => ({
    status,
    label: OBLIGATION_STATUS_LABELS[status],
    count: counts[status],
    percentage: total > 0 ? Math.round((counts[status] / total) * 100) : 0,
  }));
}

export function buildAnalystWorkload(
  obligations: EnrichedObligationMetricRow[],
  referenceDate: Date = new Date()
): AnalystWorkloadItem[] {
  const map = new Map<string, AnalystWorkloadItem>();

  for (const ob of obligations) {
    const effective = resolveEffectiveObligationStatus(ob, referenceDate);
    const current = map.get(ob.responsavel_id) ?? {
      responsavel_id: ob.responsavel_id,
      responsavel_nome: ob.responsavel_nome,
      total: 0,
      entregues: 0,
      em_andamento: 0,
      pendentes: 0,
      atrasadas: 0,
    };
    current.total += 1;
    if (effective === "entregue") current.entregues += 1;
    if (effective === "em_andamento") current.em_andamento += 1;
    if (effective === "pendente") current.pendentes += 1;
    if (effective === "atrasada") current.atrasadas += 1;
    map.set(ob.responsavel_id, current);
  }

  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

export function buildTopOverdueCompanies(
  obligations: EnrichedObligationMetricRow[],
  referenceDate: Date = new Date(),
  limit = 6
): CompanyOverdueItem[] {
  const map = new Map<string, CompanyOverdueItem>();

  for (const ob of obligations) {
    const effective = resolveEffectiveObligationStatus(ob, referenceDate);
    const current = map.get(ob.empresa_id) ?? {
      empresa_id: ob.empresa_id,
      empresa_nome: ob.empresa_nome,
      atrasadas: 0,
      total: 0,
    };
    current.total += 1;
    if (effective === "atrasada") {
      current.atrasadas += 1;
    }
    map.set(ob.empresa_id, current);
  }

  return Array.from(map.values())
    .filter((item) => item.atrasadas > 0)
    .sort((a, b) => b.atrasadas - a.atrasadas || a.empresa_nome.localeCompare(b.empresa_nome, "pt-BR"))
    .slice(0, limit);
}

export function buildRegimeDistribution(
  companies: Array<Pick<Company, "regime_tributario">>
): RegimeDistributionItem[] {
  const order: TaxRegime[] = ["simples", "presumido", "real", "mei"];
  const counts: Record<TaxRegime, number> = {
    simples: 0,
    presumido: 0,
    real: 0,
    mei: 0,
  };

  for (const company of companies) {
    counts[company.regime_tributario] += 1;
  }

  const total = companies.length;

  return order.map((regime) => ({
    regime,
    label: TAX_REGIME_LABELS[regime],
    count: counts[regime],
    percentage: total > 0 ? Math.round((counts[regime] / total) * 100) : 0,
  }));
}
