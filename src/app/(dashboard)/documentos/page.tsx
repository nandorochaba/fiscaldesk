import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Documentos" };

export default async function DocumentosPage() {
  await requireAuthenticatedProfile("documents");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Documentos</h1>
        <p className="text-sm text-ink-secondary">
          Caixa de entrada documental e fluxo de classificação e lançamento.
        </p>
      </div>
      <EmptyState
        icon={<FileText className="h-5 w-5" />}
        title="Módulo planejado para a Fase 4"
        description="A caixa de entrada de documentos com classificação assistida e controle de etapas será disponibilizada na Fase 4."
      />
    </div>
  );
}
