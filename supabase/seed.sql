-- Massa de dados demonstrativa (100% fictícia) para o FiscalDesk
-- Pré-requisito: executar `npm run db:provision` para criar os 6 usuários em auth.users
-- com os UUIDs determinísticos abaixo antes de aplicar este seed.
--
-- Usuários demonstrativos (@exemplo.com.br):
--   Admin:       11111111-1111-4111-8111-111111111101 | admin@exemplo.com.br
--   Analista 1:  11111111-1111-4111-8111-111111111102 | ana.lima@exemplo.com.br
--   Analista 2:  11111111-1111-4111-8111-111111111103 | bruno.costa@exemplo.com.br
--   Analista 3:  11111111-1111-4111-8111-111111111104 | carla.mendes@exemplo.com.br
--   Cliente:            11111111-1111-4111-8111-111111111105 | cliente.alvorada@exemplo.com.br
--   Demo Admin (RO):    11111111-1111-4111-8111-111111111106 | demo@exemplo.com.br
--   Demo Analista (RO): 11111111-1111-4111-8111-111111111107 | demo.analista@exemplo.com.br
--   Demo Cliente (RO):  11111111-1111-4111-8111-111111111108 | demo.cliente@exemplo.com.br

-- 1. Perfis (espelhando os usuários provisionados no Supabase Auth)
INSERT INTO public.profiles (id, nome, email, papel, empresa_id, is_demo)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Nando Rocha', 'admin@exemplo.com.br', 'admin', NULL, FALSE),
  ('11111111-1111-4111-8111-111111111102', 'Ana Lima', 'ana.lima@exemplo.com.br', 'analista', NULL, FALSE),
  ('11111111-1111-4111-8111-111111111103', 'Bruno Costa', 'bruno.costa@exemplo.com.br', 'analista', NULL, FALSE),
  ('11111111-1111-4111-8111-111111111104', 'Carla Mendes', 'carla.mendes@exemplo.com.br', 'analista', NULL, FALSE),
  ('11111111-1111-4111-8111-111111111105', 'Marcos Vieira (Cliente DEMO)', 'cliente.alvorada@exemplo.com.br', 'cliente', NULL, FALSE),
  ('11111111-1111-4111-8111-111111111106', 'Visitante Demonstração (Admin)', 'demo@exemplo.com.br', 'admin', NULL, TRUE),
  ('11111111-1111-4111-8111-111111111107', 'Visitante Demonstração (Analista)', 'demo.analista@exemplo.com.br', 'analista', NULL, TRUE),
  ('11111111-1111-4111-8111-111111111108', 'Visitante Demonstração (Cliente)', 'demo.cliente@exemplo.com.br', 'cliente', NULL, TRUE)
ON CONFLICT (id) DO UPDATE SET
  nome = EXCLUDED.nome,
  papel = EXCLUDED.papel,
  is_demo = EXCLUDED.is_demo;

