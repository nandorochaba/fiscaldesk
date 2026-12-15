import type { Metadata } from "next";
import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Empresas" };

export default async function EmpresasPage() {
  await requireAuthenticatedProfile("companies");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Empresas</h1>
        <p className="text-sm text-ink-secondary">
          Carteira de empresas atendidas, regime tributário e analista responsável.
        </p>
      </div>
      <EmptyState
        icon={<Building2 className="h-5 w-5" />}
        title="Módulo planejado para a Fase 2"
        description="O cadastro, edição, ativação/desativação e visão detalhada por abas das empresas será disponibilizado na próxima fase."
      />
    </div>
  );
}
