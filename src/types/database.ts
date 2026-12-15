export type UserRole = "admin" | "analista" | "cliente";

export type TaxRegime = "simples" | "presumido" | "real" | "mei";

export type ObligationType =
  | "das"
  | "dctfweb"
  | "sped_fiscal"
  | "sped_contribuicoes"
  | "folha"
  | "irpj"
  | "iss"
  | "outra";

export type ObligationStatus = "pendente" | "em_andamento" | "entregue" | "atrasada";

export type CertificateType = "a1" | "a3";

export type DocumentType = "nota" | "extrato" | "folha" | "guia" | "outro";

export type DocumentOrigin = "portal" | "whatsapp" | "email";

export type DocumentStatus = "recebido" | "classificado" | "lancado";

export type AlertChannel = "whatsapp" | "email";

export type AlertStatus = "agendado" | "enviado" | "falhou";

export interface Profile {
  id: string;
  nome: string;
  email: string;
  papel: UserRole;
  empresa_id: string | null;
  is_demo: boolean;
  criado_em: string;
  atualizado_em: string;
}

export interface Company {
  id: string;
  razao_social: string;
  cnpj: string;
  regime_tributario: TaxRegime;
  segmento: string;
  responsavel_id: string;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
}

export interface ObligationRule {
  id: string;
  regime_tributario: TaxRegime;
  tipo_obrigacao: ObligationType;
  dia_vencimento: number;
  ativo: boolean;
  descricao: string;
  criado_em: string;
  atualizado_em: string;
}

export interface Obligation {
  id: string;
  empresa_id: string;
  tipo: ObligationType;
  competencia: string;
  vencimento: string;
  status: ObligationStatus;
  responsavel_id: string;
  entregue_em: string | null;
  observacoes: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface Certificate {
  id: string;
  empresa_id: string;
  tipo: CertificateType;
  titular: string;
  validade: string;
  criado_em: string;
  atualizado_em: string;
}

export interface FiscalDocument {
  id: string;
  empresa_id: string;
  nome: string;
  tipo: DocumentType;
  origem: DocumentOrigin;
  status: DocumentStatus;
  criado_em: string;
  atualizado_em: string;
}

export interface AlertRecord {
  id: string;
  empresa_id: string;
  canal: AlertChannel;
  mensagem: string;
  status: AlertStatus;
  agendado_para: string;
  enviado_em: string | null;
  criado_em: string;
}

export interface AuditEvent {
  id: string;
  entidade: string;
  entidade_id: string;
  acao: string;
  ator: string | null;
  detalhes: Record<string, unknown>;
  criado_em: string;
}
