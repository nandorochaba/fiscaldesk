import type { Metadata } from "next";
import { Bell } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Alertas" };

export default async function AlertasPage() {
  await requireAuthenticatedProfile("alerts");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Alertas</h1>
        <p className="text-sm text-ink-secondary">
          Regras de notificação operacional e simulação controlada de envios.
        </p>
      </div>
      <EmptyState
        icon={<Bell className="h-5 w-5" />}
        title="Módulo planejado para a Fase 5"
        description="A geração de alertas por regra, prévia de mensagens e simulação de processamento será disponibilizada na Fase 5."
      />
    </div>
  );
}
