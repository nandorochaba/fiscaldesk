import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function recordAuditEvent(params: {
  entidade: string;
  entidadeId: string;
  acao: string;
  atorId: string;
  detalhes?: Record<string, unknown>;
}): Promise<void> {
  const supabase = createSupabaseServerClient();
  await supabase.from("audit_events").insert({
    entidade: params.entidade,
    entidade_id: params.entidadeId,
    acao: params.acao,
    ator: params.atorId,
    detalhes: params.detalhes ?? {},
  });
}
