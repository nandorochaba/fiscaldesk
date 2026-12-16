"use server";

import { revalidatePath } from "next/cache";
import { canPerformAction } from "@/lib/auth/permissions";
import { getCurrentProfile } from "@/lib/auth/session";
import {
  buildObligationGenerationPlan,
  resolveEffectiveObligationStatus,
} from "@/lib/domain/obligations";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidParamSchema } from "@/schemas/common";
import {
  createObligationSchema,
  generateObligationsSchema,
  registerDeliverySchema,
  updateObligationSchema,
} from "@/schemas/obligation";
import { recordAuditEvent } from "@/services/audit";
import { getObligationAuditHistory } from "@/services/obligations";
import type { AuditEvent, Company, ObligationRule, TaxRegime } from "@/types/database";

export interface ObligationActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

export async function createObligationAction(
  rawInput: unknown
): Promise<ObligationActionResult<{ id: string }>> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sessão expirada. Faça login novamente." };
  }
  if (!canPerformAction(profile, "obligations:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode criar obrigações."
        : "Você não tem permissão para criar obrigações.",
    };
  }

  const parsed = createObligationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados inválidos para criação da obrigação.",
    };
  }

  const isEntregue = parsed.data.status === "entregue";
  const entregueEm = isEntregue ? new Date().toISOString() : null;
  const effectiveStatus = resolveEffectiveObligationStatus({
    status: parsed.data.status,
    vencimento: parsed.data.vencimento,
    entregue_em: entregueEm,
  });

  const responsavelId =
    profile.papel === "analista" ? profile.id : parsed.data.responsavel_id;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("obligations")
    .insert({
      empresa_id: parsed.data.empresa_id,
      tipo: parsed.data.tipo,
      competencia: parsed.data.competencia,
      vencimento: parsed.data.vencimento,
      status: effectiveStatus,
      responsavel_id: responsavelId,
      entregue_em: entregueEm,
      observacoes: parsed.data.observacoes || null,
    })
    .select("id")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return {
        ok: false,
        message: "Já existe uma obrigação desse tipo para a empresa nesta competência.",
      };
    }
    return { ok: false, message: "Não foi possível criar a obrigação." };
  }

  await recordAuditEvent({
    entidade: "obligation",
    entidadeId: data.id,
    acao: "obrigacao_criada",
    atorId: profile.id,
    detalhes: {
      tipo: parsed.data.tipo,
      competencia: parsed.data.competencia,
      vencimento: parsed.data.vencimento,
      status: effectiveStatus,
    },
  });

  revalidatePath("/agenda");
  revalidatePath(`/empresas/${parsed.data.empresa_id}`);
  revalidatePath("/");
  return { ok: true, message: "Obrigação criada com sucesso.", data: { id: data.id } };
}

export async function updateObligationAction(
  rawInput: unknown
): Promise<ObligationActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sessão expirada. Faça login novamente." };
  }
  if (!canPerformAction(profile, "obligations:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode editar obrigações."
        : "Você não tem permissão para editar obrigações.",
    };
  }

  const parsed = updateObligationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados inválidos para edição.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from("obligations")
    .select("id, empresa_id, status, entregue_em")
    .eq("id", parsed.data.id)
    .single();

  if (!existing) {
    return { ok: false, message: "Obrigação não encontrada ou fora do seu escopo." };
  }

  const nextEntregueEm =
    parsed.data.status === "entregue"
      ? existing.entregue_em ?? new Date().toISOString()
      : null;

  const effectiveStatus = resolveEffectiveObligationStatus({
    status: parsed.data.status,
    vencimento: parsed.data.vencimento,
    entregue_em: nextEntregueEm,
  });

  const responsavelId =
    profile.papel === "analista" ? profile.id : parsed.data.responsavel_id;

  const { data: updated, error } = await supabase
    .from("obligations")
    .update({
      vencimento: parsed.data.vencimento,
      status: effectiveStatus,
      responsavel_id: responsavelId,
      entregue_em: nextEntregueEm,
      observacoes: parsed.data.observacoes || null,
    })
    .eq("id", parsed.data.id)
    .select("id")
    .single();

  if (error || !updated) {
    return { ok: false, message: "Não foi possível atualizar a obrigação." };
  }

  await recordAuditEvent({
    entidade: "obligation",
    entidadeId: parsed.data.id,
    acao: "obrigacao_atualizada",
    atorId: profile.id,
    detalhes: {
      status_anterior: existing.status,
      status_novo: effectiveStatus,
      vencimento: parsed.data.vencimento,
    },
  });

  revalidatePath("/agenda");
  revalidatePath(`/empresas/${existing.empresa_id}`);
  revalidatePath("/");
  return { ok: true, message: "Obrigação atualizada com sucesso." };
}

export async function registerObligationDeliveryAction(
  rawInput: unknown
): Promise<ObligationActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sessão expirada. Faça login novamente." };
  }
  if (!canPerformAction(profile, "obligations:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode registrar entregas."
        : "Você não tem permissão para registrar entregas.",
    };
  }

  const parsed = registerDeliverySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: "Dados inválidos para registro de entrega." };
  }

  const supabase = await createSupabaseServerClient();
  const entregueEm = new Date().toISOString();

  const { data: updated, error } = await supabase
    .from("obligations")
    .update({
      status: "entregue",
      entregue_em: entregueEm,
      ...(parsed.data.observacoes !== undefined
        ? { observacoes: parsed.data.observacoes || null }
        : {}),
    })
    .eq("id", parsed.data.id)
    .select("id, empresa_id, tipo, competencia")
    .single();

  if (error || !updated) {
    return { ok: false, message: "Não foi possível registrar a entrega da obrigação." };
  }

  await recordAuditEvent({
    entidade: "obligation",
    entidadeId: updated.id,
    acao: "entrega_registrada",
    atorId: profile.id,
    detalhes: {
      tipo: updated.tipo,
      competencia: updated.competencia,
      entregue_em: entregueEm,
      responsavel_entrega: profile.nome,
    },
  });

  revalidatePath("/agenda");
  revalidatePath(`/empresas/${updated.empresa_id}`);
  revalidatePath("/");
  return { ok: true, message: "Entrega registrada com sucesso." };
}

