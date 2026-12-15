import { createClient } from "@supabase/supabase-js";
import WebSocket from "ws";
if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = WebSocket as unknown as typeof globalThis.WebSocket;
}
import { describe, expect, it } from "vitest";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const demoPassword = process.env.FISCALDESK_DEMO_PASSWORD || "FiscalDesk@2026";

const hasLiveSupabase = Boolean(supabaseUrl && supabaseAnonKey);

async function signInAs(email: string) {
  const client = createClient(supabaseUrl!, supabaseAnonKey!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await client.auth.signInWithPassword({
    email,
    password: demoPassword,
  });
  if (error) {
    throw new Error(`Falha ao autenticar ${email}: ${error.message}`);
  }
  return client;
}

describe.skipIf(!hasLiveSupabase)("Isolamento RLS por perfil no Supabase", () => {
  it("permite que o administrador enxergue todas as 12 empresas demonstrativas", async () => {
    const admin = await signInAs("admin@exemplo.com.br");
    const { data, error } = await admin.from("companies").select("id");
    expect(error).toBeNull();
    expect(data?.length).toBeGreaterThanOrEqual(12);
  });

  it("isola o analista estritamente às empresas sob sua responsabilidade", async () => {
    const ana = await signInAs("ana.lima@exemplo.com.br");
    const { data, error } = await ana.from("companies").select("id, responsavel_id");
    expect(error).toBeNull();
    expect(data?.length).toBeGreaterThan(0);
    expect(data?.every((c) => c.responsavel_id === "11111111-1111-4111-8111-111111111102")).toBe(
      true
    );
  });

  it("isola o cliente à própria empresa e bloqueia leitura de alertas internos", async () => {
    const cliente = await signInAs("cliente.alvorada@exemplo.com.br");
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
    const cliente = await signInAs("cliente.alvorada@exemplo.com.br");
    const { error } = await cliente
      .from("profiles")
      .update({ papel: "admin" })
      .eq("id", "11111111-1111-4111-8111-111111111105");
    expect(error).not.toBeNull();
  });

  it("impede exclusões e alterações administrativas pela conta demonstrativa", async () => {
    const demo = await signInAs("demo@exemplo.com.br");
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
  });

  it("impede que analista exclua obrigações, certificados ou documentos", async () => {
    const ana = await signInAs("ana.lima@exemplo.com.br");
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
  });

  it("impede inserção direta em audit_events e bloqueia auditoria em empresa de terceiro", async () => {
    const ana = await signInAs("ana.lima@exemplo.com.br");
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
      p_acao: "evento_forjado",
      p_detalhes: {},
    });
    expect(rpcErr).not.toBeNull();
  });
});
