import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  await requireAuthenticatedProfile("settings");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Configurações</h1>
        <p className="text-sm text-ink-secondary">
          Parâmetros administrativos e regras configuráveis de geração de obrigações.
        </p>
      </div>
      <EmptyState
        icon={<Settings className="h-5 w-5" />}
        title="Painel de regras planejado para a Fase 2"
        description="A gestão visual das regras demonstrativas por regime tributário (obligation_rules) será habilitada junto à Agenda Fiscal."
      />
    </div>
  );
}
