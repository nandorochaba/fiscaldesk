"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Building2,
  Edit3,
  ExternalLink,
  Plus,
  Power,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import {
  createCompanyAction,
  toggleCompanyStatusAction,
  updateCompanyAction,
} from "@/features/companies/actions";
import { TAX_REGIME_LABELS } from "@/lib/domain/obligations";
import type { CompanyWithAnalyst } from "@/services/companies";
import type { Profile, TaxRegime } from "@/types/database";

interface CompaniesClientProps {
  items: CompanyWithAnalyst[];
  total: number;
  page: number;
  pageSize: number;
  analysts: Array<Pick<Profile, "id" | "nome" | "papel">>;
  canWrite: boolean;
  currentProfile: Pick<Profile, "id" | "papel" | "is_demo">;
  initialFilters: {
    q: string;
    regime: string;
    ativo: string;
    responsavel_id: string;
  };
}

const REGIME_OPTIONS = [
  { value: "simples", label: "Simples Nacional" },
  { value: "presumido", label: "Lucro Presumido" },
  { value: "real", label: "Lucro Real" },
  { value: "mei", label: "MEI" },
];

export function CompaniesClient({
  items,
  total,
  page,
  pageSize,
  analysts,
  canWrite,
  currentProfile,
  initialFilters,
}: CompaniesClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = React.useState(initialFilters.q);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CompanyWithAnalyst | null>(null);
  const [toggleTarget, setToggleTarget] = React.useState<CompanyWithAnalyst | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Estado do formulário de criação/edição
  const [razaoSocial, setRazaoSocial] = React.useState("");
  const [cnpj, setCnpj] = React.useState("");
  const [regime, setRegime] = React.useState<TaxRegime>("simples");
  const [segmento, setSegmento] = React.useState("");
  const [responsavelId, setResponsavelId] = React.useState(
    currentProfile.papel === "analista" ? currentProfile.id : analysts[0]?.id ?? ""
  );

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
    router.push(qs ? `/empresas?${qs}` : "/empresas");
  }

  function openCreateModal() {
    setEditing(null);
    setRazaoSocial("");
    setCnpj("00.000.000/0001-00");
    setRegime("simples");
    setSegmento("");
    setResponsavelId(
      currentProfile.papel === "analista" ? currentProfile.id : analysts[0]?.id ?? ""
    );
    setFeedback(null);
    setModalOpen(true);
  }

  function openEditModal(company: CompanyWithAnalyst) {
    setEditing(company);
    setRazaoSocial(company.razao_social);
    setCnpj(company.cnpj);
    setRegime(company.regime_tributario);
    setSegmento(company.segmento);
    setResponsavelId(company.responsavel_id);
    setFeedback(null);
    setModalOpen(true);
  }

  async function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const payload = {
      razao_social: razaoSocial,
      cnpj,
      regime_tributario: regime,
      segmento,
      responsavel_id: responsavelId,
      ativo: editing ? editing.ativo : true,
    };

    const result = editing
      ? await updateCompanyAction({ ...payload, id: editing.id })
      : await createCompanyAction(payload);

    setSubmitting(false);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.message });
      return;
    }

    setModalOpen(false);
    setFeedback({ type: "success", text: result.message });
    router.refresh();
  }

  async function handleConfirmToggle() {
    if (!toggleTarget) return;
    setSubmitting(true);
    const result = await toggleCompanyStatusAction({
      id: toggleTarget.id,
      ativo: !toggleTarget.ativo,
    });
    setSubmitting(false);
    setToggleTarget(null);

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
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Empresas</h1>
          <p className="text-sm text-ink-secondary">
            Gerencie a carteira de empresas, regimes tributários e responsáveis técnicos.
          </p>
        </div>
        {canWrite ? (
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Nova empresa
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
                placeholder="Buscar por razão social, CNPJ ou segmento..."
                className="h-9 w-full rounded-lg border border-surface-border bg-white pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
          </form>

          <Select
            aria-label="Filtrar por regime tributário"
            value={initialFilters.regime}
            onChange={(e) => updateUrlParams({ regime: e.target.value || null })}
            placeholderOption="Todos os regimes"
            options={REGIME_OPTIONS}
          />

          <Select
            aria-label="Filtrar por status"
            value={initialFilters.ativo}
            onChange={(e) => updateUrlParams({ ativo: e.target.value || null })}
            placeholderOption="Todos os status"
            options={[
              { value: "true", label: "Ativas" },
              { value: "false", label: "Inativas" },
            ]}
          />

          <Select
            aria-label="Filtrar por responsável"
            value={initialFilters.responsavel_id}
            onChange={(e) => updateUrlParams({ responsavel_id: e.target.value || null })}
            placeholderOption="Todos os responsáveis"
            options={analysts.map((a) => ({ value: a.id, label: a.nome }))}
          />
        </div>
      </Card>

      {/* Tabela */}
      {items.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="Nenhuma empresa encontrada"
          description="Ajuste os filtros aplicados ou cadastre uma nova empresa demonstrativa na carteira."
          action={
            initialFilters.q ||
            initialFilters.regime ||
            initialFilters.ativo ||
            initialFilters.responsavel_id ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSearch("");
                  router.push("/empresas");
                }}
              >
                Limpar filtros
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-canvas text-xs font-medium uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">CNPJ (DEMO)</th>
                  <th className="px-4 py-3">Regime</th>
                  <th className="px-4 py-3">Responsável</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {items.map((company) => (
                  <tr key={company.id} className="hover:bg-surface-canvas/60">
                    <td className="px-4 py-3">
                      <Link
                        href={`/empresas/${company.id}`}
                        className="font-medium text-ink-primary hover:text-brand-700 hover:underline"
                      >
                        {company.razao_social}
                      </Link>
                      <p className="text-xs text-ink-muted">{company.segmento}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-secondary tabular-nums">
                      {company.cnpj}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="brand">{TAX_REGIME_LABELS[company.regime_tributario]}</Badge>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{company.responsavel_nome}</td>
                    <td className="px-4 py-3">
                      <Badge tone={company.ativo ? "success" : "neutral"} dot>
                        {company.ativo ? "Ativa" : "Inativa"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/empresas/${company.id}`}
                          aria-label={`Ver detalhes de ${company.razao_social}`}
                          className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                        {canWrite ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(company)}
                              aria-label={`Editar ${company.razao_social}`}
                              className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setToggleTarget(company)}
                              aria-label={
                                company.ativo
                                  ? `Desativar ${company.razao_social}`
                                  : `Ativar ${company.razao_social}`
                              }
                              className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                            >
                              <Power className="h-4 w-4" />
                            </button>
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

      {/* Modal Criar / Editar Empresa */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar empresa" : "Cadastrar empresa demonstrativa"}
        description="Utilize apenas dados fictícios e CNPJs claramente demonstrativos."
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <Input
            label="Razão social"
            placeholder="Ex.: Nova Aurora Serviços (DEMO)"
            value={razaoSocial}
            onChange={(e) => setRazaoSocial(e.target.value)}
            required
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="CNPJ demonstrativo"
              placeholder="00.000.000/0001-00"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              required
            />
            <Select
              label="Regime tributário"
              value={regime}
              onChange={(e) => setRegime(e.target.value as TaxRegime)}
              options={REGIME_OPTIONS}
              required
            />
          </div>
          <Input
            label="Segmento"
            placeholder="Ex.: Comércio Varejista"
            value={segmento}
            onChange={(e) => setSegmento(e.target.value)}
            required
          />
          <Select
            label="Analista responsável"
            value={responsavelId}
            onChange={(e) => setResponsavelId(e.target.value)}
            disabled={currentProfile.papel === "analista"}
            options={analysts.map((a) => ({ value: a.id, label: a.nome }))}
            required
          />
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={submitting}>
              {editing ? "Salvar alterações" : "Cadastrar empresa"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirmação de ativação / desativação */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleConfirmToggle}
        loading={submitting}
        variant={toggleTarget?.ativo ? "danger" : "primary"}
        title={toggleTarget?.ativo ? "Desativar empresa" : "Reativar empresa"}
        description={
          toggleTarget?.ativo
            ? `Ao desativar "${toggleTarget.razao_social}", ela deixará de entrar na geração automática mensal de obrigações, mantendo todo o histórico preservado.`
            : `Deseja reativar "${toggleTarget?.razao_social ?? ""}" na carteira operacional?`
        }
        confirmLabel={toggleTarget?.ativo ? "Desativar" : "Reativar"}
      />
    </div>
  );
}
