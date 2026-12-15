import type {
  Company,
  Obligation,
  ObligationRule,
  ObligationStatus,
  ObligationType,
  TaxRegime,
} from "@/types/database";

export type DueHighlight = "atrasada" | "vence_hoje" | "vence_3_dias" | "concluida" | "normal";

export const TAX_REGIME_LABELS: Record<TaxRegime, string> = {
  simples: "Simples Nacional",
  presumido: "Lucro Presumido",
  real: "Lucro Real",
  mei: "MEI",
};

export const OBLIGATION_TYPE_LABELS: Record<ObligationType, string> = {
  das: "DAS",
  dctfweb: "DCTFWeb",
  sped_fiscal: "SPED Fiscal",
  sped_contribuicoes: "SPED Contribuições",
  folha: "Folha de Pagamento",
  irpj: "IRPJ",
  iss: "ISS",
  outra: "Outra",
};

export const OBLIGATION_STATUS_LABELS: Record<ObligationStatus, string> = {
  pendente: "Pendente",
  em_andamento: "Em andamento",
  entregue: "Entregue",
  atrasada: "Atrasada",
};

/**
 * Converte YYYY-MM-DD em Date UTC à meia-noite para comparações determinísticas sem drift de fuso.
 */
export function parseIsoDateUtc(isoDate: string): Date {
  const parts = isoDate.slice(0, 10).split("-");
  const year = Number(parts[0] ?? 1970);
  const month = Number(parts[1] ?? 1);
  const day = Number(parts[2] ?? 1);
  return new Date(Date.UTC(year, month - 1, day));
}

export function toIsoDateUtc(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function diffCalendarDays(targetIsoDate: string, referenceDate: Date = new Date()): number {
  const target = parseIsoDateUtc(targetIsoDate);
  const ref = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate()
    )
  );
  const msPerDay = 86_400_000;
  return Math.round((target.getTime() - ref.getTime()) / msPerDay);
}

/**
 * Regra de status efetivo:
 * - Uma obrigação entregue nunca é reclassificada como atrasada.
 * - Obrigações não entregues com vencimento anterior à data atual são classificadas como atrasadas.
 */
export function resolveEffectiveObligationStatus(
  obligation: Pick<Obligation, "status" | "vencimento" | "entregue_em">,
  referenceDate: Date = new Date()
): ObligationStatus {
  if (obligation.status === "entregue" || obligation.entregue_em !== null) {
    return "entregue";
  }

  const daysUntilDue = diffCalendarDays(obligation.vencimento, referenceDate);
  if (daysUntilDue < 0) {
    return "atrasada";
  }

  if (obligation.status === "em_andamento") {
    return "em_andamento";
  }

  return "pendente";
}

export function resolveDueHighlight(
  obligation: Pick<Obligation, "status" | "vencimento" | "entregue_em">,
  referenceDate: Date = new Date()
): DueHighlight {
  const effectiveStatus = resolveEffectiveObligationStatus(obligation, referenceDate);
  if (effectiveStatus === "entregue") {
    return "concluida";
  }
  if (effectiveStatus === "atrasada") {
    return "atrasada";
  }

  const daysUntilDue = diffCalendarDays(obligation.vencimento, referenceDate);
  if (daysUntilDue === 0) {
    return "vence_hoje";
  }
  if (daysUntilDue > 0 && daysUntilDue <= 3) {
    return "vence_3_dias";
  }
  return "normal";
}

/**
 * Calcula a data de vencimento (mês subsequente à competência MM/AAAA) respeitando o último dia do mês.
 */
