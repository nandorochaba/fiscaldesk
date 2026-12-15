-- Endurecimento de segurança (RLS, privilégios de roles, auditoria via RPC e proteção de perfil)

-- 1. Atualiza trigger anti-escalonamento para também impedir alteração direta de e-mail por não-admins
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
      OR NEW.is_demo IS DISTINCT FROM OLD.is_demo
      OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Alteração de papel, e-mail ou vínculo empresarial não permitida.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Restringe DELETE em obligations, certificates e documents exclusivamente ao administrador não-demo
DROP POLICY IF EXISTS "obligations_delete_policy" ON public.obligations;
CREATE POLICY "obligations_delete_policy" ON public.obligations
  FOR DELETE TO authenticated
  USING (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
  );

DROP POLICY IF EXISTS "certificates_delete_policy" ON public.certificates;
CREATE POLICY "certificates_delete_policy" ON public.certificates
  FOR DELETE TO authenticated
  USING (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
  );

DROP POLICY IF EXISTS "documents_delete_policy" ON public.documents;
CREATE POLICY "documents_delete_policy" ON public.documents
  FOR DELETE TO authenticated
  USING (
    public.current_user_role() = 'admin'
    AND NOT public.current_user_is_demo()
  );

-- 3. Remove INSERT direto em audit_events para usuários autenticados e cria RPC controlada
DROP POLICY IF EXISTS "audit_events_insert_policy" ON public.audit_events;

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

  IF actor_role = 'analista' THEN
    IF p_entidade = 'company' THEN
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

    IF target_company_id IS NULL OR NOT public.analyst_owns_company(target_company_id) THEN
      RAISE EXCEPTION 'Acesso negado ao recurso auditado.';
    END IF;
  END IF;

  INSERT INTO public.audit_events (entidade, entidade_id, acao, ator, detalhes)
  VALUES (p_entidade, p_entidade_id, p_acao, actor_id, COALESCE(p_detalhes, '{}'::JSONB));
END;
$$;

-- 4. Endurece privilégios SQL padrão de anon, PUBLIC e authenticated
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.audit_events FROM authenticated;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_company_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_is_demo() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.analyst_owns_company(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.log_audit_event(TEXT, UUID, TEXT, JSONB) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_company_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_is_demo() TO authenticated;
GRANT EXECUTE ON FUNCTION public.analyst_owns_company(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_audit_event(TEXT, UUID, TEXT, JSONB) TO authenticated;
