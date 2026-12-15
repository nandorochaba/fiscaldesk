"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Clock,
  Edit3,
  Eye,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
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
  createCertificateAction,
  fetchCertificateHistoryAction,
  updateCertificateAction,
} from "@/features/certificates/actions";
import {
  CERTIFICATE_STATUS_LABELS,
  CERTIFICATE_TYPE_LABELS,
  type CertificateComputedStatus,
} from "@/lib/domain/certificates";
import { formatDatePtBr, formatDateTimePtBr } from "@/lib/domain/obligations";
import type {
  CertificateListItem,
  CertificateSummaryCounts,
} from "@/services/certificates";
import type { AuditEvent, CertificateType, Company } from "@/types/database";

interface CertificatesClientProps {
  items: CertificateListItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: CertificateSummaryCounts;
  companies: Array<Pick<Company, "id" | "razao_social">>;
  canWrite: boolean;
  initialFilters: {
    q: string;
    empresa_id: string;
    tipo: string;
    status: string;
  };
}

function getStatusTone(status: CertificateComputedStatus) {
  switch (status) {
    case "vencido":
      return "danger" as const;
    case "vencendo_15":
      return "warning" as const;
    case "vencendo_30":
      return "info" as const;
    case "valido":
      return "success" as const;
  }
}

