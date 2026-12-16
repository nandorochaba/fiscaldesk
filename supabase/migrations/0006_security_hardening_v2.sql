-- Endurecimento de segurança v2 (FD-AUD-03, FD-AUD-06, FD-AUD-07)
-- 1. Restringe SELECT direto em profiles, audit_events e obligation_rules (bloqueia dump por is_demo e e-mails por analista)
-- 2. Cria RPC segura list_operational_analysts() sem e-mails nem perfis cliente
-- 3. Suporta leitura segura para persona demonstrativa de analista (is_demo = TRUE) sem enfraquecer escrita/isolamento real
-- 4. Endurece log_audit_event com allowlist de entidades/ações, limite de tamanho e suporte a obligation_batch por analista
-- 5. Impede atribuição arbitrária de responsavel_id em companies e obligations

-- =========================================================
-- 1. Helpers seguros (SECURITY DEFINER + search_path fixo)
-- =========================================================

CREATE OR REPLACE FUNCTION public.is_valid_operational_responsible(target_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = target_profile_id
      AND papel IN ('admin', 'analista')
      AND is_demo = FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.analyst_can_read_company(target_company_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN public.current_user_role() <> 'analista' THEN FALSE
    WHEN NOT public.current_user_is_demo() THEN
      EXISTS (
        SELECT 1
        FROM public.companies
        WHERE id = target_company_id
          AND responsavel_id = auth.uid()
      )
    ELSE
      -- Para conta demonstrativa de analista (is_demo = TRUE, estritamente somente leitura),
      -- espelha a carteira demonstrativa do primeiro analista operacional para vitrine sem expor credenciais reais.
      EXISTS (
        SELECT 1
        FROM public.companies c
        WHERE c.id = target_company_id
          AND (
            c.responsavel_id = auth.uid()
            OR c.responsavel_id = (
              SELECT p.id
              FROM public.profiles p
              WHERE p.papel = 'analista'
                AND p.is_demo = FALSE
              ORDER BY p.id ASC
              LIMIT 1
            )
          )
      )
  END;
$$;

CREATE OR REPLACE FUNCTION public.list_operational_analysts()
RETURNS TABLE (id UUID, nome TEXT, papel public.user_role)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.nome, p.papel
  FROM public.profiles p
  WHERE p.papel IN ('admin', 'analista')
    AND p.is_demo = FALSE
    AND auth.uid() IS NOT NULL
    AND public.current_user_role() IN ('admin', 'analista')
  ORDER BY p.nome ASC;
$$;

-- =========================================================
-- 2. Restrição de SELECT em profiles, audit_events e obligation_rules (FD-AUD-03)
-- =========================================================

DROP POLICY IF EXISTS "profiles_select_policy" ON public.profiles;
CREATE POLICY "profiles_select_policy" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR (public.current_user_role() = 'admin' AND NOT public.current_user_is_demo())
  );

DROP POLICY IF EXISTS "audit_events_select_policy" ON public.audit_events;
CREATE POLICY "audit_events_select_policy" ON public.audit_events
  FOR SELECT TO authenticated
  USING (
    (public.current_user_role() = 'admin' AND NOT public.current_user_is_demo())
    OR (
      public.current_user_role() = 'analista'
      AND NOT public.current_user_is_demo()
      AND ator = auth.uid()
    )
  );

DROP POLICY IF EXISTS "obligation_rules_select_policy" ON public.obligation_rules;
CREATE POLICY "obligation_rules_select_policy" ON public.obligation_rules
  FOR SELECT TO authenticated
  USING (
    NOT public.current_user_is_demo()
    AND public.current_user_role() IN ('admin', 'analista')
  );

-- =========================================================
-- 3. Políticas SELECT compatíveis com analista demonstrativo (somente leitura)
-- =========================================================

DROP POLICY IF EXISTS "companies_select_policy" ON public.companies;
CREATE POLICY "companies_select_policy" ON public.companies
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR public.analyst_can_read_company(id)
    OR (public.current_user_role() = 'cliente' AND id = public.current_user_company_id())
  );

DROP POLICY IF EXISTS "obligations_select_policy" ON public.obligations;
CREATE POLICY "obligations_select_policy" ON public.obligations
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR public.analyst_can_read_company(empresa_id)
    OR (public.current_user_role() = 'cliente' AND empresa_id = public.current_user_company_id())
  );

DROP POLICY IF EXISTS "certificates_select_policy" ON public.certificates;
CREATE POLICY "certificates_select_policy" ON public.certificates
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR public.analyst_can_read_company(empresa_id)
    OR (public.current_user_role() = 'cliente' AND empresa_id = public.current_user_company_id())
  );

DROP POLICY IF EXISTS "documents_select_policy" ON public.documents;
CREATE POLICY "documents_select_policy" ON public.documents
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR public.analyst_can_read_company(empresa_id)
    OR (public.current_user_role() = 'cliente' AND empresa_id = public.current_user_company_id())
  );

DROP POLICY IF EXISTS "alerts_select_policy" ON public.alerts;
CREATE POLICY "alerts_select_policy" ON public.alerts
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR public.analyst_can_read_company(empresa_id)
  );

-- =========================================================
-- 4. Restrição de responsavel_id em companies e obligations (FD-AUD-07)
-- =========================================================

