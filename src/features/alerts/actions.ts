"use server";

import { revalidatePath } from "next/cache";
import { canPerformAction } from "@/lib/auth/permissions";
import { getCurrentProfile } from "@/lib/auth/session";
import { buildAlertsGenerationPlan } from "@/lib/domain/alerts";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { simulateAlertSchema } from "@/schemas/alert";
import { uuidParamSchema } from "@/schemas/common";
import { getAlertAuditHistory } from "@/services/alerts";
import { recordAuditEvent } from "@/services/audit";
import type {
  AlertRecord,
  AuditEvent,
  Certificate,
  FiscalDocument,
  Obligation,
} from "@/types/database";

export interface AlertActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

export interface AlertGenerationSummary {
  createdCount: number;
  skippedDuplicates: number;
}

async function computeCurrentAlertPlan() {
  const supabase = await createSupabaseServerClient();

  const [obRes, certRes, docRes, alertRes] = await Promise.all([
    supabase
      .from("obligations")
      .select(
        "id, empresa_id, tipo, competencia, vencimento, status, entregue_em, empresa:companies!obligations_empresa_id_fkey(razao_social)"
      ),
    supabase
      .from("certificates")
      .select(
        "id, empresa_id, tipo, validade, empresa:companies!certificates_empresa_id_fkey(razao_social)"
      ),
    supabase
      .from("documents")
      .select(
        "id, empresa_id, nome, tipo, status, empresa:companies!documents_empresa_id_fkey(razao_social)"
      ),
    supabase.from("alerts").select("empresa_id, canal, mensagem"),
  ]);

  const obligations = ((obRes.data ?? []) as Array<
    Pick<
      Obligation,
      "id" | "empresa_id" | "tipo" | "competencia" | "vencimento" | "status" | "entregue_em"
    > & { empresa: { razao_social: string } | Array<{ razao_social: string }> | null }
  >).map((row) => {
    const emp = Array.isArray(row.empresa) ? row.empresa[0] : row.empresa;
    return { ...row, empresa_nome: emp?.razao_social ?? "Empresa demonstrativa" };
  });

  const certificates = ((certRes.data ?? []) as Array<
    Pick<Certificate, "id" | "empresa_id" | "tipo" | "validade"> & {
      empresa: { razao_social: string } | Array<{ razao_social: string }> | null;
    }
  >).map((row) => {
    const emp = Array.isArray(row.empresa) ? row.empresa[0] : row.empresa;
    return { ...row, empresa_nome: emp?.razao_social ?? "Empresa demonstrativa" };
  });

  const documents = ((docRes.data ?? []) as Array<
    Pick<FiscalDocument, "id" | "empresa_id" | "nome" | "tipo" | "status"> & {
      empresa: { razao_social: string } | Array<{ razao_social: string }> | null;
    }
  >).map((row) => {
    const emp = Array.isArray(row.empresa) ? row.empresa[0] : row.empresa;
    return { ...row, empresa_nome: emp?.razao_social ?? "Empresa demonstrativa" };
  });

  const existingAlerts = (alertRes.data ?? []) as Array<
    Pick<AlertRecord, "empresa_id" | "canal" | "mensagem">
  >;

  return buildAlertsGenerationPlan({
    obligations,
    certificates,
    documents,
    existingAlerts,
  });
}

export async function previewAlertsGenerationAction(): Promise<
  AlertActionResult<AlertGenerationSummary>
> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sessão expirada." };
  if (!canPerformAction(profile, "alerts:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode gerar alertas."
        : "Você não tem permissão para gerar alertas.",
    };
  }

  const plan = await computeCurrentAlertPlan();
  return {
    ok: true,
    message: "Prévia de alertas calculada.",
    data: {
      createdCount: plan.toCreate.length,
      skippedDuplicates: plan.skippedDuplicates,
    },
  };
}

export async function generateAlertsByRulesAction(): Promise<
  AlertActionResult<AlertGenerationSummary>
> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sessão expirada." };
  if (!canPerformAction(profile, "alerts:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode gerar alertas."
        : "Você não tem permissão para gerar alertas.",
    };
  }

  const plan = await computeCurrentAlertPlan();

  if (plan.toCreate.length > 0) {
    const supabase = await createSupabaseServerClient();
    const { data: inserted, error } = await supabase
      .from("alerts")
      .insert(
        plan.toCreate.map((c) => ({
          empresa_id: c.empresa_id,
          canal: c.canal,
          mensagem: c.mensagem,
          status: "agendado",
          agendado_para: c.agendado_para,
        }))
      )
      .select("id");

    if (error) {
      return { ok: false, message: "Não foi possível gravar os alertas gerados." };
    }

    const rows = inserted ?? [];
    const batchSize = 10;
    for (let i = 0; i < rows.length; i += batchSize) {
      await Promise.all(
        rows.slice(i, i + batchSize).map((row) =>
          recordAuditEvent({
            entidade: "alert",
            entidadeId: row.id,
            acao: "alerta_criado_por_regra",
            atorId: profile.id,
            detalhes: { modo: "simulacao_demonstrativa" },
          })
        )
      );
    }
  }

  revalidatePath("/alertas");
  return {
    ok: true,
    message:
      plan.toCreate.length > 0
        ? `${plan.toCreate.length} alerta(s) demonstrativo(s) gerado(s) (${plan.skippedDuplicates} duplicidade(s) evitada(s)).`
        : `Nenhum novo alerta necessário (${plan.skippedDuplicates} já existentes para as condições atuais).`,
    data: {
      createdCount: plan.toCreate.length,
      skippedDuplicates: plan.skippedDuplicates,
    },
  };
}

export async function simulateAlertProcessingAction(
  rawInput: unknown
): Promise<AlertActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sessão expirada." };
  if (!canPerformAction(profile, "alerts:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode simular o processamento de alertas."
        : "Você não tem permissão para processar alertas.",
    };
  }

  const parsed = simulateAlertSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: "Parâmetros inválidos para simulação do alerta." };
  }

  const processedAt = new Date().toISOString();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("alerts")
    .update({
      status: parsed.data.resultado,
      enviado_em: parsed.data.resultado === "enviado" ? processedAt : null,
    })
    .eq("id", parsed.data.id)
    .select("id, canal")
    .single();

  if (error || !data) {
    return { ok: false, message: "Não foi possível simular o processamento do alerta." };
  }

  await recordAuditEvent({
    entidade: "alert",
    entidadeId: data.id,
    acao: "alerta_processamento_simulado",
    atorId: profile.id,
    detalhes: {
      simulacao: true,
      canal: data.canal,
      resultado: parsed.data.resultado,
      processado_em: processedAt,
    },
  });

  revalidatePath("/alertas");
  return {
    ok: true,
    message:
      parsed.data.resultado === "enviado"
        ? "Processamento simulado registrado como Enviado (nenhum disparo real realizado)."
        : "Processamento simulado registrado como Falhou (nenhum disparo real realizado).",
  };
}

export async function fetchAlertHistoryAction(
  alertId: string
): Promise<Array<AuditEvent & { ator_nome: string }>> {
  const profile = await getCurrentProfile();
  if (!profile || !canPerformAction(profile, "alerts:read")) return [];
  const parsedId = uuidParamSchema.safeParse(alertId);
  if (!parsedId.success) return [];
  return getAlertAuditHistory(parsedId.data);
}
