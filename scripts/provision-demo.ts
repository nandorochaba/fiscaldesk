/**
 * Provisiona os usuários demonstrativos no Supabase Auth com os UUIDs determinísticos
 * utilizados em supabase/seed.sql.
 *
 * Uso:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run db:provision
 */

import { createClient } from "@supabase/supabase-js";
import WebSocket from "ws";
if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = WebSocket as unknown as typeof globalThis.WebSocket;
}

interface DemoAccount {
  id: string;
  email: string;
  password: string;
  nome: string;
  papel: "admin" | "analista" | "cliente";
  is_demo: boolean;
}

const DEMO_PASSWORD = process.env.FISCALDESK_DEMO_PASSWORD || "FiscalDesk@2026";

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    email: "admin@exemplo.com.br",
    password: DEMO_PASSWORD,
    nome: "Nando Rocha",
    papel: "admin",
    is_demo: false,
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    email: "ana.lima@exemplo.com.br",
    password: DEMO_PASSWORD,
    nome: "Ana Lima",
    papel: "analista",
    is_demo: false,
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    email: "bruno.costa@exemplo.com.br",
    password: DEMO_PASSWORD,
    nome: "Bruno Costa",
    papel: "analista",
    is_demo: false,
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    email: "carla.mendes@exemplo.com.br",
    password: DEMO_PASSWORD,
    nome: "Carla Mendes",
    papel: "analista",
    is_demo: false,
  },
  {
    id: "11111111-1111-4111-8111-111111111105",
    email: "cliente.alvorada@exemplo.com.br",
    password: DEMO_PASSWORD,
    nome: "Marcos Vieira (Cliente DEMO)",
    papel: "cliente",
    is_demo: false,
  },
  {
    id: "11111111-1111-4111-8111-111111111106",
    email: "demo@exemplo.com.br",
    password: DEMO_PASSWORD,
    nome: "Visitante Demonstração",
    papel: "admin",
    is_demo: true,
  },
];

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    console.error(
      "Erro: defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY antes de executar o provisionamento."
    );
    process.exit(1);
  }

  const supabase = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  for (const account of DEMO_ACCOUNTS) {
    const { data: existing } = await supabase.auth.admin.getUserById(account.id);

    if (existing?.user) {
      const { error: updateError } = await supabase.auth.admin.updateUserById(account.id, {
        email: account.email,
        password: account.password,
        email_confirm: true,
        user_metadata: {
          nome: account.nome,
          papel: account.papel,
          is_demo: account.is_demo,
        },
      });
      if (updateError) {
        console.error(`Falha ao atualizar ${account.email}:`, updateError.message);
        process.exit(1);
      }
      console.log(`[atualizado] ${account.email} (${account.papel}${account.is_demo ? " / demo" : ""})`);
    } else {
      const { error: createError } = await supabase.auth.admin.createUser({
        id: account.id,
        email: account.email,
        password: account.password,
        email_confirm: true,
        user_metadata: {
          nome: account.nome,
          papel: account.papel,
          is_demo: account.is_demo,
        },
      });
      if (createError) {
        console.error(`Falha ao criar ${account.email}:`, createError.message);
        process.exit(1);
      }
      console.log(`[criado] ${account.email} (${account.papel}${account.is_demo ? " / demo" : ""})`);
    }
  }

  console.log("Provisionamento concluído. Em seguida, aplique supabase/seed.sql.");
}

main().catch((err) => {
  console.error("Erro inesperado no provisionamento:", err);
  process.exit(1);
});
