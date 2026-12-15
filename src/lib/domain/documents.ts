import type { DocumentOrigin, DocumentStatus, DocumentType } from "@/types/database";

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  nota: "Nota fiscal",
  extrato: "Extrato bancário",
  folha: "Folha de pagamento",
  guia: "Guia / Tributo",
  outro: "Outro",
};

export const DOCUMENT_ORIGIN_LABELS: Record<DocumentOrigin, string> = {
  portal: "Portal do cliente",
  whatsapp: "WhatsApp",
  email: "E-mail",
};

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  recebido: "Recebido",
  classificado: "Classificado",
  lancado: "Lançado",
};

export interface DocumentClassificationSuggestion {
  suggestedType: DocumentType;
  reason: string;
}

/**
 * Sugere uma classificação com base no nome do arquivo sem alterar o registro automaticamente.
 * A confirmação final depende sempre da ação explícita do usuário.
 */
export function suggestDocumentTypeFromFilename(
  filename: string
): DocumentClassificationSuggestion | null {
  const normalized = filename
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_.-]+/g, " ");

  if (/\b(nfe|nfse|nfce|nf|nota|notas)\b/.test(normalized)) {
    return {
      suggestedType: "nota",
      reason: 'Nome do arquivo contém termo relacionado a nota fiscal ("NF" / "NFE" / "nota").',
    };
  }

  if (/\bextratos?\b/.test(normalized)) {
    return {
      suggestedType: "extrato",
      reason: 'Nome do arquivo contém o termo "extrato".',
    };
  }

  if (/\b(folha|holerite|contracheque)\b/.test(normalized)) {
    return {
      suggestedType: "folha",
      reason: 'Nome do arquivo contém termo relacionado a folha de pagamento ("folha").',
    };
  }

  if (/\b(guia|guias|darf|das|gps|inss|fgts)\b/.test(normalized)) {
    return {
      suggestedType: "guia",
      reason: 'Nome do arquivo contém termo relacionado a guia tributária ("guia" / tributo).',
    };
  }

  return null;
}

export function getNextDocumentStatus(current: DocumentStatus): DocumentStatus | null {
  if (current === "recebido") return "classificado";
  if (current === "classificado") return "lancado";
  return null;
}
