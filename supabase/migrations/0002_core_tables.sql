-- Tabelas principais, restrições de integridade e triggers de timestamp

CREATE OR REPLACE FUNCTION public.set_atualizado_em()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.atualizado_em = NOW();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL CHECK (char_length(trim(nome)) >= 2),
  email TEXT NOT NULL UNIQUE CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  papel public.user_role NOT NULL DEFAULT 'cliente',
  empresa_id UUID NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  razao_social TEXT NOT NULL CHECK (char_length(trim(razao_social)) >= 2),
  cnpj TEXT NOT NULL UNIQUE CHECK (char_length(trim(cnpj)) >= 14),
  regime_tributario public.tax_regime NOT NULL,
  segmento TEXT NOT NULL CHECK (char_length(trim(segmento)) >= 2),
  responsavel_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'profiles_empresa_id_fkey'
      AND table_name = 'profiles'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_empresa_id_fkey
      FOREIGN KEY (empresa_id) REFERENCES public.companies(id) ON DELETE SET NULL;
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.obligation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  regime_tributario public.tax_regime NOT NULL,
  tipo_obrigacao public.obligation_type NOT NULL,
  dia_vencimento SMALLINT NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 31),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  descricao TEXT NOT NULL DEFAULT '',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT obligation_rules_regime_tipo_unique UNIQUE (regime_tributario, tipo_obrigacao)
);

CREATE TABLE IF NOT EXISTS public.obligations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  tipo public.obligation_type NOT NULL,
  competencia TEXT NOT NULL CHECK (competencia ~ '^(0[1-9]|1[0-2])/[0-9]{4}$'),
  vencimento DATE NOT NULL,
  status public.obligation_status NOT NULL DEFAULT 'pendente',
  responsavel_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  entregue_em TIMESTAMPTZ NULL,
  observacoes TEXT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT obligations_empresa_competencia_tipo_unique UNIQUE (empresa_id, competencia, tipo),
  CONSTRAINT obligations_entregue_consistencia CHECK (
    (status = 'entregue' AND entregue_em IS NOT NULL)
    OR (status <> 'entregue')
  )
);

CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  tipo public.certificate_type NOT NULL,
  titular TEXT NOT NULL CHECK (char_length(trim(titular)) >= 2),
  validade DATE NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  nome TEXT NOT NULL CHECK (char_length(trim(nome)) >= 2),
  tipo public.document_type NOT NULL DEFAULT 'outro',
  origem public.document_origin NOT NULL DEFAULT 'portal',
  status public.document_status NOT NULL DEFAULT 'recebido',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  canal public.alert_channel NOT NULL,
  mensagem TEXT NOT NULL CHECK (char_length(trim(mensagem)) >= 5),
  status public.alert_status NOT NULL DEFAULT 'agendado',
  agendado_para TIMESTAMPTZ NOT NULL,
  enviado_em TIMESTAMPTZ NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entidade TEXT NOT NULL CHECK (char_length(trim(entidade)) >= 2),
  entidade_id UUID NOT NULL,
  acao TEXT NOT NULL CHECK (char_length(trim(acao)) >= 2),
  ator UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  detalhes JSONB NOT NULL DEFAULT '{}'::jsonb,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_profiles_atualizado_em ON public.profiles;
CREATE TRIGGER trg_profiles_atualizado_em
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

DROP TRIGGER IF EXISTS trg_companies_atualizado_em ON public.companies;
CREATE TRIGGER trg_companies_atualizado_em
  BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

DROP TRIGGER IF EXISTS trg_obligation_rules_atualizado_em ON public.obligation_rules;
CREATE TRIGGER trg_obligation_rules_atualizado_em
  BEFORE UPDATE ON public.obligation_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

DROP TRIGGER IF EXISTS trg_obligations_atualizado_em ON public.obligations;
CREATE TRIGGER trg_obligations_atualizado_em
  BEFORE UPDATE ON public.obligations
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

DROP TRIGGER IF EXISTS trg_certificates_atualizado_em ON public.certificates;
CREATE TRIGGER trg_certificates_atualizado_em
  BEFORE UPDATE ON public.certificates
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

DROP TRIGGER IF EXISTS trg_documents_atualizado_em ON public.documents;
CREATE TRIGGER trg_documents_atualizado_em
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();
