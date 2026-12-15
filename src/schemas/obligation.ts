import { z } from "zod";

export const obligationTypeValues = [
  "das",
  "dctfweb",
  "sped_fiscal",
  "sped_contribuicoes",
  "folha",
  "irpj",
  "iss",
  "outra",
] as const;

export const obligationStatusValues = [
  "pendente",
  "em_andamento",
  "entregue",
  "atrasada",
] as const;

export const competenciaRegex = /^(0[1-9]|1[0-2])\/\d{4}$/;

export const createObligationSchema = z.object({
  empresa_id: z.string().uuid("Selecione uma empresa válida."),
  tipo: z.enum(obligationTypeValues, {
    errorMap: () => ({ message: "Selecione um tipo de obrigação válido." }),
  }),
  competencia: z
    .string()
    .trim()
    .regex(competenciaRegex, "Informe a competência no formato MM/AAAA (ex.: 12/2026)."),
  vencimento: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data de vencimento válida."),
  status: z.enum(obligationStatusValues).default("pendente"),
  responsavel_id: z.string().uuid("Selecione um responsável válido."),
  observacoes: z.string().trim().max(1000, "Máximo de 1000 caracteres.").optional().nullable(),
});

export const updateObligationSchema = z.object({
  id: z.string().uuid("Identificador da obrigação inválido."),
  vencimento: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data de vencimento válida."),
  status: z.enum(obligationStatusValues),
  responsavel_id: z.string().uuid("Selecione um responsável válido."),
  observacoes: z.string().trim().max(1000, "Máximo de 1000 caracteres.").optional().nullable(),
});

export const registerDeliverySchema = z.object({
  id: z.string().uuid("Identificador da obrigação inválido."),
  observacoes: z.string().trim().max(1000, "Máximo de 1000 caracteres.").optional().nullable(),
});

export const generateObligationsSchema = z.object({
  competencia: z
    .string()
    .trim()
    .regex(competenciaRegex, "Informe a competência no formato MM/AAAA (ex.: 01/2027)."),
});

export type CreateObligationInput = z.infer<typeof createObligationSchema>;
export type UpdateObligationInput = z.infer<typeof updateObligationSchema>;
