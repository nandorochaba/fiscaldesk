/**
 * Provisiona os usuários operacionais e demonstrativos (somente leitura) no Supabase Auth
 * com os UUIDs determinísticos utilizados em supabase/seed.sql.
 *
 * Uso:
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *   FISCALDESK_ADMIN_PASSWORD=... FISCALDESK_DEMO_PASSWORD=... npm run db:provision
 */

import { createClient } from "@supabase/supabase-js";
import WebSocket from "ws";
if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = WebSocket as unknown as typeof globalThis.WebSocket;
}

interface ProvisionAccount {
  id: string;
  email: string;
  password: string;
  nome: string;
  papel: "admin" | "analista" | "cliente";
  is_demo: boolean;
}

function resolvePasswords(): { staffPassword: string; demoPassword: string } {
  const staffPassword = process.env.FISCALDESK_ADMIN_PASSWORD?.trim();
  const demoPassword =
    process.env.FISCALDESK_DEMO_PASSWORD?.trim() || process.env.DEMO_DEFAULT_PASSWORD?.trim();

  if (!staffPassword || staffPassword.length < 12) {
    console.error(
      "Erro: defina FISCALDESK_ADMIN_PASSWORD com pelo menos 12 caracteres para contas não-demo (admin/analistas/cliente operacional)."
    );
    process.exit(1);
  }

  if (!demoPassword || demoPassword.length < 10) {
    console.error(
      "Erro: defina FISCALDESK_DEMO_PASSWORD com pelo menos 10 caracteres para as contas demonstrativas somente leitura (is_demo = true)."
    );
    process.exit(1);
  }

  if (staffPassword === demoPassword) {
    console.error(
      "Erro: FISCALDESK_ADMIN_PASSWORD e FISCALDESK_DEMO_PASSWORD devem ser distintas."
    );
    process.exit(1);
  }

  return { staffPassword, demoPassword };
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    console.error(
      "Erro: defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY antes de executar o provisionamento."
    );
    process.exit(1);
  }

  const { staffPassword, demoPassword } = resolvePasswords();

  const accounts: ProvisionAccount[] = [
    // Contas operacionais (is_demo = false) — credenciais privadas
    {
      id: "11111111-1111-4111-8111-111111111101",
      email: "admin@exemplo.com.br",
      password: staffPassword,
      nome: "Nando Rocha",
      papel: "admin",
      is_demo: false,
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      email: "ana.lima@exemplo.com.br",
      password: staffPassword,
      nome: "Ana Lima",
      papel: "analista",
      is_demo: false,
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      email: "bruno.costa@exemplo.com.br",
      password: staffPassword,
      nome: "Bruno Costa",
      papel: "analista",
      is_demo: false,
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      email: "carla.mendes@exemplo.com.br",
      password: staffPassword,
      nome: "Carla Mendes",
      papel: "analista",
      is_demo: false,
    },
    {
      id: "11111111-1111-4111-8111-111111111105",
      email: "cliente.alvorada@exemplo.com.br",
      password: staffPassword,
      nome: "Marcos Vieira (Cliente DEMO)",
      papel: "cliente",
      is_demo: false,
    },
    // Contas demonstrativas somente leitura (is_demo = true) para vitrine pública
    {
      id: "11111111-1111-4111-8111-111111111106",
      email: "demo@exemplo.com.br",
      password: demoPassword,
      nome: "Visitante Demonstração (Admin)",
      papel: "admin",
      is_demo: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111107",
      email: "demo.analista@exemplo.com.br",
      password: demoPassword,
      nome: "Visitante Demonstração (Analista)",
      papel: "analista",
      is_demo: true,
    },
    {
      id: "11111111-1111-4111-8111-111111111108",
      email: "demo.cliente@exemplo.com.br",
      password: demoPassword,
      nome: "Visitante Demonstração (Cliente)",
      papel: "cliente",
      is_demo: true,
    },
  ];

  const supabase = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  for (const account of accounts) {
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
      console.log(
        `[atualizado] ${account.email} (${account.papel}${account.is_demo ? " / demo RO" : ""})`
      );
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
      console.log(
        `[criado] ${account.email} (${account.papel}${account.is_demo ? " / demo RO" : ""})`
      );
    }
  }

  console.log("Provisionamento concluído. Em seguida, aplique supabase/seed.sql.");
}

main().catch((err) => {
  console.error("Erro inesperado no provisionamento:", err);
  process.exit(1);
});
