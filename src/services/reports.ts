import { buildCsvDocument } from "@/lib/csv";
import { calculateOnTimeDeliveryRate } from "@/lib/domain/metrics";
import {
  diffCalendarDays,
  formatDatePtBr,
  formatDateTimePtBr,
  OBLIGATION_STATUS_LABELS,
  OBLIGATION_TYPE_LABELS,
  resolveEffectiveObligationStatus,
  TAX_REGIME_LABELS,
} from "@/lib/domain/obligations";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAnalystNameMap } from "@/services/companies";
import type { Certificate, Company, Obligation } from "@/types/database";

export type ReportType =
  | "obrigacoes"
  | "atrasos"
  | "empresas"
  | "analistas"
  | "certificados";

export interface ReportFilters {
  competencia?: string;
  responsavel_id?: string;
  empresa_id?: string;
}

export interface ReportTableData {
  type: ReportType;
  title: string;
  description: string;
  headers: string[];
  rows: string[][];
}

export function isValidReportType(value: string): value is ReportType {
  return ["obrigacoes", "atrasos", "empresas", "analistas", "certificados"].includes(value);
}

function getCertificateStatusLabel(validade: string, refDate: Date): string {
  const days = diffCalendarDays(validade, refDate);
  if (days < 0) return "Vencido";
  if (days <= 15) return "Vencendo em até 15 dias";
  if (days <= 30) return "Vencendo em até 30 dias";
  return "Válido";
}

