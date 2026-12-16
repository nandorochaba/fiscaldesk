import { z } from "zod";
import { isoDateField } from "@/schemas/common";

export const certificateTypeValues = ["a1", "a3"] as const;

export const createCertificateSchema = z.object({
  empresa_id: z.string().uuid("Selecione uma empresa válida."),
  tipo: z.enum(certificateTypeValues, {
    error: "Selecione o tipo de certificado (A1 ou A3).",
  }),
  titular: z
    .string()
    .trim()
    .min(2, "Informe o titular do certificado.")
    .max(160, "Máximo de 160 caracteres."),
  validade: isoDateField("Informe uma data de validade válida."),
});

export const updateCertificateSchema = createCertificateSchema.extend({
  id: z.string().uuid("Identificador do certificado inválido."),
});

export type CreateCertificateInput = z.infer<typeof createCertificateSchema>;
export type UpdateCertificateInput = z.infer<typeof updateCertificateSchema>;
