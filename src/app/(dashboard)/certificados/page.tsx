import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Certificados digitais" };

export default async function CertificadosPage() {
  await requireAuthenticatedProfile("certificates");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
          Certificados digitais
        </h1>
        <p className="text-sm text-ink-secondary">
          Acompanhamento de validade de certificados A1 e A3 das empresas.
        </p>
      </div>
      <EmptyState
        icon={<ShieldCheck className="h-5 w-5" />}
        title="Módulo planejado para a Fase 4"
        description="O controle completo de certificados digitais com status calculado por data de validade será disponibilizado na Fase 4."
      />
    </div>
  );
}