export async function generateReportData(
  type: ReportType,
  filters: ReportFilters = {}
): Promise<ReportTableData> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  if (type === "certificados") {
    let query = supabase
      .from("certificates")
      .select(
        "id, empresa_id, tipo, titular, validade, empresa:companies!certificates_empresa_id_fkey(razao_social, cnpj, responsavel_id)"
      )
      .order("validade", { ascending: true })
      .limit(1000);

    if (filters.empresa_id) {
      query = query.eq("empresa_id", filters.empresa_id);
    }

    const { data } = await query;
    const rows = ((data ?? []) as Array<
      Pick<Certificate, "id" | "empresa_id" | "tipo" | "titular" | "validade"> & {
        empresa:
          | { razao_social: string; cnpj: string; responsavel_id: string }
          | Array<{ razao_social: string; cnpj: string; responsavel_id: string }>
          | null;
      }
    >)
      .map((cert) => {
        const emp = Array.isArray(cert.empresa) ? cert.empresa[0] : cert.empresa;
        return {
          empresa: emp?.razao_social ?? cert.titular,
          cnpj: emp?.cnpj ?? "",
          responsavel_id: emp?.responsavel_id ?? "",
          tipo: cert.tipo.toUpperCase(),
          titular: cert.titular,
          validade: cert.validade,
          dias: diffCalendarDays(cert.validade, now),
          status: getCertificateStatusLabel(cert.validade, now),
        };
      })
      .filter((item) =>
        filters.responsavel_id ? item.responsavel_id === filters.responsavel_id : true
      );

    return {
      type,
      title: "Relatório de Certificados Digitais",
      description: "Validade e situação calculada em tempo real dos certificados A1 e A3.",
      headers: ["Empresa", "CNPJ (DEMO)", "Tipo", "Titular", "Validade", "Dias restantes", "Status"],
      rows: rows.map((r) => [
        r.empresa,
        r.cnpj,
        r.tipo,
        r.titular,
        formatDatePtBr(r.validade),
        String(r.dias),
        r.status,
      ]),
    };
  }

  let obQuery = supabase
    .from("obligations")
    .select(
      "id, empresa_id, tipo, competencia, vencimento, status, responsavel_id, entregue_em, empresa:companies!obligations_empresa_id_fkey(razao_social, cnpj, regime_tributario), responsavel:profiles!obligations_responsavel_id_fkey(nome)"
    )
    .order("vencimento", { ascending: true })
    .limit(1000);

  if (filters.competencia) {
    obQuery = obQuery.eq("competencia", filters.competencia);
  }
  if (filters.responsavel_id) {
    obQuery = obQuery.eq("responsavel_id", filters.responsavel_id);
  }
  if (filters.empresa_id) {
    obQuery = obQuery.eq("empresa_id", filters.empresa_id);
  }

  const [{ data }, analystNameMap] = await Promise.all([obQuery, getAnalystNameMap()]);
  const rawObs = (data ?? []) as Array<
    Pick<
      Obligation,
      "id" | "empresa_id" | "tipo" | "competencia" | "vencimento" | "status" | "responsavel_id" | "entregue_em"
    > & {
      empresa:
        | { razao_social: string; cnpj: string; regime_tributario: Company["regime_tributario"] }
        | Array<{ razao_social: string; cnpj: string; regime_tributario: Company["regime_tributario"] }>
        | null;
      responsavel: { nome: string } | Array<{ nome: string }> | null;
    }
  >;

  const enriched = rawObs.map((ob) => {
    const emp = Array.isArray(ob.empresa) ? ob.empresa[0] : ob.empresa;
    const resp = Array.isArray(ob.responsavel) ? ob.responsavel[0] : ob.responsavel;
    const effective = resolveEffectiveObligationStatus(ob, now);
    return {
      ...ob,
      empresa_nome: emp?.razao_social ?? "Empresa",
      empresa_cnpj: emp?.cnpj ?? "",
      regime: emp?.regime_tributario ?? "simples",
      responsavel_nome: resp?.nome ?? analystNameMap.get(ob.responsavel_id) ?? "Não atribuído",
      effective_status: effective,
    };
  });

  if (type === "obrigacoes") {
    return {
      type,
      title: "Relatório de Obrigações Fiscais",
      description: "Listagem detalhada das obrigações no período e escopo filtrados.",
      headers: [
        "Empresa",
        "CNPJ (DEMO)",
        "Obrigação",
        "Competência",
        "Vencimento",
        "Responsável",
        "Status",
        "Entregue em",
      ],
      rows: enriched.map((ob) => [
        ob.empresa_nome,
        ob.empresa_cnpj,
        OBLIGATION_TYPE_LABELS[ob.tipo],
        ob.competencia,
        formatDatePtBr(ob.vencimento),
        ob.responsavel_nome,
        OBLIGATION_STATUS_LABELS[ob.effective_status],
        formatDateTimePtBr(ob.entregue_em),
      ]),
    };
  }

  if (type === "atrasos") {
    const overdue = enriched.filter((ob) => ob.effective_status === "atrasada");
    return {
      type,
      title: "Relatório de Obrigações em Atraso",
      description: "Obrigações não entregues com data de vencimento ultrapassada.",
      headers: [
        "Empresa",
        "Obrigação",
        "Competência",
        "Vencimento",
        "Dias em atraso",
        "Responsável",
      ],
      rows: overdue.map((ob) => [
        ob.empresa_nome,
        OBLIGATION_TYPE_LABELS[ob.tipo],
        ob.competencia,
        formatDatePtBr(ob.vencimento),
        String(Math.abs(diffCalendarDays(ob.vencimento, now))),
        ob.responsavel_nome,
      ]),
    };
  }

  if (type === "empresas") {
    const map = new Map<
      string,
      {
        nome: string;
        cnpj: string;
        regime: Company["regime_tributario"];
        obs: typeof enriched;
      }
    >();

    for (const ob of enriched) {
      const entry = map.get(ob.empresa_id) ?? {
        nome: ob.empresa_nome,
        cnpj: ob.empresa_cnpj,
        regime: ob.regime,
        obs: [],
      };
      entry.obs.push(ob);
      map.set(ob.empresa_id, entry);
    }

    const grouped = Array.from(map.values()).sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR")
    );

    return {
      type,
      title: "Relatório Consolidado por Empresa",
      description: "Totais de obrigações, entregas, atrasos e taxa de entregas no prazo por empresa.",
      headers: [
        "Empresa",
        "CNPJ (DEMO)",
        "Regime",
        "Total",
        "Entregues",
        "Atrasadas",
        "% No prazo (sobre entregues)",
      ],
      rows: grouped.map((g) => {
        const { deliveredCount, rate } = calculateOnTimeDeliveryRate(g.obs);
        const overdue = g.obs.filter((o) => o.effective_status === "atrasada").length;
        return [
          g.nome,
          g.cnpj,
          TAX_REGIME_LABELS[g.regime],
          String(g.obs.length),
          String(deliveredCount),
          String(overdue),
          rate === null ? "Sem entregas" : `${rate}%`,
        ];
      }),
    };
  }

  // type === "analistas"
  const analystMap = new Map<string, { nome: string; obs: typeof enriched }>();
  for (const ob of enriched) {
    const entry = analystMap.get(ob.responsavel_id) ?? {
      nome: ob.responsavel_nome,
      obs: [],
    };
    entry.obs.push(ob);
    analystMap.set(ob.responsavel_id, entry);
  }

  const groupedAnalysts = Array.from(analystMap.values()).sort(
    (a, b) => b.obs.length - a.obs.length
  );

  return {
    type,
    title: "Relatório de Carga por Analista",
    description: "Distribuição operacional e desempenho de entregas no prazo por analista responsável.",
    headers: [
      "Analista",
      "Total de obrigações",
      "Entregues",
      "Em andamento",
      "Pendentes",
      "Atrasadas",
      "% No prazo (sobre entregues)",
    ],
    rows: groupedAnalysts.map((g) => {
      const { deliveredCount, rate } = calculateOnTimeDeliveryRate(g.obs);
      const emAndamento = g.obs.filter((o) => o.effective_status === "em_andamento").length;
      const pendentes = g.obs.filter((o) => o.effective_status === "pendente").length;
      const atrasadas = g.obs.filter((o) => o.effective_status === "atrasada").length;
      return [
        g.nome,
        String(g.obs.length),
        String(deliveredCount),
        String(emAndamento),
        String(pendentes),
        String(atrasadas),
        rate === null ? "Sem entregas" : `${rate}%`,
      ];
    }),
  };
}

export async function generateReportCsv(
  type: ReportType,
  filters: ReportFilters = {}
): Promise<{ filename: string; content: string }> {
  const report = await generateReportData(type, filters);
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `fiscaldesk-relatorio-${type}-${dateTag}.csv`;
  const content = buildCsvDocument(report.headers, report.rows);
  return { filename, content };
}
