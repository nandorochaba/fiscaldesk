import { describe, expect, it } from "vitest";
import { buildCsvDocument, escapeCsvCell } from "@/lib/csv";
import {
  buildAnalystWorkload,
  buildCompetenciaEvolution,
  buildRegimeDistribution,
  buildStatusDistribution,
  buildTopOverdueCompanies,
  calculateDashboardKpis,
  calculateOnTimeDeliveryRate,
} from "@/lib/domain/metrics";

describe("Percentual de entregas no prazo e KPIs gerenciais", () => {
  const refDate = new Date("2026-12-15T12:00:00Z");

  it("calcula percentual de entregas no prazo considerando somente obrigações entregues", () => {
    const result = calculateOnTimeDeliveryRate([
      // Entregue antes do vencimento -> no prazo
      { status: "entregue", vencimento: "2026-12-15", entregue_em: "2026-12-14T10:00:00Z" },
      // Entregue no dia exato -> no prazo
      { status: "entregue", vencimento: "2026-12-15", entregue_em: "2026-12-15T22:30:00Z" },
      // Entregue após o vencimento -> fora do prazo
      { status: "entregue", vencimento: "2026-12-10", entregue_em: "2026-12-11T08:00:00Z" },
      // Pendentes e atrasadas NÃO entram no denominador
      { status: "pendente", vencimento: "2026-12-20", entregue_em: null },
      { status: "atrasada", vencimento: "2026-12-05", entregue_em: null },
    ]);

    expect(result.deliveredCount).toBe(3);
    expect(result.deliveredOnTimeCount).toBe(2);
    expect(result.rate).toBe(67);
  });

  it("retorna null para percentual no prazo quando não há entregas no período", () => {
    const result = calculateOnTimeDeliveryRate([
      { status: "pendente", vencimento: "2026-12-20", entregue_em: null },
    ]);
    expect(result.deliveredCount).toBe(0);
    expect(result.rate).toBeNull();
  });

  it("calcula KPIs consolidados de obrigações e certificados", () => {
    const kpis = calculateDashboardKpis({
      referenceDate: refDate,
      obligations: [
        { status: "entregue", vencimento: "2026-12-10", entregue_em: "2026-12-09T12:00:00Z" },
        { status: "pendente", vencimento: "2026-12-10", entregue_em: null }, // atrasada
        { status: "pendente", vencimento: "2026-12-18", entregue_em: null }, // vence em 3d (<=7d)
        { status: "em_andamento", vencimento: "2026-12-22", entregue_em: null }, // vence em 7d (<=7d)
        { status: "pendente", vencimento: "2026-12-28", entregue_em: null }, // >7d
      ],
      certificates: [
        { validade: "2026-12-01" }, // vencido
        { validade: "2026-12-25" }, // vencendo em 10d (<=30d)
        { validade: "2027-01-14" }, // vencendo em 30d (<=30d)
        { validade: "2027-06-01" }, // distante
      ],
    });

    expect(kpis.totalObligations).toBe(5);
    expect(kpis.deliveredCount).toBe(1);
    expect(kpis.onTimeDeliveryRate).toBe(100);
    expect(kpis.overdueCount).toBe(1);
    expect(kpis.dueNext7DaysCount).toBe(2);
    expect(kpis.certificatesExpiredCount).toBe(1);
    expect(kpis.certificatesExpiring30DaysCount).toBe(2);
  });
});

describe("Agregações para os gráficos gerenciais", () => {
  const refDate = new Date("2026-12-15T12:00:00Z");

  const sampleObs = [
    {
      id: "1",
      empresa_id: "e1",
      empresa_nome: "Alvorada (DEMO)",
      tipo: "das" as const,
      competencia: "10/2026",
      vencimento: "2026-11-20",
      status: "entregue" as const,
      responsavel_id: "a1",
      responsavel_nome: "Ana Lima",
      entregue_em: "2026-11-18T10:00:00Z",
    },
    {
      id: "2",
      empresa_id: "e1",
      empresa_nome: "Alvorada (DEMO)",
      tipo: "das" as const,
      competencia: "11/2026",
      vencimento: "2026-12-05",
      status: "pendente" as const,
      responsavel_id: "a1",
      responsavel_nome: "Ana Lima",
      entregue_em: null,
    },
    {
      id: "3",
      empresa_id: "e2",
      empresa_nome: "Norte Sul (DEMO)",
      tipo: "dctfweb" as const,
      competencia: "11/2026",
      vencimento: "2026-12-20",
      status: "em_andamento" as const,
      responsavel_id: "a2",
      responsavel_nome: "Bruno Costa",
      entregue_em: null,
    },
  ];

  it("ordena corretamente a evolução por competência cronológica", () => {
    const evo = buildCompetenciaEvolution(sampleObs, refDate);
    expect(evo.map((e) => e.competencia)).toEqual(["10/2026", "11/2026"]);
    expect(evo[0]?.entregues).toBe(1);
    expect(evo[1]?.atrasadas).toBe(1);
  });

  it("calcula distribuição de status, carga por analista, atrasos por empresa e regimes", () => {
    const dist = buildStatusDistribution(sampleObs, refDate);
    expect(dist.find((s) => s.status === "entregue")?.count).toBe(1);
    expect(dist.find((s) => s.status === "atrasada")?.count).toBe(1);
    expect(dist.find((s) => s.status === "em_andamento")?.count).toBe(1);

    const workload = buildAnalystWorkload(sampleObs, refDate);
    expect(workload[0]?.responsavel_nome).toBe("Ana Lima");
    expect(workload[0]?.total).toBe(2);
    expect(workload[0]?.atrasadas).toBe(1);

    const topOverdue = buildTopOverdueCompanies(sampleObs, refDate);
    expect(topOverdue).toHaveLength(1);
    expect(topOverdue[0]?.empresa_nome).toBe("Alvorada (DEMO)");

    const regimes = buildRegimeDistribution([
      { regime_tributario: "simples" },
      { regime_tributario: "simples" },
      { regime_tributario: "real" },
      { regime_tributario: "mei" },
    ]);
    expect(regimes.find((r) => r.regime === "simples")?.percentage).toBe(50);
  });
});

describe("Exportação CSV segura", () => {
  it("escapa separadores, aspas e neutraliza fórmulas (CSV injection)", () => {
    expect(escapeCsvCell('Empresa "Alpha"; Filial')).toBe('"Empresa ""Alpha""; Filial"');
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    const doc = buildCsvDocument(["Empresa", "Status"], [["Alvorada (DEMO)", "Entregue"]]);
    expect(doc.startsWith("\uFEFFEmpresa;Status\r\nAlvorada (DEMO);Entregue")).toBe(true);
  });
});
