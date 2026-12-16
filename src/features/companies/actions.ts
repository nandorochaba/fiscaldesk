"use server";

import { revalidatePath } from "next/cache";
import { canPerformAction } from "@/lib/auth/permissions";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  companySchema,
  toggleCompanyStatusSchema,
  updateCompanySchema,
} from "@/schemas/company";
import { recordAuditEvent } from "@/services/audit";

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

export async function createCompanyAction(rawInput: unknown): Promise<ActionResult<{ id: string }>> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sessão expirada. Faça login novamente." };
  }
  if (!canPerformAction(profile, "companies:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode cadastrar ou alterar empresas."
        : "Você não tem permissão para cadastrar empresas.",
    };
  }

  const parsed = companySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados inválidos para cadastro da empresa.",
    };
  }

  // Analistas só podem cadastrar empresas sob sua própria responsabilidade
  const responsavelId =
    profile.papel === "analista" ? profile.id : parsed.data.responsavel_id;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("companies")
    .insert({
      razao_social: parsed.data.razao_social,
      cnpj: parsed.data.cnpj,
      regime_tributario: parsed.data.regime_tributario,
      segmento: parsed.data.segmento,
      responsavel_id: responsavelId,
      ativo: parsed.data.ativo,
    })
    .select("id")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return { ok: false, message: "Já existe uma empresa cadastrada com este CNPJ." };
    }
    return { ok: false, message: "Não foi possível cadastrar a empresa. Tente novamente." };
  }

  await recordAuditEvent({
    entidade: "company",
    entidadeId: data.id,
    acao: "empresa_criada",
    atorId: profile.id,
    detalhes: {
      razao_social: parsed.data.razao_social,
      regime_tributario: parsed.data.regime_tributario,
    },
  });

  revalidatePath("/empresas");
  revalidatePath("/");
  return { ok: true, message: "Empresa cadastrada com sucesso.", data: { id: data.id } };
}

export async function updateCompanyAction(rawInput: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sessão expirada. Faça login novamente." };
  }
  if (!canPerformAction(profile, "companies:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode alterar empresas."
        : "Você não tem permissão para editar empresas.",
    };
  }

  const parsed = updateCompanySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados inválidos para atualização.",
    };
  }

  const responsavelId =
    profile.papel === "analista" ? profile.id : parsed.data.responsavel_id;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("companies")
    .update({
      razao_social: parsed.data.razao_social,
      cnpj: parsed.data.cnpj,
      regime_tributario: parsed.data.regime_tributario,
      segmento: parsed.data.segmento,
      responsavel_id: responsavelId,
      ativo: parsed.data.ativo,
    })
    .eq("id", parsed.data.id)
    .select("id")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return { ok: false, message: "Já existe outra empresa com este CNPJ." };
    }
    return { ok: false, message: "Não foi possível atualizar a empresa." };
  }

  await recordAuditEvent({
    entidade: "company",
    entidadeId: parsed.data.id,
    acao: "empresa_atualizada",
    atorId: profile.id,
    detalhes: {
      razao_social: parsed.data.razao_social,
      regime_tributario: parsed.data.regime_tributario,
      ativo: parsed.data.ativo,
    },
  });

  revalidatePath("/empresas");
  revalidatePath(`/empresas/${parsed.data.id}`);
  revalidatePath("/agenda");
  return { ok: true, message: "Dados da empresa atualizados com sucesso." };
}

export async function toggleCompanyStatusAction(rawInput: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return { ok: false, message: "Sessão expirada. Faça login novamente." };
  }
  if (!canPerformAction(profile, "companies:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode ativar ou desativar empresas."
        : "Você não tem permissão para alterar o status da empresa.",
    };
  }

  const parsed = toggleCompanyStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: "Parâmetros inválidos para alteração de status." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("companies")
    .update({ ativo: parsed.data.ativo })
    .eq("id", parsed.data.id)
    .select("id, razao_social")
    .single();

  if (error || !data) {
    return { ok: false, message: "Não foi possível alterar o status da empresa." };
  }

  await recordAuditEvent({
    entidade: "company",
    entidadeId: parsed.data.id,
    acao: parsed.data.ativo ? "empresa_ativada" : "empresa_desativada",
    atorId: profile.id,
    detalhes: { razao_social: data.razao_social, ativo: parsed.data.ativo },
  });

  revalidatePath("/empresas");
  revalidatePath(`/empresas/${parsed.data.id}`);
  return {
    ok: true,
    message: parsed.data.ativo
      ? "Empresa ativada com sucesso."
      : "Empresa desativada com sucesso.",
  };
}
