import { createClient } from "@supabase/supabase-js";
import WebSocket from "ws";
if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = WebSocket as unknown as typeof globalThis.WebSocket;
}
import { describe, expect, it } from "vitest";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const adminPassword = process.env.FISCALDESK_ADMIN_PASSWORD;
const demoPassword =
  process.env.FISCALDESK_DEMO_PASSWORD || process.env.DEMO_DEFAULT_PASSWORD;

const hasLiveSupabase = Boolean(supabaseUrl && supabaseAnonKey && adminPassword && demoPassword);

async function signInAs(email: string, password: string) {
  const client = createClient(supabaseUrl!, supabaseAnonKey!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error) {
    throw new Error(`Falha ao autenticar ${email}: ${error.message}`);
  }
  return client;
}

describe.skipIf(!hasLiveSupabase)("Isolamento RLS por perfil no Supabase", () => {
  it("permite que o administrador enxergue todas as 12 empresas demonstrativas", async () => {
    const admin = await signInAs("admin@exemplo.com.br", adminPassword!);
    const { data, error } = await admin.from("companies").select("id");
    expect(error).toBeNull();
    expect(data?.length).toBeGreaterThanOrEqual(12);
  });

  it("isola o analista estritamente às empresas sob sua responsabilidade e bloqueia e-mails de terceiros", async () => {
    const ana = await signInAs("ana.lima@exemplo.com.br", adminPassword!);
    const { data, error } = await ana.from("companies").select("id, responsavel_id");
    expect(error).toBeNull();
    expect(data?.length).toBeGreaterThan(0);
    expect(data?.every((c) => c.responsavel_id === "11111111-1111-4111-8111-111111111102")).toBe(
      true
    );

    // Analista lê apenas o próprio registro direto em profiles (sem e-mails de colegas/clientes)
    const { data: profiles } = await ana.from("profiles").select("id");
    expect(profiles).toHaveLength(1);
    expect(profiles?.[0]?.id).toBe("11111111-1111-4111-8111-111111111102");
  });

  it("isola o cliente à própria empresa e bloqueia leitura de alertas internos", async () => {
    const cliente = await signInAs("cliente.alvorada@exemplo.com.br", adminPassword!);
    const { data: companies, error: compErr } = await cliente.from("companies").select("id");
    expect(compErr).toBeNull();
    expect(companies).toHaveLength(1);
    expect(companies?.[0]?.id).toBe("22222222-2222-4222-8222-222222222201");

    // Tentativa direta de IDOR em empresa de terceiro deve retornar vazio
    const { data: foreignCompany } = await cliente
      .from("companies")
      .select("id")
      .eq("id", "22222222-2222-4222-8222-222222222202");
    expect(foreignCompany).toHaveLength(0);

    // Cliente não acessa alertas internos
    const { data: alerts } = await cliente.from("alerts").select("id");
    expect(alerts).toHaveLength(0);
  });

  it("impede escalonamento de privilégio na tabela profiles", async () => {
    const cliente = await signInAs("cliente.alvorada@exemplo.com.br", adminPassword!);
    const { error } = await cliente
      .from("profiles")
      .update({ papel: "admin" })
      .eq("id", "11111111-1111-4111-8111-111111111105");
    expect(error).not.toBeNull();
  });

  it("bloqueia dump de profiles, audit_events, obligation_rules e mutações pelas contas demo", async () => {
    const demo = await signInAs("demo@exemplo.com.br", demoPassword!);
    const { data: deletedCompanies } = await demo
      .from("companies")
      .delete()
      .eq("id", "22222222-2222-4222-8222-222222222201")
      .select("id");
    expect(deletedCompanies ?? []).toHaveLength(0);

    const { error: ruleError } = await demo.from("obligation_rules").insert({
      regime_tributario: "mei",
      tipo_obrigacao: "outra",
      dia_vencimento: 15,
      ativo: true,
      descricao: "Tentativa bloqueada",
    });
    expect(ruleError).not.toBeNull();

    // FD-AUD-03: demo não pode extrair perfis de terceiros, audit_events nem obligation_rules
    const { data: demoProfiles } = await demo.from("profiles").select("id");
    expect(demoProfiles).toHaveLength(1);

    const { data: demoAudits } = await demo.from("audit_events").select("id");
    expect(demoAudits ?? []).toHaveLength(0);

    const { data: demoRules } = await demo.from("obligation_rules").select("id");
    expect(demoRules ?? []).toHaveLength(0);
  });

  it("impede que analista exclua obrigações, certificados ou atribua responsavel_id de terceiros", async () => {
    const ana = await signInAs("ana.lima@exemplo.com.br", adminPassword!);
    const { data: deletedObs } = await ana
      .from("obligations")
      .delete()
      .eq("empresa_id", "22222222-2222-4222-8222-222222222201")
      .select("id");
    expect(deletedObs ?? []).toHaveLength(0);

    const { data: deletedCerts } = await ana
      .from("certificates")
      .delete()
      .eq("empresa_id", "22222222-2222-4222-8222-222222222201")
      .select("id");
    expect(deletedCerts ?? []).toHaveLength(0);

    // FD-AUD-07: analista não pode atribuir obrigação a outro responsável
    const { error: wrongOwnerErr } = await ana.from("obligations").insert({
      empresa_id: "22222222-2222-4222-8222-222222222201",
      tipo: "outra",
      competencia: "09/2027",
      vencimento: "2027-10-20",
      status: "pendente",
      responsavel_id: "11111111-1111-4111-8111-111111111103",
    });
    expect(wrongOwnerErr).not.toBeNull();
  });

  it("impede inserção direta, ações forjadas e auditoria em empresa de terceiro", async () => {
    const ana = await signInAs("ana.lima@exemplo.com.br", adminPassword!);
    const { error: directErr } = await ana.from("audit_events").insert({
      entidade: "company",
      entidade_id: "22222222-2222-4222-8222-222222222202",
      acao: "evento_forjado",
      ator: "11111111-1111-4111-8111-111111111102",
    });
    expect(directErr).not.toBeNull();

    const { error: rpcErr } = await ana.rpc("log_audit_event", {
      p_entidade: "company",
      p_entidade_id: "22222222-2222-4222-8222-222222222202",
      p_acao: "empresa_atualizada",
      p_detalhes: {},
    });
    expect(rpcErr).not.toBeNull();

    // FD-AUD-06: ação fora da allowlist deve ser rejeitada mesmo em empresa própria
    const { error: badActionErr } = await ana.rpc("log_audit_event", {
      p_entidade: "company",
      p_entidade_id: "22222222-2222-4222-8222-222222222201",
      p_acao: "acao_arbitraria_forjada",
      p_detalhes: {},
    });
    expect(badActionErr).not.toBeNull();
  });
});