DROP POLICY IF EXISTS "obligations_insert_policy" ON public.obligations;
CREATE POLICY "obligations_insert_policy" ON public.obligations
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND public.is_valid_operational_responsible(responsavel_id)
    AND (
      public.current_user_role() = 'admin'
      OR (
        public.current_user_role() = 'analista'
        AND public.analyst_owns_company(empresa_id)
        AND responsavel_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "obligations_update_policy" ON public.obligations;
CREATE POLICY "obligations_update_policy" ON public.obligations
  FOR UPDATE TO authenticated
  USING (
    NOT public.current_user_is_demo()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  )
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND public.is_valid_operational_responsible(responsavel_id)
    AND (
      public.current_user_role() = 'admin'
      OR (
        public.current_user_role() = 'analista'
        AND public.analyst_owns_company(empresa_id)
        AND responsavel_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "companies_insert_policy" ON public.companies;
CREATE POLICY "companies_insert_policy" ON public.companies
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND public.is_valid_operational_responsible(responsavel_id)
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND responsavel_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "companies_update_policy" ON public.companies;
CREATE POLICY "companies_update_policy" ON public.companies
  FOR UPDATE TO authenticated
  USING (
    NOT public.current_user_is_demo()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND responsavel_id = auth.uid())
    )
  )
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND public.is_valid_operational_responsible(responsavel_id)
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND responsavel_id = auth.uid())
    )
  );

-- =========================================================
-- 5. Hardening da RPC log_audit_event (FD-AUD-06)
-- =========================================================

CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_entidade TEXT,
  p_entidade_id UUID,
  p_acao TEXT,
  p_detalhes JSONB DEFAULT '{}'::JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_id UUID := auth.uid();
  actor_role public.user_role;
  actor_demo BOOLEAN;
  target_company_id UUID;
  normalized_details JSONB := COALESCE(p_detalhes, '{}'::JSONB);
BEGIN
  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.';
  END IF;

  SELECT papel, is_demo INTO actor_role, actor_demo
  FROM public.profiles
  WHERE id = actor_id;

  IF actor_demo THEN
    RAISE EXCEPTION 'Conta demonstrativa não pode registrar eventos de auditoria.';
  END IF;

  IF actor_role NOT IN ('admin', 'analista') THEN
    RAISE EXCEPTION 'Perfil sem permissão para registrar eventos de auditoria.';
  END IF;

  IF p_entidade NOT IN (
    'company',
    'obligation',
    'obligation_batch',
    'certificate',
    'document',
    'alert',
    'obligation_rule'
  ) THEN
    RAISE EXCEPTION 'Entidade de auditoria inválida.';
  END IF;

  IF p_acao NOT IN (
    'empresa_criada',
    'empresa_atualizada',
    'empresa_ativada',
    'empresa_desativada',
    'obrigacao_criada',
    'obrigacao_atualizada',
    'entrega_registrada',
    'geracao_mensal_executada',
    'certificado_cadastrado',
    'certificado_atualizado',
    'documento_recebido',
    'documento_classificado',
    'documento_lancado',
    'alerta_criado_por_regra',
    'alerta_processamento_simulado',
    'regra_criada',
    'regra_atualizada'
  ) THEN
    RAISE EXCEPTION 'Ação de auditoria não permitida.';
  END IF;

  IF octet_length(normalized_details::TEXT) > 4096 THEN
    RAISE EXCEPTION 'Payload de auditoria excede o limite de 4 KB.';
  END IF;

  IF actor_role = 'analista' THEN
    IF p_entidade = 'obligation_batch' THEN
      IF p_acao <> 'geracao_mensal_executada' OR p_entidade_id <> actor_id THEN
        RAISE EXCEPTION 'Acesso negado ao recurso auditado.';
      END IF;
    ELSIF p_entidade = 'company' THEN
      target_company_id := p_entidade_id;
    ELSIF p_entidade = 'obligation' THEN
      SELECT empresa_id INTO target_company_id FROM public.obligations WHERE id = p_entidade_id;
    ELSIF p_entidade = 'certificate' THEN
      SELECT empresa_id INTO target_company_id FROM public.certificates WHERE id = p_entidade_id;
    ELSIF p_entidade = 'document' THEN
      SELECT empresa_id INTO target_company_id FROM public.documents WHERE id = p_entidade_id;
    ELSIF p_entidade = 'alert' THEN
      SELECT empresa_id INTO target_company_id FROM public.alerts WHERE id = p_entidade_id;
    ELSE
      RAISE EXCEPTION 'Entidade não permitida para auditoria pelo perfil analista.';
    END IF;

    IF p_entidade <> 'obligation_batch'
      AND (target_company_id IS NULL OR NOT public.analyst_owns_company(target_company_id)) THEN
      RAISE EXCEPTION 'Acesso negado ao recurso auditado.';
    END IF;
  END IF;

  INSERT INTO public.audit_events (entidade, entidade_id, acao, ator, detalhes)
  VALUES (p_entidade, p_entidade_id, p_acao, actor_id, normalized_details);
END;
$$;

-- =========================================================
-- 6. Privilégios de execução das novas funções
-- =========================================================

REVOKE ALL ON FUNCTION public.is_valid_operational_responsible(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.analyst_can_read_company(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_operational_analysts() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.log_audit_event(TEXT, UUID, TEXT, JSONB) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_valid_operational_responsible(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.analyst_can_read_company(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_operational_analysts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_audit_event(TEXT, UUID, TEXT, JSONB) TO authenticated;
