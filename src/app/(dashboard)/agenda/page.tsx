import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Agenda fiscal" };

export default async function AgendaPage() {
  await requireAuthenticatedProfile("agenda");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Agenda fiscal</h1>
        <p className="text-sm text-ink-secondary">
          Controle de obrigações fiscais por competência, vencimento e responsável.
        </p>
      </div>
      <EmptyState
        icon={<CalendarDays className="h-5 w-5" />}
        title="Módulo planejado para a Fase 2"
        description="A listagem completa com filtros combinados, registro de entrega e geração automática por regime tributário será disponibilizada na próxima fase."
      />
    </div>
  );
}
