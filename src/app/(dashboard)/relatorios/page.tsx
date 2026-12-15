import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Relatórios" };

export default async function RelatoriosPage() {
  await requireAuthenticatedProfile("reports");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Relatórios</h1>
        <p className="text-sm text-ink-secondary">
          Indicadores gerenciais e exportação CSV respeitando o escopo do usuário.
        </p>
      </div>
      <EmptyState
        icon={<BarChart3 className="h-5 w-5" />}
        title="Módulo planejado para a Fase 3"
        description="Os relatórios operacionais de obrigações, atrasos, empresas, analistas e certificados com exportação CSV serão disponibilizados na Fase 3."
      />
    </div>
  );
}
