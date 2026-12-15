"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Edit3, Plus, Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import {
  createObligationRuleAction,
  updateObligationRuleAction,
} from "@/features/rules/actions";
import { OBLIGATION_TYPE_LABELS, TAX_REGIME_LABELS } from "@/lib/domain/obligations";
import type { ObligationRule, ObligationType, TaxRegime } from "@/types/database";

interface RulesClientProps {
  rules: ObligationRule[];
  canManage: boolean;
}

const REGIME_OPTIONS = Object.entries(TAX_REGIME_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const TYPE_OPTIONS = Object.entries(OBLIGATION_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export function RulesClient({ rules, canManage }: RulesClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ObligationRule | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const [regime, setRegime] = React.useState<TaxRegime>("simples");
  const [tipo, setTipo] = React.useState<ObligationType>("das");
  const [diaVencimento, setDiaVencimento] = React.useState("20");
  const [ativo, setAtivo] = React.useState(true);
  const [descricao, setDescricao] = React.useState("");

  function openCreate() {
    setEditing(null);
    setRegime("simples");
    setTipo("das");
    setDiaVencimento("20");
    setAtivo(true);
    setDescricao("");
    setFeedback(null);
    setModalOpen(true);
  }

  function openEdit(rule: ObligationRule) {
    setEditing(rule);
    setRegime(rule.regime_tributario);
    setTipo(rule.tipo_obrigacao);
    setDiaVencimento(String(rule.dia_vencimento));
    setAtivo(rule.ativo);
    setDescricao(rule.descricao);
    setFeedback(null);
    setModalOpen(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const payload = {
      regime_tributario: regime,
      tipo_obrigacao: tipo,
      dia_vencimento: Number(diaVencimento),
      ativo,
      descricao,
    };

    const result = editing
      ? await updateObligationRuleAction({ ...payload, id: editing.id })
      : await createObligationRuleAction(payload);

    setSubmitting(false);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.message });
      return;
    }

    setModalOpen(false);
    setFeedback({ type: "success", text: result.message });
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            Configurações — Regras de obrigações
          </h1>
          <p className="text-sm text-ink-secondary">
            Configure os modelos de obrigações gerados por regime tributário na Agenda Fiscal.
          </p>
        </div>
        {canManage ? (
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Nova regra
          </Button>
        ) : null}
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <strong>Aviso demonstrativo:</strong> as regras abaixo são exemplos configuráveis
        armazenados na tabela <code className="font-mono">obligation_rules</code> para demonstrar
        a geração automática por regime. Elas não representam um calendário fiscal oficial.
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

      {rules.length === 0 ? (
        <EmptyState
          icon={<Settings className="h-5 w-5" />}
          title="Nenhuma regra cadastrada"
          description="Cadastre regras por regime tributário para habilitar a geração mensal automática."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border bg-surface-canvas text-xs font-medium uppercase tracking-wide text-ink-muted">
                  <th className="px-4 py-3">Regime tributário</th>
                  <th className="px-4 py-3">Obrigação</th>
                  <th className="px-4 py-3">Dia de vencimento</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Descrição</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {rules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-surface-canvas/60">
                    <td className="px-4 py-3">
                      <Badge tone="brand">{TAX_REGIME_LABELS[rule.regime_tributario]}</Badge>
                    </td>
                    <td className="px-4 py-3 font-medium text-ink-primary">
                      {OBLIGATION_TYPE_LABELS[rule.tipo_obrigacao]}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-ink-secondary">
                      Dia {String(rule.dia_vencimento).padStart(2, "0")}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={rule.ativo ? "success" : "neutral"} dot>
                        {rule.ativo ? "Ativa" : "Inativa"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {rule.descricao || "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canManage ? (
                        <button
                          type="button"
                          onClick={() => openEdit(rule)}
                          aria-label={`Editar regra ${OBLIGATION_TYPE_LABELS[rule.tipo_obrigacao]}`}
                          className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar regra configurável" : "Nova regra configurável"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Regime tributário"
              value={regime}
              onChange={(e) => setRegime(e.target.value as TaxRegime)}
              options={REGIME_OPTIONS}
              required
            />
            <Select
              label="Tipo de obrigação"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as ObligationType)}
              options={TYPE_OPTIONS}
              required
            />
          </div>

          <Input
            type="number"
            min={1}
            max={31}
            label="Dia de vencimento (1 a 31)"
            value={diaVencimento}
            onChange={(e) => setDiaVencimento(e.target.value)}
            required
          />

          <Input
            label="Descrição"
            placeholder="Ex.: Exemplo configurável para apuração mensal."
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
          />

          <label className="flex items-center gap-2 text-sm text-ink-primary">
            <input
              type="checkbox"
              checked={ativo}
              onChange={(e) => setAtivo(e.target.checked)}
              className="h-4 w-4 rounded border-surface-border text-brand-700 focus:ring-brand-600"
            />
            <span>Regra ativa para geração automática</span>
          </label>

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
              {editing ? "Salvar regra" : "Criar regra"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