export function CertificatesClient({
  items,
  total,
  page,
  pageSize,
  summary,
  companies,
  canWrite,
  initialFilters,
}: CertificatesClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = React.useState(initialFilters.q);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = React.useState(false);

  // Modal Criar / Editar
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CertificateListItem | null>(null);
  const [empresaId, setEmpresaId] = React.useState(companies[0]?.id ?? "");
  const [tipo, setTipo] = React.useState<CertificateType>("a1");
  const [titular, setTitular] = React.useState("");
  const [validade, setValidade] = React.useState("2027-06-30");

  // Modal Detalhes + Histórico
  const [detailItem, setDetailItem] = React.useState<CertificateListItem | null>(null);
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
    router.push(qs ? `/certificados?${qs}` : "/certificados");
  }

  function openCreate() {
    const first = companies[0];
    setEditing(null);
    setEmpresaId(first?.id ?? "");
    setTipo("a1");
    setTitular(first?.razao_social ?? "");
    setValidade("2027-06-30");
    setFeedback(null);
    setFormOpen(true);
  }

  function openEdit(item: CertificateListItem) {
    setEditing(item);
    setEmpresaId(item.empresa_id);
    setTipo(item.tipo);
    setTitular(item.titular);
    setValidade(item.validade);
    setFeedback(null);
    setFormOpen(true);
  }

  async function openDetail(item: CertificateListItem) {
    setDetailItem(item);
    setHistory([]);
    setLoadingHistory(true);
    const events = await fetchCertificateHistoryAction(item.id);
    setHistory(events);
    setLoadingHistory(false);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const payload = {
      empresa_id: empresaId,
      tipo,
      titular,
      validade,
    };

    const result = editing
      ? await updateCertificateAction({ ...payload, id: editing.id })
      : await createCertificateAction(payload);

    setSubmitting(false);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.message });
      return;
    }

    setFormOpen(false);
    setFeedback({ type: "success", text: result.message });
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            Certificados digitais
          </h1>
          <p className="text-sm text-ink-secondary">
            Monitoramento de validade de certificados A1 e A3 com cálculo automático em tempo real.
          </p>
        </div>
        {canWrite ? (
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Novo certificado
          </Button>
        ) : null}
      </div>

      <div className="rounded-lg border border-surface-border bg-white px-4 py-2.5 text-xs text-ink-secondary">
        Por segurança, este módulo registra apenas metadados de validade e titularidade —{" "}
        <strong className="text-ink-primary">
          nenhuma senha ou arquivo privado de certificado digital é armazenado.
        </strong>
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

      {/* Resumo clicável por status calculado */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button type="button" onClick={() => updateUrlParams({ status: "vencido" })} className="text-left">
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Vencidos</p>
                <p className="mt-1 text-2xl font-semibold text-red-600 tabular-nums">
                  {summary.vencidos}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>

        <button type="button" onClick={() => updateUrlParams({ status: "vencendo_15" })} className="text-left">
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Vencem em até 15 dias</p>
                <p className="mt-1 text-2xl font-semibold text-amber-600 tabular-nums">
                  {summary.vencendo15}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <ShieldAlert className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>

        <button type="button" onClick={() => updateUrlParams({ status: "vencendo_30" })} className="text-left">
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Vencem em até 30 dias</p>
                <p className="mt-1 text-2xl font-semibold text-blue-600 tabular-nums">
                  {summary.vencendo30}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Clock className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>

        <button type="button" onClick={() => updateUrlParams({ status: "valido" })} className="text-left">
          <Card className="transition-shadow hover:shadow-card-hover">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-medium text-ink-secondary">Válidos (&gt; 30 dias)</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-600 tabular-nums">
                  {summary.validos}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <ShieldCheck className="h-4 w-4" />
              </span>
            </CardContent>
          </Card>
        </button>
      </div>

      {/* Filtros */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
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
                placeholder="Buscar por empresa, titular ou CNPJ..."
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
            options={[
              { value: "a1", label: "Tipo A1" },
              { value: "a3", label: "Tipo A3" },
            ]}
          />

          <Select
            aria-label="Filtrar por validade"
            value={initialFilters.status}
            onChange={(e) => updateUrlParams({ status: e.target.value || null })}
            placeholderOption="Todas as validades"
            options={[
              { value: "vencido", label: "Vencido" },
              { value: "vencendo_15", label: "Vencendo em até 15 dias" },
              { value: "vencendo_30", label: "Vencendo em até 30 dias" },
              { value: "valido", label: "Válido" },
            ]}
          />
        </div>
      </Card>

      {/* Tabela */}
      {items.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title="Nenhum certificado encontrado"
          description="Ajuste os filtros aplicados ou cadastre um certificado digital."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-canvas text-xs font-medium uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Titular</th>
                  <th className="px-4 py-3">Validade</th>
                  <th className="px-4 py-3">Situação (calculada)</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {items.map((cert) => (
                  <tr key={cert.id} className="hover:bg-surface-canvas/60">
                    <td className="px-4 py-3">
                      <Link
                        href={`/empresas/${cert.empresa_id}`}
                        className="font-medium text-ink-primary hover:text-brand-700 hover:underline"
                      >
                        {cert.empresa_nome}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium uppercase text-ink-secondary">
                      {cert.tipo}
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{cert.titular}</td>
                    <td className="px-4 py-3 tabular-nums text-ink-secondary">
                      {formatDatePtBr(cert.validade)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={getStatusTone(cert.computed_status)} dot>
                        {CERTIFICATE_STATUS_LABELS[cert.computed_status]} (
                        {cert.days_remaining < 0
                          ? `há ${Math.abs(cert.days_remaining)}d`
                          : `${cert.days_remaining}d`}
                        )
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(cert)}
                          aria-label={`Ver detalhes do certificado de ${cert.empresa_nome}`}
                          className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {canWrite ? (
                          <button
                            type="button"
                            onClick={() => openEdit(cert)}
                            aria-label={`Editar certificado de ${cert.empresa_nome}`}
                            className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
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

      {/* Modal Criar / Editar */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Editar certificado digital" : "Cadastrar certificado digital"}
        description="Apenas metadados de controle (tipo, titular e validade). Não informe senhas."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Select
            label="Empresa"
            value={empresaId}
            onChange={(e) => {
              const id = e.target.value;
              setEmpresaId(id);
              const found = companies.find((c) => c.id === id);
              if (found && !editing) setTitular(found.razao_social);
            }}
            options={companies.map((c) => ({ value: c.id, label: c.razao_social }))}
            required
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Tipo"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as CertificateType)}
              options={[
                { value: "a1", label: CERTIFICATE_TYPE_LABELS.a1 },
                { value: "a3", label: CERTIFICATE_TYPE_LABELS.a3 },
              ]}
              required
            />
            <Input
              type="date"
              label="Data de validade"
              value={validade}
              onChange={(e) => setValidade(e.target.value)}
              required
            />
          </div>
          <Input
            label="Titular"
            placeholder="Ex.: Alvorada Comércio (DEMO)"
            value={titular}
            onChange={(e) => setTitular(e.target.value)}
            required
          />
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
              {editing ? "Salvar alterações" : "Cadastrar certificado"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Detalhes + Histórico */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title="Detalhes do certificado digital"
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
                <p className="text-xs text-ink-muted">Tipo</p>
                <p className="font-medium text-ink-primary">
                  {CERTIFICATE_TYPE_LABELS[detailItem.tipo]}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Titular</p>
                <p className="font-medium text-ink-primary">{detailItem.titular}</p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Validade</p>
                <p className="font-medium tabular-nums text-ink-primary">
                  {formatDatePtBr(detailItem.validade)}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Histórico de alterações
              </h3>
              {loadingHistory ? (
                <p className="mt-2 text-xs text-ink-muted">Carregando histórico...</p>
              ) : history.length === 0 ? (
                <p className="mt-2 text-xs text-ink-muted">
                  Nenhum evento de auditoria registrado ainda para este certificado.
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
