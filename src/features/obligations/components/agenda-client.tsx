"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import {
  createObligationAction,
  fetchObligationHistoryAction,
  generateMonthlyObligationsAction,
  previewMonthlyObligationsAction,
  registerObligationDeliveryAction,
  updateObligationAction,
  type GenerationPreviewData,
} from "@/features/obligations/actions";
import {
  formatDatePtBr,
  formatDateTimePtBr,
  OBLIGATION_STATUS_LABELS,
  OBLIGATION_TYPE_LABELS,
  TAX_REGIME_LABELS,
} from "@/lib/domain/obligations";
import type {
  DueFilter,
  ObligationHighlightsSummary,
  ObligationListItem,
  ObligationSort,
} from "@/services/obligations";
import type {
  AuditEvent,
  Company,
  ObligationStatus,
  ObligationType,
  Profile,
} from "@/types/database";

interface AgendaClientProps {
  items: ObligationListItem[];
  total: number;
  page: number;
  pageSize: number;
  competencias: string[];
  highlights: ObligationHighlightsSummary;
  companies: Array<Pick<Company, "id" | "razao_social" | "regime_tributario" | "responsavel_id" | "ativo">>;
  analysts: Array<Pick<Profile, "id" | "nome" | "papel">>;
  canWrite: boolean;
  canManageRules: boolean;
  initialFilters: {
    q: string;
    competencia: string;
    tipo: string;
    status: string;
    responsavel_id: string;
    vencimento: DueFilter;
    sort: ObligationSort;
  };
}

