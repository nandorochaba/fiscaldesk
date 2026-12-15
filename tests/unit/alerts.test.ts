import { describe, expect, it } from "vitest";
import {
  buildAlertsGenerationPlan,
  inferAlertCategory,
} from "@/lib/domain/alerts";
import { simulateAlertSchema } from "@/schemas/alert";

describe("Geração de alertas demonstrativos por regras", () => {
  const refDate = new Date("2026-12-15T12:00:00Z");

  it("gera alertas para obrigações atrasadas, vencendo, certificados, documentos pendentes e guias prontas", () => {
    const plan = buildAlertsGenerationPlan({
      referenceDate: refDate,
      obligations: [
        {
          id: "ob-1",
          empresa_id: "emp-1",
          empresa_nome: "Alvorada (DEMO)",
          tipo: "das",
          competencia: "11/2026",
          vencimento: "2026-12-05",
          status: "pendente",
          entregue_em: null,
        },
        {
          id: "ob-2",
          empresa_id: "emp-2",
          empresa_nome: "Norte Sul (DEMO)",
          tipo: "dctfweb",
          competencia: "11/2026",
          vencimento: "2026-12-18",
          status: "em_andamento",
          entregue_em: null,
        },
        {
          id: "ob-3",
          empresa_id: "emp-2",
          empresa_nome: "Norte Sul (DEMO)",
          tipo: "iss",
          competencia: "11/2026",
          vencimento: "2026-12-01",
          status: "entregue",
          entregue_em: "2026-12-01T10:00:00Z",
        },
      ],
      certificates: [
        {
          id: "cert-1",
          empresa_id: "emp-1",
          empresa_nome: "Alvorada (DEMO)",
          tipo: "a1",
          validade: "2026-12-27",
        },
        {
          id: "cert-2",
          empresa_id: "emp-2",
          empresa_nome: "Norte Sul (DEMO)",
          tipo: "a3",
          validade: "2027-08-01",
        },
      ],
      documents: [
        {
          id: "doc-1",
          empresa_id: "emp-1",
          empresa_nome: "Alvorada (DEMO)",
          nome: "NFE_novembro.zip",
          tipo: "nota",
          status: "recebido",
        },
        {
          id: "doc-2",
          empresa_id: "emp-2",
          empresa_nome: "Norte Sul (DEMO)",
          nome: "guia_das_11_2026.pdf",
          tipo: "guia",
          status: "lancado",
        },
      ],
      existingAlerts: [],
    });

    expect(plan.toCreate).toHaveLength(5);
    expect(plan.toCreate.map((c) => c.categoria)).toEqual([
      "obrigacao_atrasada",
      "obrigacao_vencendo",
      "certificado_vencimento",
      "documento_pendente",
      "guia_pronta",
    ]);
    expect(plan.skippedDuplicates).toBe(0);
  });

  it("evita gerar alertas duplicados quando a condição já possui alerta registrado", () => {
    const firstPass = buildAlertsGenerationPlan({
      referenceDate: refDate,
      obligations: [
        {
          id: "ob-1",
          empresa_id: "emp-1",
          empresa_nome: "Alvorada (DEMO)",
          tipo: "das",
          competencia: "11/2026",
          vencimento: "2026-12-05",
          status: "pendente",
          entregue_em: null,
        },
      ],
      certificates: [],
      documents: [],
      existingAlerts: [],
    });

    const secondPass = buildAlertsGenerationPlan({
      referenceDate: refDate,
      obligations: [
        {
          id: "ob-1",
          empresa_id: "emp-1",
          empresa_nome: "Alvorada (DEMO)",
          tipo: "das",
          competencia: "11/2026",
          vencimento: "2026-12-05",
          status: "pendente",
          entregue_em: null,
        },
      ],
      certificates: [],
      documents: [],
      existingAlerts: firstPass.toCreate.map((c) => ({
        empresa_id: c.empresa_id,
        canal: c.canal,
        mensagem: c.mensagem,
      })),
    });

    expect(secondPass.toCreate).toHaveLength(0);
    expect(secondPass.skippedDuplicates).toBe(1);
  });

  it("infere categoria corretamente e valida schema de simulação", () => {
    expect(inferAlertCategory("Obrigação DAS em atraso.")).toBe("obrigacao_atrasada");
    expect(inferAlertCategory("Certificado digital vence em 20/12/2026.")).toBe(
      "certificado_vencimento"
    );
    expect(inferAlertCategory("A guia foi registrada como pronta.")).toBe("guia_pronta");

    expect(
      simulateAlertSchema.safeParse({
        id: "55555555-5555-4555-8555-555555555501",
        resultado: "enviado",
      }).success
    ).toBe(true);

    expect(
      simulateAlertSchema.safeParse({
        id: "55555555-5555-4555-8555-555555555501",
        resultado: "invalido",
      }).success
    ).toBe(false);
  });
});
