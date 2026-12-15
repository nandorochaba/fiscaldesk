"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  Eye,
  Mail,
  MessageSquare,
  Play,
  Search,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import {
  fetchAlertHistoryAction,
  generateAlertsByRulesAction,
  previewAlertsGenerationAction,
  simulateAlertProcessingAction,
  type AlertGenerationSummary,
} from "@/features/alerts/actions";
import {
  ALERT_CATEGORY_LABELS,
  ALERT_CHANNEL_LABELS,
  ALERT_STATUS_LABELS,
} from "@/lib/domain/alerts";
import { formatDateTimePtBr } from "@/lib/domain/obligations";
import type { AlertListItem, AlertSummaryCounts } from "@/services/alerts";
import type { AlertStatus, AuditEvent, Company } from "@/types/database";

interface AlertsClientProps {
  items: AlertListItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: AlertSummaryCounts;
  companies: Array<Pick<Company, "id" | "razao_social">>;
  canWrite: boolean;
  initialFilters: {
    q: string;
    empresa_id: string;
    canal: string;
    status: string;
  };
}

function getStatusTone(status: AlertStatus) {
  switch (status) {
    case "enviado":
      return "success" as const;
    case "falhou":
      return "danger" as const;
    case "agendado":
    default:
      return "warning" as const;
  }
}

