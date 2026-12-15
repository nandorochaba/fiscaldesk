"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  ShieldAlert,
  Target,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EvolutionAreaChart, StatusDonutChart } from "@/components/ui/charts";
import { Select } from "@/components/ui/select";
import {
  formatDatePtBr,
  OBLIGATION_STATUS_LABELS,
  OBLIGATION_TYPE_LABELS,
} from "@/lib/domain/obligations";
import type { DashboardData } from "@/services/dashboard";
import type { Company, ObligationStatus, Profile } from "@/types/database";

interface DashboardClientProps {
  data: DashboardData;
  analysts: Array<Pick<Profile, "id" | "nome" | "papel">>;
  companies: Array<Pick<Company, "id" | "razao_social">>;
  accessRestricted?: boolean;
  initialFilters: {
    competencia: string;
    responsavel_id: string;
    empresa_id: string;
  };
}

function getStatusTone(status: ObligationStatus) {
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

export function DashboardClient({
  data,
  analysts,
  companies,
  accessRestricted = false,
  initialFilters,
}: DashboardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function updateFilter(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (!value) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    const qs = params.toString();
    router.push(qs ? `/?${qs}` : "/");
  }

  const { kpis } = data;
  const deliveredShare =
    kpis.totalObligations > 0
      ? Math.round((kpis.deliveredCount / kpis.totalObligations) * 100)
      : 0;

  const hasFilters = Boolean(
    initialFilters.competencia || initialFilters.responsavel_id || initialFilters.empresa_id
  );

  const maxAnalystTotal = Math.max(1, ...data.analystWorkload.map((a) => a.total));
  const maxOverdue = Math.max(1, ...data.topOverdueCompanies.map((c) => c.atrasadas));

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Filtros gerenciais */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Visão geral</h1>
          <p className="text-sm text-ink-secondary">
            Acompanhe a operação fiscal do escritório.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:w-auto">
          <Select
            aria-label="Filtrar por competência"
            value={initialFilters.competencia}
            onChange={(e) => updateFilter("competencia", e.target.value)}
            placeholderOption="Todas as competências"
            options={data.competencias.map((c) => ({ value: c, label: `Competência ${c}` }))}
          />
          <Select
            aria-label="Filtrar por analista"
            value={initialFilters.responsavel_id}
            onChange={(e) => updateFilter("responsavel_id", e.target.value)}
            placeholderOption="Todos os analistas"
            options={analysts.map((a) => ({ value: a.id, label: a.nome }))}
          />
          <Select
            aria-label="Filtrar por empresa"
            value={initialFilters.empresa_id}
            onChange={(e) => updateFilter("empresa_id", e.target.value)}
            placeholderOption="Todas as empresas"
            options={companies.map((c) => ({ value: c.id, label: c.razao_social }))}
          />
        </div>
      </div>

      {accessRestricted ? (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          Seu perfil atual não tem permissão para acessar a área solicitada.
        </div>
      ) : null}

      {hasFilters ? (
        <div className="flex items-center justify-between rounded-lg border border-brand-200 bg-brand-50/60 px-4 py-2 text-xs text-brand-900">
          <span>Indicadores e gráficos recalculados conforme os filtros selecionados.</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => router.push("/")}
          >
            Limpar filtros
          </Button>
        </div>
      ) : null}

      {/* 6 Indicadores principais acionáveis */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Link href={initialFilters.competencia ? `/agenda?competencia=${encodeURIComponent(initialFilters.competencia)}` : "/agenda"}>
          <Card className="h-full transition-shadow hover:shadow-card-hover">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-ink-secondary">Obrigações no período</p>
                  <p className="mt-2 text-3xl font-semibold text-ink-primary tabular-nums">
                    {kpis.totalObligations}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Total de registros no escopo filtrado.
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <FileCheck2 className="h-5 w-5" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/agenda?status=entregue">
          <Card className="h-full transition-shadow hover:shadow-card-hover">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-ink-secondary">Obrigações entregues</p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-semibold text-ink-primary tabular-nums">
                      {kpis.deliveredCount}
                    </span>
                    <Badge tone="success">{deliveredShare}%</Badge>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${deliveredShare}%` }}
                    />
                  </div>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/agenda?status=entregue">
          <Card className="h-full transition-shadow hover:shadow-card-hover">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-ink-secondary">Entregas no prazo</p>
                  <p className="mt-2 text-3xl font-semibold text-brand-700 tabular-nums">
                    {kpis.onTimeDeliveryRate === null ? "—" : `${kpis.onTimeDeliveryRate}%`}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted tabular-nums">
                    {kpis.deliveredCount > 0
                      ? `${kpis.deliveredOnTimeCount} de ${kpis.deliveredCount} entregues até o vencimento.`
                      : "Sem obrigações entregues no período."}
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Target className="h-5 w-5" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/agenda?vencimento=atrasadas">
          <Card className="h-full transition-shadow hover:shadow-card-hover">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-ink-secondary">Atrasadas</p>
                  <p className="mt-2 text-3xl font-semibold text-red-600 tabular-nums">
                    {kpis.overdueCount}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Não entregues após a data de vencimento.
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600">
                  <AlertCircle className="h-5 w-5" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/agenda?vencimento=proximos_7_dias">
          <Card className="h-full transition-shadow hover:shadow-card-hover">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-ink-secondary">Vencem nos próximos 7 dias</p>
                  <p className="mt-2 text-3xl font-semibold text-amber-600 tabular-nums">
                    {kpis.dueNext7DaysCount}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Obrigações abertas com vencimento em até 7 dias.
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <Clock className="h-5 w-5" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/certificados">
          <Card className="h-full transition-shadow hover:shadow-card-hover">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-ink-secondary">
                    Certificados vencendo (30d)
                  </p>
                  <p className="mt-2 text-3xl font-semibold text-ink-primary tabular-nums">
                    {kpis.certificatesExpiring30DaysCount}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted tabular-nums">
                    {kpis.certificatesExpiredCount > 0
                      ? `+ ${kpis.certificatesExpiredCount} já vencido(s) exigindo renovação.`
                      : "Nenhum certificado vencido no escopo."}
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                  <ShieldAlert className="h-5 w-5" />
                </span>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Linha 1 de gráficos: Evolução + Distribuição por status */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>Evolução das obrigações por competência</CardTitle>
            <CardDescription>
              Clique em uma competência abaixo para abrir o recorte na Agenda Fiscal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EvolutionAreaChart data={data.evolution} />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Distribuição por status</CardTitle>
            <CardDescription>Status efetivo considerando data atual e entregas.</CardDescription>
          </CardHeader>
          <CardContent>
            <StatusDonutChart data={data.statusDistribution} total={kpis.totalObligations} />
          </CardContent>
        </Card>
      </div>

      {/* Linha 2 de gráficos: Carga por analista + Empresas com mais atrasos + Regime tributário */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Carga operacional por analista</CardTitle>
            <CardDescription>Total de obrigações e pendências sob cada responsável.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.analystWorkload.length === 0 ? (
              <p className="text-sm text-ink-muted">Sem dados no período.</p>
            ) : (
              data.analystWorkload.map((item) => (
                <Link
                  key={item.responsavel_id}
                  href={`/agenda?responsavel_id=${item.responsavel_id}`}
                  className="block rounded-lg p-2 transition-colors hover:bg-surface-canvas"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-primary">{item.responsavel_nome}</span>
                    <span className="tabular-nums text-ink-secondary">
                      {item.total} total •{" "}
                      <span className="text-red-600">{item.atrasadas} atras.</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand-700"
                      style={{ width: `${Math.round((item.total / maxAnalystTotal) * 100)}%` }}
                    />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Empresas com maior quantidade de atrasos</CardTitle>
            <CardDescription>Priorize contato com clientes e cobrança de documentos.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.topOverdueCompanies.length === 0 ? (
              <p className="text-sm text-emerald-700">
                Nenhuma empresa com obrigações em atraso neste recorte.
              </p>
            ) : (
              data.topOverdueCompanies.map((item) => (
                <Link
                  key={item.empresa_id}
                  href={`/empresas/${item.empresa_id}`}
                  className="block rounded-lg p-2 transition-colors hover:bg-surface-canvas"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-ink-primary">
                      {item.empresa_nome}
                    </span>
                    <span className="shrink-0 font-semibold text-red-600 tabular-nums">
                      {item.atrasadas} atraso(s)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-red-50">
                    <div
                      className="h-full rounded-full bg-red-600"
                      style={{ width: `${Math.round((item.atrasadas / maxOverdue) * 100)}%` }}
                    />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Distribuição por regime tributário</CardTitle>
            <CardDescription>Composição da carteira ativa e inativa no escopo.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.regimeDistribution.map((item) => (
              <Link
                key={item.regime}
                href={`/empresas?regime=${item.regime}`}
                className="block rounded-lg p-2 transition-colors hover:bg-surface-canvas"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink-primary">{item.label}</span>
                  <span className="tabular-nums text-ink-secondary">
                    {item.count} ({item.percentage}%)
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-brand-500"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Linha 3: Obrigações que exigem atenção + Certificados próximos do vencimento */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between border-b border-surface-border px-5 py-4">
            <h2 className="text-base font-semibold text-ink-primary">
              Obrigações que exigem atenção
            </h2>
            <Link
              href="/agenda"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
            >
              Ver todas <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-canvas text-xs font-medium text-ink-muted">
                  <th className="px-4 py-2.5">Empresa</th>
                  <th className="px-4 py-2.5">Obrigação</th>
                  <th className="px-4 py-2.5">Competência</th>
                  <th className="px-4 py-2.5">Vencimento</th>
                  <th className="px-4 py-2.5">Responsável</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {data.attentionObligations.map((ob) => (
                  <tr key={ob.id} className="hover:bg-surface-canvas/60">
                    <td className="px-4 py-3 font-medium text-ink-primary">
                      <Link href={`/empresas/${ob.empresa_id}`} className="hover:text-brand-700 hover:underline">
                        {ob.empresa_nome}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">
                      {OBLIGATION_TYPE_LABELS[ob.tipo]}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-ink-secondary">{ob.competencia}</td>
                    <td className="px-4 py-3 tabular-nums text-ink-secondary">
                      {formatDatePtBr(ob.vencimento)}
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{ob.responsavel_nome}</td>
                    <td className="px-4 py-3">
                      <Badge tone={getStatusTone(ob.effective_status)} dot>
                        {OBLIGATION_STATUS_LABELS[ob.effective_status]}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {data.attentionObligations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-muted">
                      Nenhuma obrigação pendente ou atrasada neste recorte.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-surface-border px-5 py-4">
            <h2 className="text-base font-semibold text-ink-primary">
              Certificados próximos do vencimento
            </h2>
            <Link
              href="/certificados"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
            >
              Ver todos <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <CardContent className="divide-y divide-surface-border p-0">
            {data.expiringCertificates.map((cert) => (
              <Link
                key={cert.id}
                href={`/empresas/${cert.empresa_id}`}
                className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-canvas/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink-primary">
                    {cert.empresa_nome}
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    Tipo {cert.tipo.toUpperCase()} • Validade: {formatDatePtBr(cert.validade)}
                  </p>
                </div>
                <Badge
                  tone={
                    cert.days_remaining < 0
                      ? "danger"
                      : cert.days_remaining <= 15
                        ? "warning"
                        : "info"
                  }
                  className="shrink-0 tabular-nums"
                >
                  {cert.days_remaining < 0
                    ? `Vencido há ${Math.abs(cert.days_remaining)}d`
                    : `${cert.days_remaining} dias`}
                </Badge>
              </Link>
            ))}
            {data.expiringCertificates.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-muted">
                Nenhum certificado vencido ou vencendo nos próximos 45 dias.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
