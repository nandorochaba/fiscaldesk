-- Políticas de Row Level Security (RLS) e proteção contra escalonamento de privilégios

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT papel FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_user_company_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT empresa_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_user_is_demo()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT is_demo FROM public.profiles WHERE id = auth.uid()), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.analyst_owns_company(target_company_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.companies
    WHERE id = target_company_id
      AND responsavel_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_role public.user_role;
  actor_demo BOOLEAN;
BEGIN
  -- Permite execuções administrativas diretas via migração ou service_role (auth.uid() nulo)
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT papel, is_demo INTO actor_role, actor_demo
  FROM public.profiles
  WHERE id = auth.uid();

  IF actor_demo THEN
    RAISE EXCEPTION 'Conta demonstrativa não pode alterar perfis de usuário.';
  END IF;

  IF actor_role <> 'admin' THEN
    IF NEW.papel IS DISTINCT FROM OLD.papel
      OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id
      OR NEW.is_demo IS DISTINCT FROM OLD.is_demo THEN
      RAISE EXCEPTION 'Alteração de papel ou vínculo empresarial não permitida.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Habilita RLS em todas as tabelas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obligation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.obligations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

-- =====================
-- PROFILES
-- =====================
CREATE POLICY "profiles_select_policy" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'analista' AND papel IN ('admin', 'analista'))
  );

CREATE POLICY "profiles_insert_admin_only" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
  );

CREATE POLICY "profiles_update_policy" ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    NOT public.current_user_is_demo()
    AND (id = auth.uid() OR public.current_user_role() = 'admin')
  )
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND (id = auth.uid() OR public.current_user_role() = 'admin')
  );

CREATE POLICY "profiles_delete_admin_only" ON public.profiles
  FOR DELETE TO authenticated
  USING (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
    AND id <> auth.uid()
  );

-- =====================
-- COMPANIES
-- =====================
CREATE POLICY "companies_select_policy" ON public.companies
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'analista' AND responsavel_id = auth.uid())
    OR (public.current_user_role() = 'cliente' AND id = public.current_user_company_id())
  );

CREATE POLICY "companies_insert_policy" ON public.companies
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND responsavel_id = auth.uid())
    )
  );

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
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND responsavel_id = auth.uid())
    )
  );

CREATE POLICY "companies_delete_policy" ON public.companies
  FOR DELETE TO authenticated
  USING (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
  );

-- =====================
-- OBLIGATION_RULES
-- =====================
CREATE POLICY "obligation_rules_select_policy" ON public.obligation_rules
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() IN ('admin', 'analista')
  );

CREATE POLICY "obligation_rules_insert_admin_only" ON public.obligation_rules
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
  );

CREATE POLICY "obligation_rules_update_admin_only" ON public.obligation_rules
  FOR UPDATE TO authenticated
  USING (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
  )
  WITH CHECK (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
  );

CREATE POLICY "obligation_rules_delete_admin_only" ON public.obligation_rules
  FOR DELETE TO authenticated
  USING (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
  );

-- =====================
-- OBLIGATIONS
-- =====================
CREATE POLICY "obligations_select_policy" ON public.obligations
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    OR (public.current_user_role() = 'cliente' AND empresa_id = public.current_user_company_id())
  );

CREATE POLICY "obligations_insert_policy" ON public.obligations
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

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
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

CREATE POLICY "obligations_delete_policy" ON public.obligations
  FOR DELETE TO authenticated
  USING (
    NOT public.current_user_is_demo()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

-- =====================
-- CERTIFICATES
-- =====================
CREATE POLICY "certificates_select_policy" ON public.certificates
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    OR (public.current_user_role() = 'cliente' AND empresa_id = public.current_user_company_id())
  );

CREATE POLICY "certificates_insert_policy" ON public.certificates
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

CREATE POLICY "certificates_update_policy" ON public.certificates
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
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

CREATE POLICY "certificates_delete_policy" ON public.certificates
  FOR DELETE TO authenticated
  USING (
    NOT public.current_user_is_demo()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

-- =====================
-- DOCUMENTS
-- =====================
CREATE POLICY "documents_select_policy" ON public.documents
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    OR (public.current_user_role() = 'cliente' AND empresa_id = public.current_user_company_id())
  );

CREATE POLICY "documents_insert_policy" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

CREATE POLICY "documents_update_policy" ON public.documents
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
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

CREATE POLICY "documents_delete_policy" ON public.documents
  FOR DELETE TO authenticated
  USING (
    NOT public.current_user_is_demo()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

-- =====================
-- ALERTS
-- =====================
CREATE POLICY "alerts_select_policy" ON public.alerts
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
  );

CREATE POLICY "alerts_insert_policy" ON public.alerts
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

CREATE POLICY "alerts_update_policy" ON public.alerts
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
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'analista' AND public.analyst_owns_company(empresa_id))
    )
  );

CREATE POLICY "alerts_delete_policy" ON public.alerts
  FOR DELETE TO authenticated
  USING (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
  );

-- =====================
-- AUDIT_EVENTS
-- =====================
CREATE POLICY "audit_events_select_policy" ON public.audit_events
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'analista' AND ator = auth.uid())
  );

CREATE POLICY "audit_events_insert_policy" ON public.audit_events
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.current_user_is_demo()
    AND public.current_user_role() IN ('admin', 'analista')
    AND ator = auth.uid()
  );
