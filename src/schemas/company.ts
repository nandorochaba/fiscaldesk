import { z } from "zod";

export const taxRegimeValues = ["simples", "presumido", "real", "mei"] as const;

export const companySchema = z.object({
  razao_social: z
    .string()
    .trim()
    .min(2, "Informe a razão social com pelo menos 2 caracteres.")
    .max(160, "A razão social deve ter no máximo 160 caracteres."),
  cnpj: z
    .string()
    .trim()
    .regex(
      /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/,
      "Informe o CNPJ demonstrativo no formato 00.000.000/0000-00."
    ),
  regime_tributario: z.enum(taxRegimeValues, {
    errorMap: () => ({ message: "Selecione um regime tributário válido." }),
  }),
  segmento: z
    .string()
    .trim()
    .min(2, "Informe o segmento da empresa.")
    .max(100, "O segmento deve ter no máximo 100 caracteres."),
  responsavel_id: z.string().uuid("Selecione um analista responsável válido."),
  ativo: z.boolean().default(true),
});

export const updateCompanySchema = companySchema.extend({
  id: z.string().uuid("Identificador da empresa inválido."),
});

export const toggleCompanyStatusSchema = z.object({
  id: z.string().uuid("Identificador da empresa inválido."),
  ativo: z.boolean(),
});

export type CompanyInput = z.infer<typeof companySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