export function computeDueDateForCompetencia(competencia: string, diaVencimento: number): string {
  const match = /^(0[1-9]|1[0-2])\/(\d{4})$/.exec(competencia);
  if (!match) {
    throw new Error(`Competência inválida: ${competencia}. Use o formato MM/AAAA.`);
  }

  const compMonth = Number(match[1]);
  const compYear = Number(match[2]);

  // Mês seguinte à competência (1-indexed -> JS Date usa 0-indexed, então compMonth já aponta para o mês seguinte)
  const dueYear = compMonth === 12 ? compYear + 1 : compYear;
  const dueMonthIndex = compMonth === 12 ? 0 : compMonth; // 0 = Jan, ..., 11 = Dez

  const lastDayOfMonth = new Date(Date.UTC(dueYear, dueMonthIndex + 1, 0)).getUTCDate();
  const clampedDay = Math.min(Math.max(1, diaVencimento), lastDayOfMonth);

  return toIsoDateUtc(new Date(Date.UTC(dueYear, dueMonthIndex, clampedDay)));
}

export interface ObligationGenerationCandidate {
  empresa_id: string;
  tipo: ObligationType;
  competencia: string;
  vencimento: string;
  status: ObligationStatus;
  responsavel_id: string;
}

export interface ObligationGenerationPlan {
  toCreate: ObligationGenerationCandidate[];
  skippedDuplicates: number;
  companiesWithoutRules: Array<{ id: string; razao_social: string; regime_tributario: TaxRegime }>;
}

/**
 * Planeja a geração de obrigações para uma competência a partir de empresas ativas e regras ativas,
 * prevenindo duplicidades e identificando empresas sem regras cadastradas.
 */
export function buildObligationGenerationPlan(params: {
  competencia: string;
  companies: Array<Pick<Company, "id" | "razao_social" | "regime_tributario" | "responsavel_id" | "ativo">>;
  rules: Array<Pick<ObligationRule, "regime_tributario" | "tipo_obrigacao" | "dia_vencimento" | "ativo">>;
  existingKeys: ReadonlySet<string>;
  referenceDate?: Date;
}): ObligationGenerationPlan {
  const { competencia, companies, rules, existingKeys, referenceDate = new Date() } = params;

  const activeRulesByRegime = new Map<TaxRegime, Array<Pick<ObligationRule, "tipo_obrigacao" | "dia_vencimento">>>();
  for (const rule of rules) {
    if (!rule.ativo) continue;
    const list = activeRulesByRegime.get(rule.regime_tributario) ?? [];
    list.push({ tipo_obrigacao: rule.tipo_obrigacao, dia_vencimento: rule.dia_vencimento });
    activeRulesByRegime.set(rule.regime_tributario, list);
  }

  const toCreate: ObligationGenerationCandidate[] = [];
  const companiesWithoutRules: Array<{ id: string; razao_social: string; regime_tributario: TaxRegime }> = [];
  const seenKeys = new Set<string>(existingKeys);
  let skippedDuplicates = 0;

  for (const company of companies) {
    if (!company.ativo) continue;

    const regimeRules = activeRulesByRegime.get(company.regime_tributario) ?? [];
    if (regimeRules.length === 0) {
      companiesWithoutRules.push({
        id: company.id,
        razao_social: company.razao_social,
        regime_tributario: company.regime_tributario,
      });
      continue;
    }

    for (const rule of regimeRules) {
      const key = `${company.id}::${competencia}::${rule.tipo_obrigacao}`;
      if (seenKeys.has(key)) {
        skippedDuplicates += 1;
        continue;
      }

      const vencimento = computeDueDateForCompetencia(competencia, rule.dia_vencimento);
      const isAlreadyPastDue = diffCalendarDays(vencimento, referenceDate) < 0;

      seenKeys.add(key);
      toCreate.push({
        empresa_id: company.id,
        tipo: rule.tipo_obrigacao,
        competencia,
        vencimento,
        status: isAlreadyPastDue ? "atrasada" : "pendente",
        responsavel_id: company.responsavel_id,
      });
    }
  }

  return { toCreate, skippedDuplicates, companiesWithoutRules };
}

export function formatDatePtBr(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const datePart = isoDate.slice(0, 10);
  const [year, month, day] = datePart.split("-");
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

export function formatDateTimePtBr(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return "—";
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