const TYPE_OPTIONS = Object.entries(OBLIGATION_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const STATUS_OPTIONS = Object.entries(OBLIGATION_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const DUE_OPTIONS = [
  { value: "atrasadas", label: "Atrasadas" },
  { value: "hoje", label: "Vencem hoje" },
  { value: "proximos_3_dias", label: "Vencem em até 3 dias" },
  { value: "proximos_7_dias", label: "Vencem em até 7 dias" },
];

const SORT_OPTIONS = [
  { value: "vencimento_asc", label: "Vencimento (mais próximo)" },
  { value: "vencimento_desc", label: "Vencimento (mais distante)" },
  { value: "empresa_asc", label: "Empresa (A–Z)" },
  { value: "status_asc", label: "Status" },
];

function getStatusBadgeTone(status: ObligationStatus) {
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

export function AgendaClient({
  items,
  total,
  page,
  pageSize,
  competencias,
  highlights,
  companies,
  analysts,
  canWrite,
  canManageRules,
  initialFilters,
}: AgendaClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = React.useState(initialFilters.q);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = React.useState(false);

  // Modal Criar / Editar
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ObligationListItem | null>(null);
  const [empresaId, setEmpresaId] = React.useState(companies[0]?.id ?? "");
  const [tipo, setTipo] = React.useState<ObligationType>("das");
  const [competencia, setCompetencia] = React.useState("12/2026");
  const [vencimento, setVencimento] = React.useState("2027-01-20");
  const [status, setStatus] = React.useState<ObligationStatus>("pendente");
  const [responsavelId, setResponsavelId] = React.useState(analysts[0]?.id ?? "");
  const [observacoes, setObservacoes] = React.useState("");

  // Modal Detalhes + Histórico
  const [detailItem, setDetailItem] = React.useState<ObligationListItem | null>(null);
  const [history, setHistory] = React.useState<Array<AuditEvent & { ator_nome: string }>>([]);
  const [loadingHistory, setLoadingHistory] = React.useState(false);

  // Modal Registrar Entrega
  const [deliveryItem, setDeliveryItem] = React.useState<ObligationListItem | null>(null);
  const [deliveryNotes, setDeliveryNotes] = React.useState("");

  // Modal Geração Mensal por Regime
  const [genOpen, setGenOpen] = React.useState(false);
  const [genCompetencia, setGenCompetencia] = React.useState("01/2027");
  const [genPreview, setGenPreview] = React.useState<GenerationPreviewData | null>(null);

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
    router.push(qs ? `/agenda?${qs}` : "/agenda");
  }

  function openCreateModal() {
    const firstCompany = companies[0];
    setEditing(null);
    setEmpresaId(firstCompany?.id ?? "");
    setTipo("das");
    setCompetencia("12/2026");
    setVencimento("2027-01-20");
    setStatus("pendente");
    setResponsavelId(firstCompany?.responsavel_id ?? analysts[0]?.id ?? "");
    setObservacoes("");
    setFeedback(null);
    setFormOpen(true);
  }

  function openEditModal(item: ObligationListItem) {
    setEditing(item);
    setEmpresaId(item.empresa_id);
    setTipo(item.tipo);
    setCompetencia(item.competencia);
    setVencimento(item.vencimento);
    setStatus(item.effective_status);
    setResponsavelId(item.responsavel_id);
    setObservacoes(item.observacoes ?? "");
    setFeedback(null);
    setFormOpen(true);
  }

  async function openDetailModal(item: ObligationListItem) {
    setDetailItem(item);
    setHistory([]);
    setLoadingHistory(true);
    const events = await fetchObligationHistoryAction(item.id);
    setHistory(events);
    setLoadingHistory(false);
  }

  function openDeliveryModal(item: ObligationListItem) {
    setDeliveryItem(item);
    setDeliveryNotes(item.observacoes ?? "");
  }

  async function handleSaveObligation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const result = editing
      ? await updateObligationAction({
          id: editing.id,
          vencimento,
          status,
          responsavel_id: responsavelId,
          observacoes,
        })
      : await createObligationAction({
          empresa_id: empresaId,
          tipo,
          competencia,
          vencimento,
          status,
          responsavel_id: responsavelId,
          observacoes,
        });

    setSubmitting(false);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.message });
      return;
    }

    setFormOpen(false);
    setFeedback({ type: "success", text: result.message });
    router.refresh();
  }

  async function handleConfirmDelivery(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deliveryItem) return;
    setSubmitting(true);
    const result = await registerObligationDeliveryAction({
      id: deliveryItem.id,
      observacoes: deliveryNotes,
    });
    setSubmitting(false);
    setDeliveryItem(null);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.message });
      return;
    }

    setFeedback({ type: "success", text: result.message });
    router.refresh();
  }

  async function handlePreviewGeneration() {
    setSubmitting(true);
    setGenPreview(null);
    const result = await previewMonthlyObligationsAction({ competencia: genCompetencia });
    setSubmitting(false);

    if (!result.ok || !result.data) {
      setFeedback({ type: "error", text: result.message });
      return;
    }

    setGenPreview(result.data);
  }

  async function handleConfirmGeneration() {
    setSubmitting(true);
    const result = await generateMonthlyObligationsAction({ competencia: genCompetencia });
    setSubmitting(false);
    setGenOpen(false);
    setGenPreview(null);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.message });
      return;
    }

    setFeedback({ type: "success", text: result.message });
    router.refresh();
  }

  const hasActiveFilters = Boolean(
    initialFilters.q ||
      initialFilters.competencia ||
      initialFilters.tipo ||
      initialFilters.status ||
      initialFilters.responsavel_id ||
      initialFilters.vencimento
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Agenda fiscal</h1>
          <p className="text-sm text-ink-secondary">
            Controle de obrigações por empresa, competência, vencimento e responsável.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageRules ? (
            <Link
              href="/configuracoes"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-surface-border bg-white px-3.5 text-sm font-medium text-ink-primary hover:bg-surface-subtle"
            >
              Regras por regime
            </Link>
          ) : null}
          {canWrite ? (
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setGenPreview(null);
                  setGenOpen(true);
                }}
              >
                <Sparkles className="h-4 w-4" />
                Gerar mês
              </Button>
              <Button type="button" onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Nova obrigação
              </Button>
            </>
          ) : null}
        </div>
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

      {/* Destaques visuais clicáveis */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => updateUrlParams({ vencimento: "atrasadas", status: null })}
          className="text-left"
        >
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Atrasadas</p>
                <p className="mt-1 text-2xl font-semibold text-red-600 tabular-nums">
                  {highlights.atrasadas}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => updateUrlParams({ vencimento: "hoje", status: null })}
          className="text-left"
        >
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Vencendo hoje</p>
                <p className="mt-1 text-2xl font-semibold text-amber-600 tabular-nums">
                  {highlights.venceHoje}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Clock className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => updateUrlParams({ vencimento: "proximos_3_dias", status: null })}
          className="text-left"
        >
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Vencendo em até 3 dias</p>
                <p className="mt-1 text-2xl font-semibold text-brand-700 tabular-nums">
                  {highlights.vence3Dias}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <CalendarClock className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => updateUrlParams({ status: "entregue", vencimento: null })}
          className="text-left"
        >
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Concluídas</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-600 tabular-nums">
                  {highlights.concluidas}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>
      </div>

      {/* Filtros combinados */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <form
            className="lg:col-span-2"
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
                placeholder="Buscar por empresa, CNPJ ou obrigação..."
                className="h-9 w-full rounded-lg border border-surface-border bg-white pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
          </form>

          <Select
            aria-label="Filtrar por competência"
            value={initialFilters.competencia}
            onChange={(e) => updateUrlParams({ competencia: e.target.value || null })}
            placeholderOption="Todas as competências"
            options={competencias.map((c) => ({ value: c, label: c }))}
          />

          <Select
            aria-label="Filtrar por tipo de obrigação"
            value={initialFilters.tipo}
            onChange={(e) => updateUrlParams({ tipo: e.target.value || null })}
            placeholderOption="Todos os tipos"
            options={TYPE_OPTIONS}
          />

          <Select
            aria-label="Filtrar por status"
            value={initialFilters.status}
            onChange={(e) => updateUrlParams({ status: e.target.value || null })}
            placeholderOption="Todos os status"
            options={STATUS_OPTIONS}
          />

          <Select
            aria-label="Filtrar por responsável"
            value={initialFilters.responsavel_id}
            onChange={(e) => updateUrlParams({ responsavel_id: e.target.value || null })}
            placeholderOption="Todos os responsáveis"
            options={analysts.map((a) => ({ value: a.id, label: a.nome }))}
          />

          <Select
            aria-label="Filtrar por vencimento"
            value={initialFilters.vencimento}
            onChange={(e) => updateUrlParams({ vencimento: e.target.value || null })}
            placeholderOption="Qualquer vencimento"
            options={DUE_OPTIONS}
          />

          <Select
            aria-label="Ordenação"
            value={initialFilters.sort}
            onChange={(e) => updateUrlParams({ sort: e.target.value })}
            options={SORT_OPTIONS}
          />
        </div>

        {hasActiveFilters ? (
          <div className="mt-3 flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                router.push("/agenda");
              }}
            >
              Limpar filtros
            </Button>
          </div>
        ) : null}
      </Card>

      {/* Tabela */}
      {items.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" />}
          title="Nenhuma obrigação encontrada"
          description="Ajuste os filtros aplicados ou cadastre novas obrigações para a competência desejada."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-canvas text-xs font-medium uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">Obrigação</th>
                  <th className="px-4 py-3">Competência</th>
                  <th className="px-4 py-3">Vencimento</th>
                  <th className="px-4 py-3">Responsável</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Entrega</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-canvas/60">
                    <td className="px-4 py-3">
                      <Link
                        href={`/empresas/${item.empresa_id}`}
                        className="font-medium text-ink-primary hover:text-brand-700 hover:underline"
                      >
                        {item.empresa_nome}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-ink-secondary">
                      {OBLIGATION_TYPE_LABELS[item.tipo]}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-ink-secondary">
                      {item.competencia}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span
                        className={
                          item.highlight === "atrasada"
                            ? "font-semibold text-red-600"
                            : item.highlight === "vence_hoje"
                              ? "font-semibold text-amber-700"
                              : "text-ink-secondary"
                        }
                      >
                        {formatDatePtBr(item.vencimento)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{item.responsavel_nome}</td>
                    <td className="px-4 py-3">
                      <Badge tone={getStatusBadgeTone(item.effective_status)} dot>
                        {OBLIGATION_STATUS_LABELS[item.effective_status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-xs text-ink-muted">
                      {formatDateTimePtBr(item.entregue_em)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetailModal(item)}
                          aria-label={`Ver detalhes de ${OBLIGATION_TYPE_LABELS[item.tipo]} - ${item.empresa_nome}`}
                          className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {canWrite ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              aria-label={`Editar obrigação ${OBLIGATION_TYPE_LABELS[item.tipo]}`}
                              className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            {item.effective_status !== "entregue" ? (
                              <button
                                type="button"
                                onClick={() => openDeliveryModal(item)}
                                aria-label={`Registrar entrega de ${OBLIGATION_TYPE_LABELS[item.tipo]}`}
                                className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                            ) : null}
                          </>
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

      {/* Modal Criar / Editar Obrigação */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Editar obrigação fiscal" : "Nova obrigação fiscal"}
      >
        <form onSubmit={handleSaveObligation} className="space-y-4">
          {!editing ? (
            <>
              <Select
                label="Empresa"
                value={empresaId}
                onChange={(e) => {
                  const id = e.target.value;
                  setEmpresaId(id);
                  const found = companies.find((c) => c.id === id);
                  if (found) setResponsavelId(found.responsavel_id);
                }}
                options={companies.map((c) => ({ value: c.id, label: c.razao_social }))}
                required
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Tipo de obrigação"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as ObligationType)}
                  options={TYPE_OPTIONS}
                  required
                />
                <Input
                  label="Competência (MM/AAAA)"
                  placeholder="12/2026"
                  value={competencia}
                  onChange={(e) => setCompetencia(e.target.value)}
                  required
                />
              </div>
            </>
          ) : (
            <div className="rounded-lg bg-surface-canvas px-3.5 py-2.5 text-sm">
              <p className="font-medium text-ink-primary">{editing.empresa_nome}</p>
              <p className="text-xs text-ink-secondary">
                {OBLIGATION_TYPE_LABELS[editing.tipo]} • Competência {editing.competencia}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              type="date"
              label="Vencimento"
              value={vencimento}
              onChange={(e) => setVencimento(e.target.value)}
              required
            />
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ObligationStatus)}
              options={STATUS_OPTIONS}
              required
            />
          </div>

          <Select
            label="Responsável"
            value={responsavelId}
            onChange={(e) => setResponsavelId(e.target.value)}
            options={analysts.map((a) => ({ value: a.id, label: a.nome }))}
            required
          />

          <div className="space-y-1.5">
            <label htmlFor="obs-input" className="block text-sm font-medium text-ink-primary">
              Observações
            </label>
            <textarea
              id="obs-input"
              rows={3}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Anotações operacionais, recibos ou pendências..."
              className="w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={submitting}>
              {editing ? "Salvar alterações" : "Criar obrigação"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Detalhes + Histórico */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title="Detalhes da obrigação"
        size="lg"
      >
        {detailItem ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 rounded-lg bg-surface-canvas p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-ink-muted">Empresa</p>
                <p className="font-medium text-ink-primary">{detailItem.empresa_nome}</p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Obrigação / Competência</p>
                <p className="font-medium text-ink-primary">
                  {OBLIGATION_TYPE_LABELS[detailItem.tipo]} ({detailItem.competencia})
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Vencimento</p>
                <p className="font-medium tabular-nums text-ink-primary">
                  {formatDatePtBr(detailItem.vencimento)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Status atual</p>
                <Badge tone={getStatusBadgeTone(detailItem.effective_status)} dot>
                  {OBLIGATION_STATUS_LABELS[detailItem.effective_status]}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Responsável</p>
                <p className="font-medium text-ink-primary">{detailItem.responsavel_nome}</p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Entregue em</p>
                <p className="font-medium tabular-nums text-ink-primary">
                  {formatDateTimePtBr(detailItem.entregue_em)}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Observações
              </h3>
              <p className="mt-1 text-sm text-ink-secondary">
                {detailItem.observacoes || "Nenhuma observação registrada."}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Histórico de alterações
              </h3>
              {loadingHistory ? (
                <p className="mt-2 text-xs text-ink-muted">Carregando histórico...</p>
              ) : history.length === 0 ? (
                <p className="mt-2 text-xs text-ink-muted">
                  Nenhum evento de auditoria registrado ainda para esta obrigação.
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

      {/* Modal Registrar Entrega */}
      <Modal
        open={Boolean(deliveryItem)}
        onClose={() => setDeliveryItem(null)}
        title="Registrar entrega da obrigação"
        description="A data/hora atual e o responsável pela operação serão gravados no histórico."
      >
        {deliveryItem ? (
          <form onSubmit={handleConfirmDelivery} className="space-y-4">
            <div className="rounded-lg bg-surface-canvas px-3.5 py-2.5 text-sm">
              <p className="font-medium text-ink-primary">{deliveryItem.empresa_nome}</p>
              <p className="text-xs text-ink-secondary">
                {OBLIGATION_TYPE_LABELS[deliveryItem.tipo]} • Competência{" "}
                {deliveryItem.competencia} • Vencimento {formatDatePtBr(deliveryItem.vencimento)}
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="delivery-notes" className="block text-sm font-medium text-ink-primary">
                Observações da entrega (opcional)
              </label>
              <textarea
                id="delivery-notes"
                rows={3}
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="Ex.: Protocolo conferido e recibo arquivado."
                className="w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDeliveryItem(null)}
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button type="submit" loading={submitting}>
                Confirmar entrega
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Modal Geração Automática do Mês */}
      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title="Gerar obrigações do mês"
        description="Geração baseada nas regras configuráveis demonstrativas da tabela obligation_rules."
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            As regras cadastradas neste ambiente são exemplos configuráveis para demonstração e
            não substituem o calendário fiscal oficial.
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label="Competência alvo (MM/AAAA)"
                placeholder="01/2027"
                value={genCompetencia}
                onChange={(e) => {
                  setGenCompetencia(e.target.value);
                  setGenPreview(null);
                }}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={handlePreviewGeneration}
              loading={submitting && !genPreview}
            >
              Simular prévia
            </Button>
          </div>

          {genPreview ? (
            <div className="space-y-3 rounded-lg border border-surface-border bg-surface-canvas p-4 text-sm">
              <p className="font-semibold text-ink-primary">
                Prévia para competência {genPreview.competencia}
              </p>
              <ul className="space-y-1 text-xs text-ink-secondary">
                <li>
                  • Novas obrigações a gerar:{" "}
                  <strong className="text-ink-primary tabular-nums">
                    {genPreview.toCreateCount}
                  </strong>
                </li>
                <li>
                  • Duplicidades evitadas (já existentes):{" "}
                  <strong className="text-ink-primary tabular-nums">
                    {genPreview.skippedDuplicates}
                  </strong>
                </li>
                <li>
                  • Empresas ativas sem regras cadastradas:{" "}
                  <strong className="text-ink-primary tabular-nums">
                    {genPreview.companiesWithoutRules.length}
                  </strong>
                </li>
              </ul>

              {genPreview.companiesWithoutRules.length > 0 ? (
                <div className="rounded-md border border-amber-200 bg-white p-2.5 text-xs text-amber-900">
                  <p className="font-medium">Empresas sem regra ativa para seu regime:</p>
                  <ul className="mt-1 list-disc pl-4">
                    {genPreview.companiesWithoutRules.map((c) => (
                      <li key={c.id}>
                        {c.razao_social} ({TAX_REGIME_LABELS[c.regime_tributario]})
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 pt-2">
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
                  onClick={handleConfirmGeneration}
                  loading={submitting}
                  disabled={genPreview.toCreateCount === 0}
                >
                  Confirmar geração ({genPreview.toCreateCount})
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
