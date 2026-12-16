"use server";

import { revalidatePath } from "next/cache";
import { canPerformAction } from "@/lib/auth/permissions";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidParamSchema } from "@/schemas/common";
import {
  createCertificateSchema,
  updateCertificateSchema,
} from "@/schemas/certificate";
import { recordAuditEvent } from "@/services/audit";
import { getCertificateAuditHistory } from "@/services/certificates";
import type { AuditEvent } from "@/types/database";

export interface CertificateActionResult {
  ok: boolean;
  message: string;
}

export async function createCertificateAction(
  rawInput: unknown
): Promise<CertificateActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sessão expirada." };

  if (!canPerformAction(profile, "certificates:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode cadastrar certificados."
        : "Você não tem permissão para cadastrar certificados digitais.",
    };
  }

  const parsed = createCertificateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados inválidos para o certificado.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("certificates")
    .insert(parsed.data)
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, message: "Não foi possível cadastrar o certificado digital." };
  }

  await recordAuditEvent({
    entidade: "certificate",
    entidadeId: data.id,
    acao: "certificado_cadastrado",
    atorId: profile.id,
    detalhes: {
      tipo: parsed.data.tipo,
      titular: parsed.data.titular,
      validade: parsed.data.validade,
    },
  });

  revalidatePath("/certificados");
  revalidatePath(`/empresas/${parsed.data.empresa_id}`);
  revalidatePath("/");
  return { ok: true, message: "Certificado digital cadastrado com sucesso." };
}

export async function updateCertificateAction(
  rawInput: unknown
): Promise<CertificateActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, message: "Sessão expirada." };

  if (!canPerformAction(profile, "certificates:write")) {
    return {
      ok: false,
      message: profile.is_demo
        ? "A conta demonstrativa não pode editar certificados."
        : "Você não tem permissão para editar certificados digitais.",
    };
  }

  const parsed = updateCertificateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados inválidos para atualização.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: updated, error } = await supabase
    .from("certificates")
    .update({
      empresa_id: parsed.data.empresa_id,
      tipo: parsed.data.tipo,
      titular: parsed.data.titular,
      validade: parsed.data.validade,
    })
    .eq("id", parsed.data.id)
    .select("id")
    .single();

  if (error || !updated) {
    return { ok: false, message: "Não foi possível atualizar o certificado digital." };
  }

  await recordAuditEvent({
    entidade: "certificate",
    entidadeId: parsed.data.id,
    acao: "certificado_atualizado",
    atorId: profile.id,
    detalhes: {
      tipo: parsed.data.tipo,
      titular: parsed.data.titular,
      validade: parsed.data.validade,
    },
  });

  revalidatePath("/certificados");
  revalidatePath(`/empresas/${parsed.data.empresa_id}`);
  revalidatePath("/");
  return { ok: true, message: "Certificado digital atualizado com sucesso." };
}

export async function fetchCertificateHistoryAction(
  certificateId: string
): Promise<Array<AuditEvent & { ator_nome: string }>> {
  const profile = await getCurrentProfile();
  if (!profile) return [];
  const parsedId = uuidParamSchema.safeParse(certificateId);
  if (!parsedId.success) return [];
  return getCertificateAuditHistory(parsedId.data);
}
