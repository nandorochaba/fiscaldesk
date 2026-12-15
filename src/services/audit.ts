import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function recordAuditEvent(params: {
  entidade: string;
  entidadeId: string;
  acao: string;
  atorId?: string;
  detalhes?: Record<string, unknown>;
}): Promise<void> {
  const supabase = createSupabaseServerClient();
  await supabase.rpc("log_audit_event", {
    p_entidade: params.entidade,
    p_entidade_id: params.entidadeId,
    p_acao: params.acao,
    p_detalhes: params.detalhes ?? {},
  });
}
