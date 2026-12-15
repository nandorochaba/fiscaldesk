"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  FileCheck,
  FileText,
  Inbox,
  Plus,
  Search,
  Sparkles,
  Tag,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import {
  classifyDocumentAction,
  createDocumentAction,
  fetchDocumentHistoryAction,
  markDocumentLaunchedAction,
} from "@/features/documents/actions";
import {
  DOCUMENT_ORIGIN_LABELS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  suggestDocumentTypeFromFilename,
} from "@/lib/domain/documents";
import { formatDateTimePtBr } from "@/lib/domain/obligations";
import type { DocumentListItem, DocumentSummaryCounts } from "@/services/documents";
import type {
  AuditEvent,
  Company,
  DocumentOrigin,
  DocumentStatus,
  DocumentType,
} from "@/types/database";

interface DocumentsClientProps {
  items: DocumentListItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: DocumentSummaryCounts;
  companies: Array<Pick<Company, "id" | "razao_social">>;
  canWrite: boolean;
  initialFilters: {
    q: string;
    empresa_id: string;
    tipo: string;
    origem: string;
    status: string;
  };
}

const TYPE_OPTIONS = Object.entries(DOCUMENT_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const ORIGIN_OPTIONS = Object.entries(DOCUMENT_ORIGIN_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const STATUS_OPTIONS = Object.entries(DOCUMENT_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));

function getStatusTone(status: DocumentStatus) {
  switch (status) {
    case "lancado":
      return "success" as const;
    case "classificado":
      return "info" as const;
    case "recebido":
    default:
      return "warning" as const;
  }
}

export function DocumentsClient({
  items,
  total,
  page,
  pageSize,
  summary,
  companies,
  canWrite,
  initialFilters,
}: DocumentsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = React.useState(initialFilters.q);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = React.useState(false);

  // Modal Registrar Documento
  const [createOpen, setCreateOpen] = React.useState(false);
  const [empresaId, setEmpresaId] = React.useState(companies[0]?.id ?? "");
  const [nome, setNome] = React.useState("");
  const [tipo, setTipo] = React.useState<DocumentType>("outro");
  const [origem, setOrigem] = React.useState<DocumentOrigin>("portal");

  // Sugestão assistida (nunca altera automaticamente sem clique/confirmação do usuário)
  const createSuggestion = React.useMemo(() => suggestDocumentTypeFromFilename(nome), [nome]);

  // Modal Classificar
  const [classifyItem, setClassifyItem] = React.useState<DocumentListItem | null>(null);
  const [classifyType, setClassifyType] = React.useState<DocumentType>("outro");
  const classifySuggestion = React.useMemo(
    () => (classifyItem ? suggestDocumentTypeFromFilename(classifyItem.nome) : null),
    [classifyItem]
  );

  // Confirmação Marcar como Lançado
  const [launchItem, setLaunchItem] = React.useState<DocumentListItem | null>(null);

  // Modal Detalhes + Histórico
  const [detailItem, setDetailItem] = React.useState<DocumentListItem | null>(null);
  const [history, setHistory] = React.useState<Array<AuditEvent & { ator_nome: string }>>([]);
  const [loadingHistory, setLoadingHistory] = React.useState(false);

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
    router.push(qs ? `/documentos?${qs}` : "/documentos");
  }

  function openCreateModal() {
    setEmpresaId(companies[0]?.id ?? "");
    setNome("");
    setTipo("outro");
    setOrigem("portal");
    setFeedback(null);
    setCreateOpen(true);
  }

  function openClassifyModal(item: DocumentListItem) {
    setClassifyItem(item);
    setClassifyType(item.tipo);
    setFeedback(null);
  }

  async function openDetailModal(item: DocumentListItem) {
    setDetailItem(item);
    setHistory([]);
    setLoadingHistory(true);
    const events = await fetchDocumentHistoryAction(item.id);
    setHistory(events);
    setLoadingHistory(false);
  }

  async function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    const result = await createDocumentAction({
      empresa_id: empresaId,
      nome,
      tipo,
      origem,
    });
    setSubmitting(false);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.message });
      return;
    }

    setCreateOpen(false);
    setFeedback({ type: "success", text: result.message });
    router.refresh();
  }

  async function handleClassifySubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!classifyItem) return;
    setSubmitting(true);
    const result = await classifyDocumentAction({
      id: classifyItem.id,
      tipo: classifyType,
    });
    setSubmitting(false);
    setClassifyItem(null);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.message });
      return;
    }

    setFeedback({ type: "success", text: result.message });
    router.refresh();
  }

  async function handleConfirmLaunch() {
    if (!launchItem) return;
    setSubmitting(true);
    const result = await markDocumentLaunchedAction({ id: launchItem.id });
    setSubmitting(false);
    setLaunchItem(null);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.message });
      return;
    }

    setFeedback({ type: "success", text: result.message });
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Documentos</h1>
          <p className="text-sm text-ink-secondary">
            Caixa de entrada documental com classificação assistida e controle de lançamento.
          </p>
        </div>
        {canWrite ? (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Registrar documento
          </Button>
        ) : null}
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

      {/* Resumo do fluxo: Recebido -> Classificado -> Lançado */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button type="button" onClick={() => updateUrlParams({ status: "recebido" })} className="text-left">
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">1. Recebidos</p>
                <p className="mt-1 text-2xl font-semibold text-amber-600 tabular-nums">
                  {summary.recebidos}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Inbox className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>

        <button type="button" onClick={() => updateUrlParams({ status: "classificado" })} className="text-left">
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">2. Classificados</p>
                <p className="mt-1 text-2xl font-semibold text-blue-600 tabular-nums">
                  {summary.classificados}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Tag className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>

        <button type="button" onClick={() => updateUrlParams({ status: "lancado" })} className="text-left">
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">3. Lançados</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-600 tabular-nums">
                  {summary.lancados}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <FileCheck className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>
      </div>

      {/* Filtros */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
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
                placeholder="Buscar por arquivo..."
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
            aria-label="Filtrar por tipo"
            value={initialFilters.tipo}
            onChange={(e) => updateUrlParams({ tipo: e.target.value || null })}
            placeholderOption="Todos os tipos"
            options={TYPE_OPTIONS}
          />

          <Select
            aria-label="Filtrar por origem"
            value={initialFilters.origem}
            onChange={(e) => updateUrlParams({ origem: e.target.value || null })}
            placeholderOption="Todas as origens"
            options={ORIGIN_OPTIONS}
          />

          <Select
            aria-label="Filtrar por status"
            value={initialFilters.status}
            onChange={(e) => updateUrlParams({ status: e.target.value || null })}
            placeholderOption="Todos os status"
            options={STATUS_OPTIONS}
          />
        </div>
      </Card>

      {/* Tabela */}
      {items.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="Nenhum documento encontrado"
          description="Ajuste os filtros ou registre um novo documento recebido na caixa de entrada."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-canvas text-xs font-medium uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Arquivo</th>
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Origem</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Recebido em</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {items.map((doc) => {
                  const suggestion =
                    doc.status === "recebido" ? suggestDocumentTypeFromFilename(doc.nome) : null;
                  return (
                    <tr key={doc.id} className="hover:bg-surface-canvas/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-primary">{doc.nome}</p>
                        {suggestion ? (
                          <p className="mt-0.5 text-[11px] text-brand-700">
                            Sugestão: {DOCUMENT_TYPE_LABELS[suggestion.suggestedType]} (aguarda
                            confirmação)
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/empresas/${doc.empresa_id}`}
                          className="text-ink-secondary hover:text-brand-700 hover:underline"
                        >
                          {doc.empresa_nome}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {DOCUMENT_TYPE_LABELS[doc.tipo]}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {DOCUMENT_ORIGIN_LABELS[doc.origem]}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={getStatusTone(doc.status)} dot>
                          {DOCUMENT_STATUS_LABELS[doc.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-ink-muted">
                        {formatDateTimePtBr(doc.criado_em)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openDetailModal(doc)}
                            aria-label={`Ver detalhes de ${doc.nome}`}
                            className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canWrite && doc.status === "recebido" ? (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => openClassifyModal(doc)}
                            >
                              Classificar
                            </Button>
                          ) : null}
                          {canWrite && doc.status === "classificado" ? (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => setLaunchItem(doc)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Lançar
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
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

      {/* Modal Registrar Documento */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Registrar documento recebido"
        description="Registro documental estruturado sem exposição pública de arquivos."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <Select
            label="Empresa"
            value={empresaId}
            onChange={(e) => setEmpresaId(e.target.value)}
            options={companies.map((c) => ({ value: c.id, label: c.razao_social }))}
            required
          />

          <Input
            label="Nome do arquivo"
            placeholder="Ex.: NFE_saidas_dezembro_2026.zip"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required
          />

          {createSuggestion && createSuggestion.suggestedType !== tipo ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs text-brand-900">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-brand-700" />
                <span>
                  Sugestão: <strong>{DOCUMENT_TYPE_LABELS[createSuggestion.suggestedType]}</strong>.{" "}
                  {createSuggestion.reason}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setTipo(createSuggestion.suggestedType)}
              >
                Aplicar
              </Button>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Tipo do documento"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as DocumentType)}
              options={TYPE_OPTIONS}
              required
            />
            <Select
              label="Origem"
              value={origem}
              onChange={(e) => setOrigem(e.target.value as DocumentOrigin)}
              options={ORIGIN_OPTIONS}
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={submitting}>
              Registrar documento
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Classificar Documento */}
      <Modal
        open={Boolean(classifyItem)}
        onClose={() => setClassifyItem(null)}
        title="Confirmar classificação do documento"
        description="Revise o tipo sugerido e confirme para avançar o documento para Classificado."
      >
        {classifyItem ? (
          <form onSubmit={handleClassifySubmit} className="space-y-4">
            <div className="rounded-lg bg-surface-canvas p-3 text-sm">
              <p className="font-medium text-ink-primary">{classifyItem.nome}</p>
              <p className="text-xs text-ink-secondary">{classifyItem.empresa_nome}</p>
            </div>

            {classifySuggestion ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs text-brand-900">
                <span>
                  Sugestão pelo nome:{" "}
                  <strong>{DOCUMENT_TYPE_LABELS[classifySuggestion.suggestedType]}</strong>
                </span>
                {classifyType !== classifySuggestion.suggestedType ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setClassifyType(classifySuggestion.suggestedType)}
                  >
                    Usar sugestão
                  </Button>
                ) : null}
              </div>
            ) : null}

            <Select
              label="Tipo confirmado"
              value={classifyType}
              onChange={(e) => setClassifyType(e.target.value as DocumentType)}
              options={TYPE_OPTIONS}
              required
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setClassifyItem(null)}
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button type="submit" loading={submitting}>
                Confirmar classificação
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Confirmação Marcar como Lançado */}
      <ConfirmDialog
        open={Boolean(launchItem)}
        onClose={() => setLaunchItem(null)}
        onConfirm={handleConfirmLaunch}
        loading={submitting}
        title="Marcar documento como lançado"
        description={`Confirmar que o documento "${launchItem?.nome ?? ""}" foi devidamente lançado na escrita fiscal?`}
        confirmLabel="Confirmar lançamento"
      />

      {/* Modal Detalhes + Histórico */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title="Detalhes do documento"
        size="lg"
      >
        {detailItem ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 rounded-lg bg-surface-canvas p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-ink-muted">Arquivo</p>
                <p className="font-medium text-ink-primary">{detailItem.nome}</p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Empresa</p>
                <p className="font-medium text-ink-primary">{detailItem.empresa_nome}</p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Tipo / Origem</p>
                <p className="font-medium text-ink-primary">
                  {DOCUMENT_TYPE_LABELS[detailItem.tipo]} •{" "}
                  {DOCUMENT_ORIGIN_LABELS[detailItem.origem]}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Status atual</p>
                <Badge tone={getStatusTone(detailItem.status)} dot>
                  {DOCUMENT_STATUS_LABELS[detailItem.status]}
                </Badge>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Histórico de auditoria
              </h3>
              {loadingHistory ? (
                <p className="mt-2 text-xs text-ink-muted">Carregando histórico...</p>
              ) : history.length === 0 ? (
                <p className="mt-2 text-xs text-ink-muted">
                  Nenhum evento de auditoria registrado ainda para este documento.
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
    </div>
  );
}