export function AlertsClient({
  items,
  total,
  page,
  pageSize,
  summary,
  companies,
  canWrite,
  initialFilters,
}: AlertsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = React.useState(initialFilters.q);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = React.useState(false);

  // Modal Prévia estilo WhatsApp / E-mail + Histórico
  const [previewItem, setPreviewItem] = React.useState<AlertListItem | null>(null);
  const [history, setHistory] = React.useState<Array<AuditEvent & { ator_nome: string }>>([]);
  const [loadingHistory, setLoadingHistory] = React.useState(false);

  // Modal Simular Processamento
  const [simulateItem, setSimulateItem] = React.useState<AlertListItem | null>(null);

  // Modal Gerar Alertas por Regras
  const [genOpen, setGenOpen] = React.useState(false);
  const [genPreview, setGenPreview] = React.useState<AlertGenerationSummary | null>(null);

  function updateUrlParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (!value) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }
    if (!("page" in updates)) {
      params.delete("page");
    }
    const qs = params.toString();
    router.push(qs ? `/alertas?${qs}` : "/alertas");
  }

  async function openPreviewModal(item: AlertListItem) {
    setPreviewItem(item);
    setHistory([]);
    setLoadingHistory(true);
    const events = await fetchAlertHistoryAction(item.id);
    setHistory(events);
    setLoadingHistory(false);
  }

  async function openGenerateModal() {
    setGenOpen(true);
    setGenPreview(null);
    setSubmitting(true);
    const res = await previewAlertsGenerationAction();
    setSubmitting(false);
    if (!res.ok || !res.data) {
      setFeedback({ type: "error", text: res.message });
      setGenOpen(false);
      return;
    }
    setGenPreview(res.data);
  }

  async function handleConfirmGenerate() {
    setSubmitting(true);
    const res = await generateAlertsByRulesAction();
    setSubmitting(false);
    setGenOpen(false);
    setGenPreview(null);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }
    setFeedback({ type: "success", text: res.message });
    router.refresh();
  }

  async function handleSimulate(resultado: "enviado" | "falhou") {
    if (!simulateItem) return;
    setSubmitting(true);
    const res = await simulateAlertProcessingAction({
      id: simulateItem.id,
      resultado,
    });
    setSubmitting(false);
    setSimulateItem(null);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }
    setFeedback({ type: "success", text: res.message });
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Alertas</h1>
          <p className="text-sm text-ink-secondary">
            Geração por regras operacionais, prévia de mensagens e simulação controlada de envio.
          </p>
        </div>
        {canWrite ? (
          <Button type="button" onClick={openGenerateModal}>
            <Sparkles className="h-4 w-4" />
            Gerar alertas por regras
          </Button>
        ) : null}
      </div>

      {/* Aviso explícito de simulação */}
      <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p>
          <strong>Ambiente de simulação demonstrativa:</strong> este módulo gera alertas a partir
          das regras reais do banco e permite simular o processamento (enviado ou falhou), mas{" "}
          <strong>nenhuma mensagem real é enviada</strong> por WhatsApp ou e-mail.
        </p>
      </div>

      {feedback ? (
        <div
          role="status"
          className={
            feedback.type === "success"
              ? "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
              : "rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
          }
        >
          {feedback.text}
        </div>
      ) : null}

      {/* Cartões resumo */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button type="button" onClick={() => updateUrlParams({ status: "agendado" })} className="text-left">
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Agendados</p>
                <p className="mt-1 text-2xl font-semibold text-amber-600 tabular-nums">
                  {summary.agendados}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Clock className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>

        <button type="button" onClick={() => updateUrlParams({ status: "enviado" })} className="text-left">
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Enviados (simulados)</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-600 tabular-nums">
                  {summary.enviados}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>

        <button type="button" onClick={() => updateUrlParams({ status: "falhou" })} className="text-left">
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Falhas (simuladas)</p>
                <p className="mt-1 text-2xl font-semibold text-red-600 tabular-nums">
                  {summary.falhas}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <XCircle className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>
      </div>

      {/* Filtros */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateUrlParams({ q: search.trim() || null });
            }}
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por empresa ou mensagem..."
                className="h-9 w-full rounded-lg border border-surface-border bg-white pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
          </form>

          <Select
            aria-label="Filtrar por empresa"
            value={initialFilters.empresa_id}
            onChange={(e) => updateUrlParams({ empresa_id: e.target.value || null })}
            placeholderOption="Todas as empresas"
            options={companies.map((c) => ({ value: c.id, label: c.razao_social }))}
          />

          <Select
            aria-label="Filtrar por canal"
            value={initialFilters.canal}
            onChange={(e) => updateUrlParams({ canal: e.target.value || null })}
            placeholderOption="Todos os canais"
            options={[
              { value: "whatsapp", label: "WhatsApp (simulado)" },
              { value: "email", label: "E-mail (simulado)" },
            ]}
          />

          <Select
            aria-label="Filtrar por status"
            value={initialFilters.status}
            onChange={(e) => updateUrlParams({ status: e.target.value || null })}
            placeholderOption="Todos os status"
            options={[
              { value: "agendado", label: "Agendado" },
              { value: "enviado", label: "Enviado (simulado)" },
              { value: "falhou", label: "Falhou (simulado)" },
            ]}
          />
        </div>
      </Card>

      {/* Tabela */}
      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="Nenhum alerta encontrado"
          description="Use o botão acima para avaliar as regras atuais e gerar alertas demonstrativos sem duplicidades."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-canvas text-xs font-medium uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Canal</th>
                  <th className="px-4 py-3">Mensagem</th>
                  <th className="px-4 py-3">Programado</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Processado em</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {items.map((alert) => (
                  <tr key={alert.id} className="hover:bg-surface-canvas/60">
                    <td className="px-4 py-3 font-medium text-ink-primary">
                      <Link
                        href={`/empresas/${alert.empresa_id}`}
                        className="hover:text-brand-700 hover:underline"
                      >
                        {alert.empresa_nome}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="brand">{ALERT_CATEGORY_LABELS[alert.categoria]}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        {alert.canal === "whatsapp" ? (
                          <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Mail className="h-3.5 w-3.5 text-brand-700" />
                        )}
                        {ALERT_CHANNEL_LABELS[alert.canal]}
                      </span>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-xs text-ink-secondary">
                      <p className="line-clamp-2">{alert.mensagem}</p>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-ink-muted">
                      {formatDateTimePtBr(alert.agendado_para)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={getStatusTone(alert.status)} dot>
                        {ALERT_STATUS_LABELS[alert.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-ink-muted">
                      {formatDateTimePtBr(alert.enviado_em)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openPreviewModal(alert)}
                          aria-label={`Ver prévia do alerta para ${alert.empresa_nome}`}
                          className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {canWrite ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setSimulateItem(alert)}
                          >
                            <Play className="h-3 w-3" />
                            Simular
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={(nextPage) => updateUrlParams({ page: String(nextPage) })}
          />
        </Card>
      )}

      {/* Modal Prévia estilo WhatsApp / E-mail + Histórico */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title="Prévia da mensagem e histórico"
        description="Simulação visual — nenhuma integração externa real é acionada."
        size="lg"
      >
        {previewItem ? (
          <div className="space-y-5">
            {previewItem.canal === "whatsapp" ? (
              <div className="rounded-xl border border-emerald-200 bg-[#EFEAE2] p-4">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">
                    FiscalDesk • {previewItem.empresa_nome}
                  </span>
                  <Badge tone="warning">Prévia WhatsApp (Simulação)</Badge>
                </div>
                <div className="ml-auto max-w-md rounded-xl rounded-tr-none bg-[#D9FDD3] px-3.5 py-2.5 text-sm text-slate-900 shadow-sm">
                  <p>{previewItem.mensagem}</p>
                  <div className="mt-1.5 flex items-center justify-end gap-1 text-[11px] text-slate-500 tabular-nums">
                    <span>{formatDateTimePtBr(previewItem.agendado_para)}</span>
                    <CheckCheck className="h-3.5 w-3.5 text-sky-600" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-surface-border bg-surface-canvas p-4">
                <div className="mb-2 flex items-center justify-between border-b border-surface-border pb-2 text-xs">
                  <span className="font-semibold text-ink-primary">
                    Assunto: {ALERT_CATEGORY_LABELS[previewItem.categoria]} —{" "}
                    {previewItem.empresa_nome}
                  </span>
                  <Badge tone="warning">Prévia E-mail (Simulação)</Badge>
                </div>
                <p className="text-sm text-ink-secondary">{previewItem.mensagem}</p>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Histórico de processamento
              </h3>
              {loadingHistory ? (
                <p className="mt-2 text-xs text-ink-muted">Carregando histórico...</p>
              ) : history.length === 0 ? (
                <p className="mt-2 text-xs text-ink-muted">
                  Nenhum evento de auditoria registrado ainda para este alerta.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-surface-border rounded-lg border border-surface-border">
                  {history.map((ev) => (
                    <li key={ev.id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <div>
                        <span className="font-medium text-ink-primary">{ev.acao}</span>
                        <span className="text-ink-muted"> — {ev.ator_nome}</span>
                      </div>
                      <span className="tabular-nums text-ink-muted">
                        {formatDateTimePtBr(ev.criado_em)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Modal Simular Processamento */}
      <Modal
        open={Boolean(simulateItem)}
        onClose={() => setSimulateItem(null)}
        title="Simular processamento de alerta"
        description="Esta operação apenas atualiza o status no banco e grava a trilha de auditoria. Nenhum envio real ocorre."
      >
        {simulateItem ? (
          <div className="space-y-4">
            <div className="rounded-lg bg-surface-canvas p-3 text-sm">
              <p className="font-medium text-ink-primary">{simulateItem.empresa_nome}</p>
              <p className="mt-1 text-xs text-ink-secondary">{simulateItem.mensagem}</p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setSimulateItem(null)}
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => handleSimulate("falhou")}
                loading={submitting}
              >
                Simular falha
              </Button>
              <Button
                type="button"
                onClick={() => handleSimulate("enviado")}
                loading={submitting}
              >
                Simular envio concluído
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Modal Gerar Alertas por Regras */}
      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title="Gerar alertas demonstrativos por regras"
        description="Avalia obrigações vencendo/atrasadas, certificados próximos do vencimento, documentos pendentes e guias prontas."
      >
        {submitting && !genPreview ? (
          <p className="py-4 text-sm text-ink-secondary">Analisando condições atuais no banco...</p>
        ) : genPreview ? (
          <div className="space-y-4">
            <ul className="space-y-1.5 rounded-lg bg-surface-canvas p-4 text-sm text-ink-secondary">
              <li>
                • Novos alertas a agendar:{" "}
                <strong className="text-ink-primary tabular-nums">
                  {genPreview.createdCount}
                </strong>
              </li>
              <li>
                • Duplicidades evitadas (já existentes):{" "}
                <strong className="text-ink-primary tabular-nums">
                  {genPreview.skippedDuplicates}
                </strong>
              </li>
            </ul>
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setGenOpen(false)}
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={handleConfirmGenerate}
                loading={submitting}
                disabled={genPreview.createdCount === 0}
              >
                Confirmar geração ({genPreview.createdCount})
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