export async function fetchObligationHistoryAction(
  obligationId: string
): Promise<Array<AuditEvent & { ator_nome: string }>> {
  const profile = await getCurrentProfile();
  if (!profile) return [];
  const parsedId = uuidParamSchema.safeParse(obligationId);
  if (!parsedId.success) return [];
  return getObligationAuditHistory(parsedId.data);
}

export interface GenerationPreviewData {
  competencia: string;
  toCreateCount: number;
  skippedDuplicates: number;
  companiesWithoutRules: Array<{ id: string; razao_social: string; regime_tributario: TaxRegime }>;
}

export async function previewMonthlyObligationsAction(
  rawInput: unknown
): Promise<ObligationActionResult<GenerationPreviewData>> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sessão expirada." };
  }
  if (!canPerformAction(profile, "obligations:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode gerar obrigações em lote."
        : "Você não tem permissão para gerar obrigações.",
    };
  }

  const parsed = generateObligationsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Competência inválida.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const [companiesRes, rulesRes, existingRes] = await Promise.all([
    supabase
      .from("companies")
      .select("id, razao_social, regime_tributario, responsavel_id, ativo")
      .eq("ativo", true),
    supabase
      .from("obligation_rules")
      .select("regime_tributario, tipo_obrigacao, dia_vencimento, ativo")
      .eq("ativo", true),
    supabase
      .from("obligations")
      .select("empresa_id, competencia, tipo")
      .eq("competencia", parsed.data.competencia),
  ]);

  const existingKeys = new Set<string>(
    (existingRes.data ?? []).map((row) => `${row.empresa_id}::${row.competencia}::${row.tipo}`)
  );

  const plan = buildObligationGenerationPlan({
    competencia: parsed.data.competencia,
    companies: (companiesRes.data ?? []) as Array<
      Pick<Company, "id" | "razao_social" | "regime_tributario" | "responsavel_id" | "ativo">
    >,
    rules: (rulesRes.data ?? []) as Array<
      Pick<ObligationRule, "regime_tributario" | "tipo_obrigacao" | "dia_vencimento" | "ativo">
    >,
    existingKeys,
  });

  return {
    ok: true,
    message: "Prévia calculada com base nas regras configuráveis ativas.",
    data: {
      competencia: parsed.data.competencia,
      toCreateCount: plan.toCreate.length,
      skippedDuplicates: plan.skippedDuplicates,
      companiesWithoutRules: plan.companiesWithoutRules,
    },
  };
}

export async function generateMonthlyObligationsAction(
  rawInput: unknown
): Promise<ObligationActionResult<GenerationPreviewData>> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sessão expirada." };
  }
  if (!canPerformAction(profile, "obligations:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode gerar obrigações em lote."
        : "Você não tem permissão para gerar obrigações.",
    };
  }

  const parsed = generateObligationsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Competência inválida.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const [companiesRes, rulesRes, existingRes] = await Promise.all([
    supabase
      .from("companies")
      .select("id, razao_social, regime_tributario, responsavel_id, ativo")
      .eq("ativo", true),
    supabase
      .from("obligation_rules")
      .select("regime_tributario, tipo_obrigacao, dia_vencimento, ativo")
      .eq("ativo", true),
    supabase
      .from("obligations")
      .select("empresa_id, competencia, tipo")
      .eq("competencia", parsed.data.competencia),
  ]);

  const existingKeys = new Set<string>(
    (existingRes.data ?? []).map((row) => `${row.empresa_id}::${row.competencia}::${row.tipo}`)
  );

  const plan = buildObligationGenerationPlan({
    competencia: parsed.data.competencia,
    companies: (companiesRes.data ?? []) as Array<
      Pick<Company, "id" | "razao_social" | "regime_tributario" | "responsavel_id" | "ativo">
    >,
    rules: (rulesRes.data ?? []) as Array<
      Pick<ObligationRule, "regime_tributario" | "tipo_obrigacao" | "dia_vencimento" | "ativo">
    >,
    existingKeys,
  });

  if (plan.toCreate.length > 0) {
    const { error } = await supabase.from("obligations").insert(plan.toCreate);
    if (error) {
      return {
        ok: false,
        message: "Erro ao gravar as obrigações geradas. Nenhuma duplicidade foi inserida.",
      };
    }

    await recordAuditEvent({
      entidade: "obligation_batch",
      entidadeId: profile.id,
      acao: "geracao_mensal_executada",
      atorId: profile.id,
      detalhes: {
        competencia: parsed.data.competencia,
        criadas: plan.toCreate.length,
        ignoradas_duplicadas: plan.skippedDuplicates,
        empresas_sem_regra: plan.companiesWithoutRules.length,
      },
    });
  }

  revalidatePath("/agenda");
  revalidatePath("/");

  return {
    ok: true,
    message:
      plan.toCreate.length > 0
        ? `${plan.toCreate.length} obrigação(ões) gerada(s) para ${parsed.data.competencia}.`
        : `Nenhuma nova obrigação necessária para ${parsed.data.competencia} (${plan.skippedDuplicates} já existentes).`,
    data: {
      competencia: parsed.data.competencia,
      toCreateCount: plan.toCreate.length,
      skippedDuplicates: plan.skippedDuplicates,
      companiesWithoutRules: plan.companiesWithoutRules,
    },
  };
}
