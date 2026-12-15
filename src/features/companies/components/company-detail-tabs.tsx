"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, FileText, History, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  formatDatePtBr,
  formatDateTimePtBr,
  OBLIGATION_STATUS_LABELS,
  OBLIGATION_TYPE_LABELS,
  resolveEffectiveObligationStatus,
  TAX_REGIME_LABELS,
} from "@/lib/domain/obligations";
import { cn } from "@/lib/utils";
import type { CompanyDetailData } from "@/services/companies";
import type { ObligationStatus } from "@/types/database";

type TabKey = "obligations" | "certificates" | "documents" | "audit";

function statusTone(status: ObligationStatus) {
  switch (status) {
    case "entregue":
      return "success" as const;
    case "atrasada":
      return "danger" as const;
    case "em_andamento":
      return "info" as const;
    case "pendente":
    default:
      return "warning" as const;
  }
}

export function CompanyDetailTabs({ detail }: { detail: CompanyDetailData }) {
  const [activeTab, setActiveTab] = React.useState<TabKey>("obligations");
  const { company, obligations, certificates, documents, auditEvents } = detail;

  const tabs: Array<{ key: TabKey; label: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    { key: "obligations", label: "Obrigações", count: obligations.length, icon: CalendarDays },
    { key: "certificates", label: "Certificados", count: certificates.length, icon: ShieldCheck },
    { key: "documents", label: "Documentos", count: documents.length, icon: FileText },
    { key: "audit", label: "Histórico", count: auditEvents.length, icon: History },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/empresas"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-brand-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para empresas
        </Link>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
              {company.razao_social}
            </h1>
            <p className="text-sm text-ink-secondary">
              CNPJ demonstrativo: <span className="font-mono">{company.cnpj}</span> •{" "}
              {company.segmento}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">{TAX_REGIME_LABELS[company.regime_tributario]}</Badge>
            <Badge tone={company.ativo ? "success" : "neutral"} dot>
              {company.ativo ? "Ativa" : "Inativa"}
            </Badge>
          </div>
        </div>
      </div>

      {/* Resumo cadastral */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-ink-muted">Analista responsável</p>
            <p className="mt-1 text-sm font-semibold text-ink-primary">
              {company.responsavel_nome}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-ink-muted">Obrigações registradas</p>
            <p className="mt-1 text-sm font-semibold text-ink-primary tabular-nums">
              {obligations.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-ink-muted">Cadastrada em</p>
            <p className="mt-1 text-sm font-semibold text-ink-primary tabular-nums">
              {formatDatePtBr(company.criado_em)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Navegação em abas */}
      <div className="border-b border-surface-border">
        <div role="tablist" aria-label="Abas da empresa" className="flex flex-wrap gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                  selected
                    ? "border-brand-700 text-brand-700"
                    : "border-transparent text-ink-secondary hover:border-slate-300 hover:text-ink-primary"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs tabular-nums text-ink-secondary">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Conteúdo das abas */}
      {activeTab === "obligations" ? (
        obligations.length === 0 ? (
          <EmptyState
            icon={<CalendarDays className="h-5 w-5" />}
            title="Nenhuma obrigação vinculada"
            description="Esta empresa ainda não possui obrigações fiscais registradas."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-canvas text-xs font-medium uppercase tracking-wide text-ink-muted">
                    <th className="px-4 py-3">Obrigação</th>
                    <th className="px-4 py-3">Competência</th>
                    <th className="px-4 py-3">Vencimento</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Entrega</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {obligations.map((ob) => {
                    const effective = resolveEffectiveObligationStatus(ob);
                    return (
                      <tr key={ob.id}>
                        <td className="px-4 py-3 font-medium text-ink-primary">
                          {OBLIGATION_TYPE_LABELS[ob.tipo]}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-ink-secondary">
                          {ob.competencia}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-ink-secondary">
                          {formatDatePtBr(ob.vencimento)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={statusTone(effective)} dot>
                            {OBLIGATION_STATUS_LABELS[effective]}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-ink-secondary">
                          {formatDateTimePtBr(ob.entregue_em)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : null}

      {activeTab === "certificates" ? (
        certificates.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title="Nenhum certificado registrado"
            description="Os certificados digitais A1 e A3 vinculados aparecerão aqui."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-canvas text-xs font-medium uppercase tracking-wide text-ink-muted">
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Titular</th>
                    <th className="px-4 py-3">Validade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {certificates.map((cert) => (
                    <tr key={cert.id}>
                      <td className="px-4 py-3 font-medium uppercase text-ink-primary">
                        {cert.tipo}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">{cert.titular}</td>
                      <td className="px-4 py-3 tabular-nums text-ink-secondary">
                        {formatDatePtBr(cert.validade)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : null}

      {activeTab === "documents" ? (
        documents.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="Nenhum documento recebido"
            description="Os documentos fiscais recebidos desta empresa serão listados nesta aba."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-canvas text-xs font-medium uppercase tracking-wide text-ink-muted">
                    <th className="px-4 py-3">Arquivo</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Origem</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {documents.map((doc) => (
                    <tr key={doc.id}>
                      <td className="px-4 py-3 font-medium text-ink-primary">{doc.nome}</td>
                      <td className="px-4 py-3 capitalize text-ink-secondary">{doc.tipo}</td>
                      <td className="px-4 py-3 capitalize text-ink-secondary">{doc.origem}</td>
                      <td className="px-4 py-3">
                        <Badge tone="neutral">{doc.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : null}

      {activeTab === "audit" ? (
        auditEvents.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title="Sem registros de auditoria"
            description="Alterações cadastrais e mudanças de status ficam registradas nesta trilha."
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Histórico de alterações</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-surface-border">
              {auditEvents.map((ev) => (
                <div key={ev.id} className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-medium text-ink-primary">{ev.acao}</p>
                    <p className="text-xs text-ink-muted">Por {ev.ator_nome}</p>
                  </div>
                  <span className="text-xs tabular-nums text-ink-muted">
                    {formatDateTimePtBr(ev.criado_em)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )
      ) : null}
    </div>
  );
}
