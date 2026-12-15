-- Extensões e tipos enumerados do FiscalDesk

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('admin', 'analista', 'cliente');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tax_regime') THEN
    CREATE TYPE public.tax_regime AS ENUM ('simples', 'presumido', 'real', 'mei');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'obligation_type') THEN
    CREATE TYPE public.obligation_type AS ENUM (
      'das',
      'dctfweb',
      'sped_fiscal',
      'sped_contribuicoes',
      'folha',
      'irpj',
      'iss',
      'outra'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'obligation_status') THEN
    CREATE TYPE public.obligation_status AS ENUM (
      'pendente',
      'em_andamento',
      'entregue',
      'atrasada'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'certificate_type') THEN
    CREATE TYPE public.certificate_type AS ENUM ('a1', 'a3');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'document_type') THEN
    CREATE TYPE public.document_type AS ENUM ('nota', 'extrato', 'folha', 'guia', 'outro');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'document_origin') THEN
    CREATE TYPE public.document_origin AS ENUM ('portal', 'whatsapp', 'email');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'document_status') THEN
    CREATE TYPE public.document_status AS ENUM ('recebido', 'classificado', 'lancado');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'alert_channel') THEN
    CREATE TYPE public.alert_channel AS ENUM ('whatsapp', 'email');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'alert_status') THEN
    CREATE TYPE public.alert_status AS ENUM ('agendado', 'enviado', 'falhou');
  END IF;
END
$$;
