import { z } from "zod";
import { taxRegimeValues } from "@/schemas/company";
import { obligationTypeValues } from "@/schemas/obligation";

export const obligationRuleSchema = z.object({
  regime_tributario: z.enum(taxRegimeValues, {
    errorMap: () => ({ message: "Selecione um regime tributário válido." }),
  }),
  tipo_obrigacao: z.enum(obligationTypeValues, {
    errorMap: () => ({ message: "Selecione um tipo de obrigação válido." }),
  }),
  dia_vencimento: z.coerce
    .number()
    .int("O dia de vencimento deve ser um número inteiro.")
    .min(1, "O dia deve estar entre 1 e 31.")
    .max(31, "O dia deve estar entre 1 e 31."),
  ativo: z.boolean().default(true),
  descricao: z.string().trim().max(300, "A descrição deve ter no máximo 300 caracteres.").default(""),
});

export const updateObligationRuleSchema = obligationRuleSchema.extend({
  id: z.string().uuid("Identificador da regra inválido."),
});

export type ObligationRuleInput = z.infer<typeof obligationRuleSchema>;
