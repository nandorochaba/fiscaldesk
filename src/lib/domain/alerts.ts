import { resolveCertificateStatus } from "@/lib/domain/certificates";
import {
  diffCalendarDays,
  formatDatePtBr,
  OBLIGATION_TYPE_LABELS,
  resolveEffectiveObligationStatus,
} from "@/lib/domain/obligations";
import type {
  AlertChannel,
  AlertRecord,
  AlertStatus,
  Certificate,
  FiscalDocument,
  Obligation,
} from "@/types/database";

export type AlertCategory =
  | "obrigacao_atrasada"
  | "obrigacao_vencendo"
  | "certificado_vencimento"
  | "documento_pendente"
  | "guia_pronta"
  | "geral";

export const ALERT_CATEGORY_LABELS: Record<AlertCategory, string> = {
  obrigacao_atrasada: "Obrigação atrasada",
  obrigacao_vencendo: "Obrigação vencendo",
  certificado_vencimento: "Certificado digital",
  documento_pendente: "Documento pendente",
  guia_pronta: "Guia pronta",
  geral: "Aviso operacional",
};

export const ALERT_CHANNEL_LABELS: Record<AlertChannel, string> = {
  whatsapp: "WhatsApp (simulado)",
  email: "E-mail (simulado)",
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  agendado: "Agendado",
  enviado: "Enviado (simulado)",
  falhou: "Falhou (simulado)",
};

export interface AlertCandidate {
  empresa_id: string;
  canal: AlertChannel;
  categoria: AlertCategory;
  mensagem: string;
  agendado_para: string;
  dedupeKey: string;
}

export interface AlertGenerationPlan {
  toCreate: AlertCandidate[];
  skippedDuplicates: number;
}

export function inferAlertCategory(mensagem: string): AlertCategory {
  const normalized = mensagem
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (normalized.includes("em atraso") || normalized.includes("atrasada")) {
    return "obrigacao_atrasada";
  }
  if (normalized.includes("vencimento proximo") || normalized.includes("vence em")) {
    if (normalized.includes("certificado")) {
      return "certificado_vencimento";
    }
    return "obrigacao_vencendo";
  }
  if (normalized.includes("certificado")) {
    return "certificado_vencimento";
  }
  if (normalized.includes("documento") && normalized.includes("pendente")) {
    return "documento_pendente";
  }
  if (normalized.includes("guia") && normalized.includes("pronta")) {
    return "guia_pronta";
  }
  return "geral";
}

export function buildAlertDedupeKey(
  empresaId: string,
  canal: AlertChannel,
  mensagem: string
): string {
  return `${empresaId}::${canal}::${mensagem.trim().toLowerCase()}`;
}

