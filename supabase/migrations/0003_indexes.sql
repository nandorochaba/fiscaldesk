-- Índices para consultas operacionais e filtros frequentes

CREATE INDEX IF NOT EXISTS idx_profiles_papel
  ON public.profiles (papel);

CREATE INDEX IF NOT EXISTS idx_profiles_empresa_id
  ON public.profiles (empresa_id);

CREATE INDEX IF NOT EXISTS idx_companies_responsavel_ativo
  ON public.companies (responsavel_id, ativo);

CREATE INDEX IF NOT EXISTS idx_companies_regime
  ON public.companies (regime_tributario);

CREATE INDEX IF NOT EXISTS idx_obligations_empresa_competencia_status
  ON public.obligations (empresa_id, competencia, status);

CREATE INDEX IF NOT EXISTS idx_obligations_vencimento
  ON public.obligations (vencimento);

CREATE INDEX IF NOT EXISTS idx_obligations_responsavel_status
  ON public.obligations (responsavel_id, status);

CREATE INDEX IF NOT EXISTS idx_obligations_competencia
  ON public.obligations (competencia);

CREATE INDEX IF NOT EXISTS idx_certificates_empresa_validade
  ON public.certificates (empresa_id, validade);

CREATE INDEX IF NOT EXISTS idx_certificates_validade
  ON public.certificates (validade);

CREATE INDEX IF NOT EXISTS idx_documents_empresa_status
  ON public.documents (empresa_id, status);

CREATE INDEX IF NOT EXISTS idx_documents_tipo_origem
  ON public.documents (tipo, origem);

CREATE INDEX IF NOT EXISTS idx_alerts_empresa_status_agendado
  ON public.alerts (empresa_id, status, agendado_para);

CREATE INDEX IF NOT EXISTS idx_audit_events_entidade_criado
  ON public.audit_events (entidade, entidade_id, criado_em DESC);

CREATE INDEX IF NOT EXISTS idx_audit_events_ator
  ON public.audit_events (ator);

CREATE INDEX IF NOT EXISTS idx_obligation_rules_regime_ativo
  ON public.obligation_rules (regime_tributario, ativo);