-- 2. 12 Empresas fictícias (CNPJs claramente demonstrativos, sem representar documentos reais)
INSERT INTO public.companies (id, razao_social, cnpj, regime_tributario, segmento, responsavel_id, ativo)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'Alvorada Comércio (DEMO)', '00.000.101/0001-00', 'simples', 'Comércio Varejista', '11111111-1111-4111-8111-111111111102', TRUE),
  ('22222222-2222-4222-8222-222222222202', 'Norte Sul Serviços (DEMO)', '00.000.102/0001-00', 'presumido', 'Prestação de Serviços', '11111111-1111-4111-8111-111111111103', TRUE),
  ('22222222-2222-4222-8222-222222222203', 'Horizonte Tecnologia (DEMO)', '00.000.103/0001-00', 'real', 'Desenvolvimento de Software', '11111111-1111-4111-8111-111111111102', TRUE),
  ('22222222-2222-4222-8222-222222222204', 'Estrela Logística (DEMO)', '00.000.104/0001-00', 'real', 'Transporte e Logística', '11111111-1111-4111-8111-111111111104', TRUE),
  ('22222222-2222-4222-8222-222222222205', 'Sertão Alimentos (DEMO)', '00.000.105/0001-00', 'simples', 'Alimentação e Bebidas', '11111111-1111-4111-8111-111111111103', TRUE),
  ('22222222-2222-4222-8222-222222222206', 'Atlântico Indústria (DEMO)', '00.000.106/0001-00', 'real', 'Indústria Metalúrgica', '11111111-1111-4111-8111-111111111104', TRUE),
  ('22222222-2222-4222-8222-222222222207', 'Solar Engenharia (DEMO)', '00.000.107/0001-00', 'presumido', 'Construção e Engenharia', '11111111-1111-4111-8111-111111111102', TRUE),
  ('22222222-2222-4222-8222-222222222208', 'Verde Vale Farmácia (DEMO)', '00.000.108/0001-00', 'simples', 'Saúde e Farmácia', '11111111-1111-4111-8111-111111111103', TRUE),
  ('22222222-2222-4222-8222-222222222209', 'Pontal Consultoria (DEMO)', '00.000.109/0001-00', 'presumido', 'Consultoria Empresarial', '11111111-1111-4111-8111-111111111104', TRUE),
  ('22222222-2222-4222-8222-222222222210', 'Oficina Central MEI (DEMO)', '00.000.110/0001-00', 'mei', 'Manutenção Automotiva', '11111111-1111-4111-8111-111111111102', TRUE),
  ('22222222-2222-4222-8222-222222222211', 'Ateliê Brisa MEI (DEMO)', '00.000.111/0001-00', 'mei', 'Design e Personalizados', '11111111-1111-4111-8111-111111111103', TRUE),
  ('22222222-2222-4222-8222-222222222212', 'Mirante Distribuidora (DEMO)', '00.000.112/0001-00', 'presumido', 'Distribuição Atacadista', '11111111-1111-4111-8111-111111111104', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Vincula os usuários cliente (operacional e demo somente leitura) à empresa Alvorada Comércio (DEMO)
UPDATE public.profiles
SET empresa_id = '22222222-2222-4222-8222-222222222201'
WHERE id IN (
  '11111111-1111-4111-8111-111111111105',
  '11111111-1111-4111-8111-111111111108'
);

-- 3. Regras configuráveis demonstrativas de geração de obrigações (não representam calendário oficial)
INSERT INTO public.obligation_rules (regime_tributario, tipo_obrigacao, dia_vencimento, ativo, descricao)
VALUES
  ('mei', 'das', 20, TRUE, 'Exemplo configurável: DAS mensal para empresas MEI.'),
  ('simples', 'das', 20, TRUE, 'Exemplo configurável: Apuração mensal DAS do Simples Nacional.'),
  ('simples', 'folha', 7, TRUE, 'Exemplo configurável: Fechamento de folha e encargos mensais.'),
  ('presumido', 'dctfweb', 15, TRUE, 'Exemplo configurável: Declaração DCTFWeb para Lucro Presumido.'),
  ('presumido', 'iss', 10, TRUE, 'Exemplo configurável: Apuração municipal de ISS.'),
  ('presumido', 'irpj', 28, TRUE, 'Exemplo configurável: Apuração de IRPJ no Lucro Presumido.'),
  ('real', 'dctfweb', 15, TRUE, 'Exemplo configurável: Declaração DCTFWeb para Lucro Real.'),
  ('real', 'sped_fiscal', 15, TRUE, 'Exemplo configurável: Escrituração SPED Fiscal (EFD ICMS/IPI).'),
  ('real', 'sped_contribuicoes', 14, TRUE, 'Exemplo configurável: Escrituração SPED Contribuições.'),
  ('real', 'folha', 7, TRUE, 'Exemplo configurável: Fechamento de folha mensal para Lucro Real.')
ON CONFLICT (regime_tributario, tipo_obrigacao) DO NOTHING;

-- 4. Obrigações em 3 competências (10/2026, 11/2026, 12/2026)
INSERT INTO public.obligations (empresa_id, tipo, competencia, vencimento, status, responsavel_id, entregue_em, observacoes)
VALUES
  -- Competência 10/2026 (majoritariamente entregues)
  ('22222222-2222-4222-8222-222222222201', 'das', '10/2026', '2026-11-20', 'entregue', '11111111-1111-4111-8111-111111111102', '2026-11-18 14:20:00-03', 'Guia conferida e transmitida no prazo.'),
  ('22222222-2222-4222-8222-222222222201', 'folha', '10/2026', '2026-11-07', 'entregue', '11111111-1111-4111-8111-111111111102', '2026-11-06 16:05:00-03', 'Folha fechada sem divergências.'),
  ('22222222-2222-4222-8222-222222222202', 'dctfweb', '10/2026', '2026-11-15', 'entregue', '11111111-1111-4111-8111-111111111103', '2026-11-14 11:30:00-03', 'Recibo arquivado.'),
  ('22222222-2222-4222-8222-222222222202', 'iss', '10/2026', '2026-11-10', 'entregue', '11111111-1111-4111-8111-111111111103', '2026-11-11 09:40:00-03', 'Entregue com 1 dia de atraso após envio tardio das notas.'),
  ('22222222-2222-4222-8222-222222222203', 'sped_fiscal', '10/2026', '2026-11-15', 'entregue', '11111111-1111-4111-8111-111111111102', '2026-11-13 17:15:00-03', 'Arquivo validado no PVA.'),
  ('22222222-2222-4222-8222-222222222204', 'sped_contribuicoes', '10/2026', '2026-11-14', 'entregue', '11111111-1111-4111-8111-111111111104', '2026-11-12 10:10:00-03', NULL),
  ('22222222-2222-4222-8222-222222222205', 'das', '10/2026', '2026-11-20', 'entregue', '11111111-1111-4111-8111-111111111103', '2026-11-19 15:00:00-03', NULL),
  ('22222222-2222-4222-8222-222222222206', 'sped_fiscal', '10/2026', '2026-11-15', 'entregue', '11111111-1111-4111-8111-111111111104', '2026-11-15 16:45:00-03', NULL),

  -- Competência 11/2026 (mês em execução — mistura de atrasadas, vencendo hoje, em andamento, pendentes e entregues)
  ('22222222-2222-4222-8222-222222222201', 'das', '11/2026', '2026-12-05', 'atrasada', '11111111-1111-4111-8111-111111111102', NULL, 'Aguardando notas fiscais de saída do cliente.'),
  ('22222222-2222-4222-8222-222222222201', 'folha', '11/2026', '2026-12-07', 'entregue', '11111111-1111-4111-8111-111111111102', '2026-12-05 15:10:00-03', 'Processada no prazo.'),
  ('22222222-2222-4222-8222-222222222202', 'dctfweb', '11/2026', '2026-12-15', 'pendente', '11111111-1111-4111-8111-111111111103', NULL, 'Conferência final agendada para hoje.'),
  ('22222222-2222-4222-8222-222222222202', 'iss', '11/2026', '2026-12-10', 'atrasada', '11111111-1111-4111-8111-111111111103', NULL, 'Pendência de retificação de NFS-e.'),
  ('22222222-2222-4222-8222-222222222203', 'sped_fiscal', '11/2026', '2026-12-15', 'em_andamento', '11111111-1111-4111-8111-111111111102', NULL, 'Em validação no PVA.'),
  ('22222222-2222-4222-8222-222222222203', 'dctfweb', '11/2026', '2026-12-15', 'entregue', '11111111-1111-4111-8111-111111111102', '2026-12-14 10:25:00-03', 'Transmitida antecipadamente.'),
  ('22222222-2222-4222-8222-222222222204', 'sped_contribuicoes', '11/2026', '2026-12-14', 'atrasada', '11111111-1111-4111-8111-111111111104', NULL, 'Divergência em créditos de frete em análise.'),
  ('22222222-2222-4222-8222-222222222204', 'folha', '11/2026', '2026-12-07', 'entregue', '11111111-1111-4111-8111-111111111104', '2026-12-06 18:00:00-03', NULL),
  ('22222222-2222-4222-8222-222222222205', 'das', '11/2026', '2026-12-20', 'em_andamento', '11111111-1111-4111-8111-111111111103', NULL, 'Importando extratos bancários.'),
  ('22222222-2222-4222-8222-222222222206', 'sped_fiscal', '11/2026', '2026-12-17', 'pendente', '11111111-1111-4111-8111-111111111104', NULL, NULL),
  ('22222222-2222-4222-8222-222222222207', 'irpj', '11/2026', '2026-12-28', 'pendente', '11111111-1111-4111-8111-111111111102', NULL, NULL),
  ('22222222-2222-4222-8222-222222222208', 'das', '11/2026', '2026-12-20', 'entregue', '11111111-1111-4111-8111-111111111103', '2026-12-12 13:15:00-03', NULL),
  ('22222222-2222-4222-8222-222222222209', 'iss', '11/2026', '2026-12-18', 'em_andamento', '11111111-1111-4111-8111-111111111104', NULL, NULL),
  ('22222222-2222-4222-8222-222222222210', 'das', '11/2026', '2026-12-20', 'entregue', '11111111-1111-4111-8111-111111111102', '2026-12-10 09:00:00-03', NULL),
  ('22222222-2222-4222-8222-222222222211', 'das', '11/2026', '2026-12-20', 'pendente', '11111111-1111-4111-8111-111111111103', NULL, NULL),

  -- Competência 12/2026 (próxima competência agendada)
  ('22222222-2222-4222-8222-222222222201', 'das', '12/2026', '2027-01-20', 'pendente', '11111111-1111-4111-8111-111111111102', NULL, NULL),
  ('22222222-2222-4222-8222-222222222202', 'dctfweb', '12/2026', '2027-01-15', 'pendente', '11111111-1111-4111-8111-111111111103', NULL, NULL),
  ('22222222-2222-4222-8222-222222222203', 'sped_fiscal', '12/2026', '2027-01-15', 'pendente', '11111111-1111-4111-8111-111111111102', NULL, NULL),
  ('22222222-2222-4222-8222-222222222204', 'sped_contribuicoes', '12/2026', '2027-01-14', 'pendente', '11111111-1111-4111-8111-111111111104', NULL, NULL)
ON CONFLICT (empresa_id, competencia, tipo) DO NOTHING;

-- 5. Certificados digitais (vencidos, vencendo em <=15d, <=30d e validade distante)
INSERT INTO public.certificates (id, empresa_id, tipo, titular, validade)
VALUES
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', 'a1', 'Alvorada Comércio (DEMO)', '2026-12-27'),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222202', 'a1', 'Norte Sul Serviços (DEMO)', '2027-01-11'),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222203', 'a3', 'Horizonte Tecnologia (DEMO)', '2027-01-16'),
  ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222204', 'a1', 'Estrela Logística (DEMO)', '2026-11-30'),
  ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222205', 'a1', 'Sertão Alimentos (DEMO)', '2026-12-08'),
  ('33333333-3333-4333-8333-333333333306', '22222222-2222-4222-8222-222222222206', 'a3', 'Atlântico Indústria (DEMO)', '2027-06-15'),
  ('33333333-3333-4333-8333-333333333307', '22222222-2222-4222-8222-222222222207', 'a1', 'Solar Engenharia (DEMO)', '2027-08-22'),
  ('33333333-3333-4333-8333-333333333308', '22222222-2222-4222-8222-222222222208', 'a1', 'Verde Vale Farmácia (DEMO)', '2027-09-10')
