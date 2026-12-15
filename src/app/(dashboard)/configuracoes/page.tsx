import type { Metadata } from "next";
import { RulesClient } from "@/features/rules/components/rules-client";
import { canPerformAction } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { listObligationRules } from "@/services/obligation-rules";

export const metadata: Metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  const profile = await requireAuthenticatedProfile("settings");
  const rules = await listObligationRules();

  return (
    <RulesClient
      rules={rules}
      canManage={canPerformAction(profile, "rules:manage")}
    />
  );
}