export function buildAlertsGenerationPlan(params: {
  obligations: Array<
    Pick<
      Obligation,
      "id" | "empresa_id" | "tipo" | "competencia" | "vencimento" | "status" | "entregue_em"
    > & { empresa_nome: string }
  >;
  certificates: Array<
    Pick<Certificate, "id" | "empresa_id" | "tipo" | "validade"> & { empresa_nome: string }
  >;
  documents: Array<
    Pick<FiscalDocument, "id" | "empresa_id" | "nome" | "tipo" | "status"> & {
      empresa_nome: string;
    }
  >;
  existingAlerts: Array<Pick<AlertRecord, "empresa_id" | "canal" | "mensagem">>;
  referenceDate?: Date;
}): AlertGenerationPlan {
  const { obligations, certificates, documents, existingAlerts, referenceDate = new Date() } = params;
  const scheduledIso = referenceDate.toISOString();

  const existingKeys = new Set<string>(
    existingAlerts.map((a) => buildAlertDedupeKey(a.empresa_id, a.canal, a.mensagem))
  );

  const candidates: AlertCandidate[] = [];

  // 1 & 2. Obrigações atrasadas e vencendo nos próximos 7 dias
  for (const ob of obligations) {
    const effective = resolveEffectiveObligationStatus(ob, referenceDate);
    if (effective === "entregue") continue;

    const obLabel = OBLIGATION_TYPE_LABELS[ob.tipo];
    const dueStr = formatDatePtBr(ob.vencimento);

    if (effective === "atrasada") {
      const mensagem = `Olá! Identificamos que a obrigação ${obLabel} (${ob.competencia}) de ${ob.empresa_nome} está em atraso (vencimento ${dueStr}). Consulte o FiscalDesk para verificar os detalhes.`;
      candidates.push({
        empresa_id: ob.empresa_id,
        canal: "whatsapp",
        categoria: "obrigacao_atrasada",
        mensagem,
        agendado_para: scheduledIso,
        dedupeKey: buildAlertDedupeKey(ob.empresa_id, "whatsapp", mensagem),
      });
    } else {
      const days = diffCalendarDays(ob.vencimento, referenceDate);
      if (days >= 0 && days <= 7) {
        const mensagem = `Olá! Identificamos que existe uma obrigação ${obLabel} (${ob.competencia}) de ${ob.empresa_nome} com vencimento próximo (${dueStr}). Consulte o FiscalDesk para verificar os detalhes.`;
        candidates.push({
          empresa_id: ob.empresa_id,
          canal: "whatsapp",
          categoria: "obrigacao_vencendo",
          mensagem,
          agendado_para: scheduledIso,
          dedupeKey: buildAlertDedupeKey(ob.empresa_id, "whatsapp", mensagem),
        });
      }
    }
  }

  // 3. Certificados vencidos ou vencendo em até 30 dias
  for (const cert of certificates) {
    const { status } = resolveCertificateStatus(cert.validade, referenceDate);
    if (status === "valido") continue;

    const validadeStr = formatDatePtBr(cert.validade);
    const mensagem =
      status === "vencido"
        ? `Aviso demonstrativo: o certificado digital ${cert.tipo.toUpperCase()} de ${cert.empresa_nome} encontra-se vencido desde ${validadeStr}.`
        : `Aviso demonstrativo: o certificado digital ${cert.tipo.toUpperCase()} de ${cert.empresa_nome} vence em ${validadeStr}.`;

    candidates.push({
      empresa_id: cert.empresa_id,
      canal: "email",
      categoria: "certificado_vencimento",
      mensagem,
      agendado_para: scheduledIso,
      dedupeKey: buildAlertDedupeKey(cert.empresa_id, "email", mensagem),
    });
  }

  // 4 & 5. Documentos pendentes de classificação e guias lançadas como prontas
  for (const doc of documents) {
    if (doc.status === "recebido") {
      const mensagem = `Aviso demonstrativo: o documento "${doc.nome}" de ${doc.empresa_nome} está pendente de classificação na caixa de entrada.`;
      candidates.push({
        empresa_id: doc.empresa_id,
        canal: "email",
        categoria: "documento_pendente",
        mensagem,
        agendado_para: scheduledIso,
        dedupeKey: buildAlertDedupeKey(doc.empresa_id, "email", mensagem),
      });
    } else if (doc.tipo === "guia" && doc.status === "lancado") {
      const mensagem = `Olá! A guia "${doc.nome}" de ${doc.empresa_nome} foi registrada como pronta no FiscalDesk. Consulte a plataforma para acompanhar.`;
      candidates.push({
        empresa_id: doc.empresa_id,
        canal: "whatsapp",
        categoria: "guia_pronta",
        mensagem,
        agendado_para: scheduledIso,
        dedupeKey: buildAlertDedupeKey(doc.empresa_id, "whatsapp", mensagem),
      });
    }
  }

  const toCreate: AlertCandidate[] = [];
  let skippedDuplicates = 0;

  for (const candidate of candidates) {
    if (existingKeys.has(candidate.dedupeKey)) {
      skippedDuplicates += 1;
      continue;
    }
    existingKeys.add(candidate.dedupeKey);
    toCreate.push(candidate);
  }

  return { toCreate, skippedDuplicates };
}
