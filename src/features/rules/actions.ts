"use server";

import { revalidatePath } from "next/cache";
import { canPerformAction } from "@/lib/auth/permissions";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  obligationRuleSchema,
  updateObligationRuleSchema,
} from "@/schemas/obligation-rule";
import { recordAuditEvent } from "@/services/audit";

export interface RuleActionResult {
  ok: boolean;
  message: string;
}

export async function createObligationRuleAction(rawInput: unknown): Promise<RuleActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sessão expirada." };
  }
  if (!canPerformAction(profile, "rules:manage")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode alterar regras de geração."
        : "Somente administradores podem configurar regras de geração.",
    };
  }

  const parsed = obligationRuleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados inválidos para a regra.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("obligation_rules")
    .insert(parsed.data)
    .select("id")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return {
        ok: false,
        message: "Já existe uma regra cadastrada para este regime e tipo de obrigação.",
      };
    }
    return { ok: false, message: "Não foi possível salvar a regra." };
  }

  await recordAuditEvent({
    entidade: "obligation_rule",
    entidadeId: data.id,
    acao: "regra_criada",
    atorId: profile.id,
    detalhes: parsed.data,
  });

  revalidatePath("/configuracoes");
  return { ok: true, message: "Regra configurável cadastrada com sucesso." };
}

export async function updateObligationRuleAction(rawInput: unknown): Promise<RuleActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sessão expirada." };
  }
  if (!canPerformAction(profile, "rules:manage")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode alterar regras de geração."
        : "Somente administradores podem editar regras de geração.",
    };
  }

  const parsed = updateObligationRuleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados inválidos para atualização da regra.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: updated, error } = await supabase
    .from("obligation_rules")
    .update({
      regime_tributario: parsed.data.regime_tributario,
      tipo_obrigacao: parsed.data.tipo_obrigacao,
      dia_vencimento: parsed.data.dia_vencimento,
      ativo: parsed.data.ativo,
      descricao: parsed.data.descricao,
    })
    .eq("id", parsed.data.id)
    .select("id")
    .single();

  if (error || !updated) {
    if (error?.code === "23505") {
      return {
        ok: false,
        message: "Já existe outra regra para este regime e tipo de obrigação.",
      };
    }
    return { ok: false, message: "Não foi possível atualizar a regra." };
  }

  await recordAuditEvent({
    entidade: "obligation_rule",
    entidadeId: parsed.data.id,
    acao: "regra_atualizada",
    atorId: profile.id,
    detalhes: {
      dia_vencimento: parsed.data.dia_vencimento,
      ativo: parsed.data.ativo,
    },
  });

  revalidatePath("/configuracoes");
  return { ok: true, message: "Regra atualizada com sucesso." };
}
