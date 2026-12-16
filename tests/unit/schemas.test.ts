import { describe, expect, it } from "vitest";
import { companySchema } from "@/schemas/company";
import { createObligationSchema, generateObligationsSchema } from "@/schemas/obligation";
import { obligationRuleSchema } from "@/schemas/obligation-rule";

describe("Validações Zod da Fase 2", () => {
  const validUuid = "11111111-1111-4111-8111-111111111102";

  it("valida cadastro de empresa demonstrativa corretamente", () => {
    const ok = companySchema.safeParse({
      razao_social: "Alvorada Comércio (DEMO)",
      cnpj: "00.000.101/0001-00",
      regime_tributario: "simples",
      segmento: "Comércio Varejista",
      responsavel_id: validUuid,
      ativo: true,
    });
    expect(ok.success).toBe(true);

    const badCnpj = companySchema.safeParse({
      razao_social: "Alvorada Comércio (DEMO)",
      cnpj: "12345",
      regime_tributario: "simples",
      segmento: "Comércio Varejista",
      responsavel_id: validUuid,
    });
    expect(badCnpj.success).toBe(false);
  });

  it("valida formato MM/AAAA na competência de obrigações e geração em lote", () => {
    expect(generateObligationsSchema.safeParse({ competencia: "12/2026" }).success).toBe(true);
    expect(generateObligationsSchema.safeParse({ competencia: "13/2026" }).success).toBe(false);
    expect(generateObligationsSchema.safeParse({ competencia: "2026-12" }).success).toBe(false);

    const obOk = createObligationSchema.safeParse({
      empresa_id: validUuid,
      tipo: "das",
      competencia: "12/2026",
      vencimento: "2027-01-20",
      status: "pendente",
      responsavel_id: validUuid,
    });
    expect(obOk.success).toBe(true);

    const obBadDate = createObligationSchema.safeParse({
      empresa_id: validUuid,
      tipo: "das",
      competencia: "02/2026",
      vencimento: "2026-02-31",
      status: "pendente",
      responsavel_id: validUuid,
    });
    expect(obBadDate.success).toBe(false);
  });

  it("valida intervalo do dia de vencimento nas regras de obrigações", () => {
    expect(
      obligationRuleSchema.safeParse({
        regime_tributario: "presumido",
        tipo_obrigacao: "dctfweb",
        dia_vencimento: 15,
        ativo: true,
        descricao: "Exemplo configurável",
      }).success
    ).toBe(true);

    expect(
      obligationRuleSchema.safeParse({
        regime_tributario: "presumido",
        tipo_obrigacao: "dctfweb",
        dia_vencimento: 32,
        ativo: true,
      }).success
    ).toBe(false);
  });
});
