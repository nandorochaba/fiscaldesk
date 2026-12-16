import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function recordAuditEvent(params: {
  entidade: string;
  entidadeId: string;
  acao: string;
  atorId?: string;
  detalhes?: Record<string, unknown>;
}): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("log_audit_event", {
    p_entidade: params.entidade,
    p_entidade_id: params.entidadeId,
    p_acao: params.acao,
    p_detalhes: params.detalhes ?? {},
  });

  if (error) {
    console.error("[audit] Falha ao registrar evento de auditoria:", {
      entidade: params.entidade,
      acao: params.acao,
      code: error.code,
      message: error.message,
    });
    return false;
  }

  return true;
}
