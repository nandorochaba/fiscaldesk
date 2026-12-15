"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BarChart3, Download } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { ReportTableData, ReportType } from "@/services/reports";
import type { Company, Profile } from "@/types/database";

interface ReportsClientProps {
  report: ReportTableData;
  competencias: string[];
  analysts: Array<Pick<Profile, "id" | "nome">>;
  companies: Array<Pick<Company, "id" | "razao_social">>;
  initialFilters: {
    tipo: ReportType;
    competencia: string;
    responsavel_id: string;
    empresa_id: string;
  };
}

const REPORT_TABS: Array<{ key: ReportType; label: string }> = [
  { key: "obrigacoes", label: "Obrigações" },
  { key: "atrasos", label: "Atrasos" },
  { key: "empresas", label: "Por empresa" },
  { key: "analistas", label: "Por analista" },
  { key: "certificados", label: "Certificados" },
];

export function ReportsClient({
  report,
  competencias,
  analysts,
  companies,
  initialFilters,
}: ReportsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (!value) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    const qs = params.toString();
    router.push(qs ? `/relatorios?${qs}` : "/relatorios");
  }

  const exportParams = new URLSearchParams();
  exportParams.set("tipo", initialFilters.tipo);
  if (initialFilters.competencia) exportParams.set("competencia", initialFilters.competencia);
  if (initialFilters.responsavel_id)
    exportParams.set("responsavel_id", initialFilters.responsavel_id);
  if (initialFilters.empresa_id) exportParams.set("empresa_id", initialFilters.empresa_id);

  const exportUrl = `/api/relatorios/export?${exportParams.toString()}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Relatórios</h1>
          <p className="text-sm text-ink-secondary">
            Consulte dados consolidados e exporte planilhas CSV respeitando as permissões do seu
            perfil.
          </p>
        </div>

        <a
          href={exportUrl}
          download
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
        >
          <Download className="h-4 w-4" />
          Exportar CSV ({report.rows.length})
        </a>
      </div>

      {/* Abas dos 5 relatórios */}
      <div className="border-b border-surface-border">
        <div role="tablist" aria-label="Tipos de relatório" className="flex flex-wrap gap-1">
          {REPORT_TABS.map((tab) => {
            const active = initialFilters.tipo === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => updateParam("tipo", tab.key)}
                className={cn(
                  "border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "border-brand-700 text-brand-700"
                    : "border-transparent text-ink-secondary hover:border-slate-300 hover:text-ink-primary"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filtros */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {initialFilters.tipo !== "certificados" ? (
            <Select
              aria-label="Filtrar por competência"
              value={initialFilters.competencia}
              onChange={(e) => updateParam("competencia", e.target.value)}
              placeholderOption="Todas as competências"
              options={competencias.map((c) => ({ value: c, label: c }))}
            />
          ) : null}

          <Select
            aria-label="Filtrar por analista"
            value={initialFilters.responsavel_id}
            onChange={(e) => updateParam("responsavel_id", e.target.value)}
            placeholderOption="Todos os analistas"
            options={analysts.map((a) => ({ value: a.id, label: a.nome }))}
          />

          <Select
            aria-label="Filtrar por empresa"
            value={initialFilters.empresa_id}
            onChange={(e) => updateParam("empresa_id", e.target.value)}
            placeholderOption="Todas as empresas"
            options={companies.map((c) => ({ value: c.id, label: c.razao_social }))}
          />
        </div>
      </Card>

      {/* Prévia tabular */}
      {report.rows.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="Nenhum registro neste relatório"
          description="Ajuste os filtros aplicados para visualizar e exportar os dados."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>{report.title}</CardTitle>
            <CardDescription>
              {report.description} ({report.rows.length} linha(s) prontas para exportação CSV)
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-y border-surface-border bg-surface-canvas text-xs font-medium uppercase tracking-wide text-ink-muted">
                    {report.headers.map((header) => (
                      <th key={header} className="px-4 py-3">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {report.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-surface-canvas/60">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={cn(
                            "px-4 py-3 tabular-nums",
                            cIdx === 0 ? "font-medium text-ink-primary" : "text-ink-secondary"
                          )}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