ON CONFLICT (id) DO NOTHING;

-- 6. Documentos recebidos
INSERT INTO public.documents (id, empresa_id, nome, tipo, origem, status)
VALUES
  ('44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222201', 'NFE_saidas_novembro_2026.zip', 'nota', 'portal', 'recebido'),
  ('44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222202', 'extrato_bancario_nov_2026.pdf', 'extrato', 'email', 'classificado'),
  ('44444444-4444-4444-8444-444444444403', '22222222-2222-4222-8222-222222222203', 'folha_pagamento_11_2026.pdf', 'folha', 'portal', 'lancado'),
  ('44444444-4444-4444-8444-444444444404', '22222222-2222-4222-8222-222222222204', 'guia_inss_novembro.pdf', 'guia', 'whatsapp', 'recebido'),
  ('44444444-4444-4444-8444-444444444405', '22222222-2222-4222-8222-222222222205', 'NF_fornecedores_lote_03.pdf', 'nota', 'whatsapp', 'classificado')
ON CONFLICT (id) DO NOTHING;

-- 7. Alertas demonstrativos
INSERT INTO public.alerts (id, empresa_id, canal, mensagem, status, agendado_para, enviado_em)
VALUES
  ('55555555-5555-4555-8555-555555555501', '22222222-2222-4222-8222-222222222201', 'whatsapp', 'Olá! Identificamos que existe uma obrigação DAS da Alvorada Comércio (DEMO) em atraso. Consulte o FiscalDesk para verificar os detalhes.', 'agendado', '2026-12-15 09:00:00-03', NULL),
  ('55555555-5555-4555-8555-555555555502', '22222222-2222-4222-8222-222222222201', 'email', 'Aviso demonstrativo: o certificado digital A1 da Alvorada Comércio (DEMO) vence em 27/12/2026.', 'enviado', '2026-12-12 08:30:00-03', '2026-12-12 08:31:00-03'),
  ('55555555-5555-4555-8555-555555555503', '22222222-2222-4222-8222-222222222204', 'whatsapp', 'Aviso demonstrativo: o certificado digital A1 da Estrela Logística (DEMO) encontra-se vencido desde 30/11/2026.', 'agendado', '2026-12-15 10:00:00-03', NULL)
ON CONFLICT (id) DO NOTHING;

-- 8. Evento inicial de auditoria
INSERT INTO public.audit_events (id, entidade, entidade_id, acao, ator, detalhes)
VALUES
  ('66666666-6666-4666-8666-666666666601', 'system', '11111111-1111-4111-8111-111111111101', 'seed_inicializado', '11111111-1111-4111-8111-111111111101', '{"empresas": 12, "competencias": ["10/2026", "11/2026", "12/2026"]}'::jsonb)
ON CONFLICT (id) DO NOTHING;
