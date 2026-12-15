import { describe, expect, it } from "vitest";
import { resolveCertificateStatus } from "@/lib/domain/certificates";
import {
  getNextDocumentStatus,
  suggestDocumentTypeFromFilename,
} from "@/lib/domain/documents";
import { createCertificateSchema } from "@/schemas/certificate";
import { createDocumentSchema } from "@/schemas/document";

describe("Cálculo automático de status de certificados digitais", () => {
  const refDate = new Date("2026-12-15T12:00:00Z");

  it("classifica corretamente vencido, <=15 dias, <=30 dias e válido", () => {
    expect(resolveCertificateStatus("2026-12-14", refDate)).toEqual({
      status: "vencido",
      daysRemaining: -1,
    });
    expect(resolveCertificateStatus("2026-12-15", refDate)).toEqual({
      status: "vencendo_15",
      daysRemaining: 0,
    });
    expect(resolveCertificateStatus("2026-12-30", refDate)).toEqual({
      status: "vencendo_15",
      daysRemaining: 15,
    });
    expect(resolveCertificateStatus("2026-12-31", refDate)).toEqual({
      status: "vencendo_30",
      daysRemaining: 16,
    });
    expect(resolveCertificateStatus("2027-01-14", refDate)).toEqual({
      status: "vencendo_30",
      daysRemaining: 30,
    });
    expect(resolveCertificateStatus("2027-01-15", refDate)).toEqual({
      status: "valido",
      daysRemaining: 31,
    });
  });
});

describe("Classificação assistida e fluxo de documentos", () => {
  it("sugere nota, extrato, folha e guia com base no nome do arquivo", () => {
    expect(suggestDocumentTypeFromFilename("NFE_saidas_12_2026.zip")?.suggestedType).toBe("nota");
    expect(suggestDocumentTypeFromFilename("NF_servicos_novembro.pdf")?.suggestedType).toBe("nota");
    expect(suggestDocumentTypeFromFilename("extrato_bancario_dez.pdf")?.suggestedType).toBe(
      "extrato"
    );
    expect(suggestDocumentTypeFromFilename("Folha_Pagamento_112026.pdf")?.suggestedType).toBe(
      "folha"
    );
    expect(suggestDocumentTypeFromFilename("guia_das_novembro.pdf")?.suggestedType).toBe("guia");
    expect(suggestDocumentTypeFromFilename("contrato_social_alteracao.pdf")).toBeNull();
  });

  it("respeita o fluxo Recebido -> Classificado -> Lançado", () => {
    expect(getNextDocumentStatus("recebido")).toBe("classificado");
    expect(getNextDocumentStatus("classificado")).toBe("lancado");
    expect(getNextDocumentStatus("lancado")).toBeNull();
  });
});

describe("Schemas Zod da Fase 4", () => {
  const validUuid = "22222222-2222-4222-8222-222222222201";

  it("valida cadastro de certificado e documento", () => {
    expect(
      createCertificateSchema.safeParse({
        empresa_id: validUuid,
        tipo: "a1",
        titular: "Alvorada Comércio (DEMO)",
        validade: "2027-06-30",
      }).success
    ).toBe(true);

    expect(
      createCertificateSchema.safeParse({
        empresa_id: validUuid,
        tipo: "a9",
        titular: "X",
        validade: "invalida",
      }).success
    ).toBe(false);

    expect(
      createDocumentSchema.safeParse({
        empresa_id: validUuid,
        nome: "NFE_lote_01.zip",
        tipo: "nota",
        origem: "portal",
      }).success
    ).toBe(true);
  });
});
