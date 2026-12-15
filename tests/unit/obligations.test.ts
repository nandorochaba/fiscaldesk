import { describe, expect, it } from "vitest";
import {
  buildObligationGenerationPlan,
  computeDueDateForCompetencia,
  resolveDueHighlight,
  resolveEffectiveObligationStatus,
} from "@/lib/domain/obligations";

describe("Regras de status e destaques de obrigações fiscais", () => {
  const refDate = new Date("2026-12-15T12:00:00Z");

  it("nunca classifica uma obrigação entregue como atrasada mesmo com vencimento passado", () => {
    const status = resolveEffectiveObligationStatus(
      {
        status: "entregue",
        vencimento: "2026-12-05",
        entregue_em: "2026-12-10T14:00:00Z",
      },
      refDate
    );
    expect(status).toBe("entregue");
    expect(
      resolveDueHighlight(
        { status: "entregue", vencimento: "2026-12-05", entregue_em: "2026-12-10T14:00:00Z" },
        refDate
      )
    ).toBe("concluida");
  });

  it("classifica obrigação não entregue vencida como atrasada", () => {
    expect(
      resolveEffectiveObligationStatus(
        { status: "pendente", vencimento: "2026-12-14", entregue_em: null },
        refDate
      )
    ).toBe("atrasada");

    expect(
      resolveEffectiveObligationStatus(
        { status: "em_andamento", vencimento: "2026-12-10", entregue_em: null },
        refDate
      )
    ).toBe("atrasada");
  });

  it("identifica corretamente destaques de vencimento hoje e nos próximos 3 dias", () => {
    expect(
      resolveDueHighlight(
        { status: "pendente", vencimento: "2026-12-15", entregue_em: null },
        refDate
      )
    ).toBe("vence_hoje");

    expect(
      resolveDueHighlight(
        { status: "em_andamento", vencimento: "2026-12-18", entregue_em: null },
        refDate
      )
    ).toBe("vence_3_dias");

    expect(
      resolveDueHighlight(
        { status: "pendente", vencimento: "2026-12-20", entregue_em: null },
        refDate
      )
    ).toBe("normal");
  });
});

describe("Geração automática de obrigações por regime", () => {
  it("calcula vencimento no mês seguinte respeitando virada de ano e limite de dias de fevereiro", () => {
    expect(computeDueDateForCompetencia("12/2026", 20)).toBe("2027-01-20");
    expect(computeDueDateForCompetencia("01/2027", 31)).toBe("2027-02-28");
    expect(computeDueDateForCompetencia("01/2028", 31)).toBe("2028-02-29");
  });

  it("gera obrigações apenas para empresas ativas, evita duplicidades e aponta empresas sem regras", () => {
    const plan = buildObligationGenerationPlan({
      competencia: "01/2027",
      referenceDate: new Date("2026-12-15T12:00:00Z"),
      companies: [
        {
          id: "emp-1",
          razao_social: "Alvorada (DEMO)",
          regime_tributario: "simples",
          responsavel_id: "ana-1",
          ativo: true,
        },
        {
          id: "emp-2",
          razao_social: "Inativa (DEMO)",
          regime_tributario: "simples",
          responsavel_id: "ana-1",
          ativo: false,
        },
        {
          id: "emp-3",
          razao_social: "Sem Regra (DEMO)",
          regime_tributario: "mei",
          responsavel_id: "ana-1",
          ativo: true,
        },
      ],
      rules: [
        { regime_tributario: "simples", tipo_obrigacao: "das", dia_vencimento: 20, ativo: true },
        { regime_tributario: "simples", tipo_obrigacao: "folha", dia_vencimento: 7, ativo: true },
        { regime_tributario: "mei", tipo_obrigacao: "das", dia_vencimento: 20, ativo: false },
      ],
      existingKeys: new Set(["emp-1::01/2027::das"]),
    });

    expect(plan.toCreate).toHaveLength(1);
    expect(plan.toCreate[0]).toMatchObject({
      empresa_id: "emp-1",
      tipo: "folha",
      competencia: "01/2027",
      vencimento: "2027-02-07",
      status: "pendente",
    });
    expect(plan.skippedDuplicates).toBe(1);
    expect(plan.companiesWithoutRules).toEqual([
      { id: "emp-3", razao_social: "Sem Regra (DEMO)", regime_tributario: "mei" },
    ]);
  });
});
