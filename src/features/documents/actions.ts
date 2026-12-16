"use server";

import { revalidatePath } from "next/cache";
import { canPerformAction } from "@/lib/auth/permissions";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidParamSchema } from "@/schemas/common";
import {
  classifyDocumentSchema,
  createDocumentSchema,
  markDocumentLaunchedSchema,
} from "@/schemas/document";
import { recordAuditEvent } from "@/services/audit";
import { getDocumentAuditHistory } from "@/services/documents";
import type { AuditEvent } from "@/types/database";

export interface DocumentActionResult {
  ok: boolean;
  message: string;
}

export async function createDocumentAction(rawInput: unknown): Promise<DocumentActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sessão expirada." };

  if (!canPerformAction(profile, "documents:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode registrar documentos."
        : "Você não tem permissão para registrar documentos.",
    };
  }

  const parsed = createDocumentSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados inválidos para registro do documento.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("documents")
    .insert({
      empresa_id: parsed.data.empresa_id,
      nome: parsed.data.nome,
      tipo: parsed.data.tipo,
      origem: parsed.data.origem,
      status: "recebido",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, message: "Não foi possível registrar o documento recebido." };
  }

  await recordAuditEvent({
    entidade: "document",
    entidadeId: data.id,
    acao: "documento_recebido",
    atorId: profile.id,
    detalhes: {
      nome: parsed.data.nome,
      tipo: parsed.data.tipo,
      origem: parsed.data.origem,
    },
  });

  revalidatePath("/documentos");
  revalidatePath(`/empresas/${parsed.data.empresa_id}`);
  return { ok: true, message: "Documento registrado na caixa de entrada." };
}

export async function classifyDocumentAction(rawInput: unknown): Promise<DocumentActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sessão expirada." };

  if (!canPerformAction(profile, "documents:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode classificar documentos."
        : "Você não tem permissão para classificar documentos.",
    };
  }

  const parsed = classifyDocumentSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Selecione um tipo válido para classificação.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("documents")
    .update({
      tipo: parsed.data.tipo,
      status: "classificado",
    })
    .eq("id", parsed.data.id)
    .select("id, empresa_id, nome")
    .single();

  if (error || !data) {
    return { ok: false, message: "Não foi possível classificar o documento." };
  }

  await recordAuditEvent({
    entidade: "document",
    entidadeId: data.id,
    acao: "documento_classificado",
    atorId: profile.id,
    detalhes: {
      nome: data.nome,
      tipo_confirmado: parsed.data.tipo,
    },
  });

  revalidatePath("/documentos");
  revalidatePath(`/empresas/${data.empresa_id}`);
  return { ok: true, message: "Classificação confirmada com sucesso." };
}

export async function markDocumentLaunchedAction(
  rawInput: unknown
): Promise<DocumentActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sessão expirada." };

  if (!canPerformAction(profile, "documents:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode marcar documentos como lançados."
        : "Você não tem permissão para lançar documentos.",
    };
  }

  const parsed = markDocumentLaunchedSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: "Identificador de documento inválido." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("documents")
    .update({ status: "lancado" })
    .eq("id", parsed.data.id)
    .select("id, empresa_id, nome")
    .single();

  if (error || !data) {
    return { ok: false, message: "Não foi possível marcar o documento como lançado." };
  }

  await recordAuditEvent({
    entidade: "document",
    entidadeId: data.id,
    acao: "documento_lancado",
    atorId: profile.id,
    detalhes: { nome: data.nome },
  });

  revalidatePath("/documentos");
  revalidatePath(`/empresas/${data.empresa_id}`);
  return { ok: true, message: "Documento marcado como lançado." };
}

export async function fetchDocumentHistoryAction(
  documentId: string
): Promise<Array<AuditEvent & { ator_nome: string }>> {
  const profile = await getCurrentProfile();
  if (!profile) return [];
  const parsedId = uuidParamSchema.safeParse(documentId);
  if (!parsedId.success) return [];
  return getDocumentAuditHistory(parsedId.data);
}
