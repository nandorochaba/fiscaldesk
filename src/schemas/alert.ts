import { z } from "zod";

export const simulateAlertSchema = z.object({
  id: z.string().uuid("Identificador do alerta inválido."),
  resultado: z.enum(["enviado", "falhou"], {
    errorMap: () => ({ message: "Selecione um resultado válido para a simulação." }),
  }),
});

export type SimulateAlertInput = z.infer<typeof simulateAlertSchema>;
