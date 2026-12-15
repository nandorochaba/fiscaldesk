import { z } from "zod";

export const documentTypeValues = ["nota", "extrato", "folha", "guia", "outro"] as const;
export const documentOriginValues = ["portal", "whatsapp", "email"] as const;
export const documentStatusValues = ["recebido", "classificado", "lancado"] as const;

export const createDocumentSchema = z.object({
  empresa_id: z.string().uuid("Selecione uma empresa válida."),
  nome: z
    .string()
    .trim()
    .min(2, "Informe o nome do arquivo recebido.")
    .max(200, "Máximo de 200 caracteres."),
  tipo: z.enum(documentTypeValues).default("outro"),
  origem: z.enum(documentOriginValues).default("portal"),
});

export const classifyDocumentSchema = z.object({
  id: z.string().uuid("Identificador do documento inválido."),
  tipo: z.enum(documentTypeValues, {
    errorMap: () => ({ message: "Selecione um tipo válido para classificação." }),
  }),
});

export const markDocumentLaunchedSchema = z.object({
  id: z.string().uuid("Identificador do documento inválido."),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
