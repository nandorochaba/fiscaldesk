import { diffCalendarDays } from "@/lib/domain/obligations";
import type { CertificateType } from "@/types/database";

export type CertificateComputedStatus =
  | "vencido"
  | "vencendo_15"
  | "vencendo_30"
  | "valido";

export const CERTIFICATE_STATUS_LABELS: Record<CertificateComputedStatus, string> = {
  vencido: "Vencido",
  vencendo_15: "Vencendo em até 15 dias",
  vencendo_30: "Vencendo em até 30 dias",
  valido: "Válido",
};

export const CERTIFICATE_TYPE_LABELS: Record<CertificateType, string> = {
  a1: "e-CNPJ A1 (Software)",
  a3: "e-CNPJ A3 (Token / Cartão)",
};

/**
 * Calcula o status do certificado exclusivamente a partir da data de validade e da data atual.
 */
export function resolveCertificateStatus(
  validadeIso: string,
  referenceDate: Date = new Date()
): { status: CertificateComputedStatus; daysRemaining: number } {
  const daysRemaining = diffCalendarDays(validadeIso, referenceDate);

  if (daysRemaining < 0) {
    return { status: "vencido", daysRemaining };
  }
  if (daysRemaining <= 15) {
    return { status: "vencendo_15", daysRemaining };
  }
  if (daysRemaining <= 30) {
    return { status: "vencendo_30", daysRemaining };
  }
  return { status: "valido", daysRemaining };
}
