"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sanitizeRedirectPath } from "@/lib/auth/redirect";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { loginSchema } from "@/schemas/auth";

export interface AuthActionState {
  error: string | null;
}

export type DemoPersona = "admin" | "analista" | "cliente";

const demoPersonaSchema = z.enum(["admin", "analista", "cliente"]);

const DEMO_PERSONA_EMAILS: Record<DemoPersona, string> = {
  admin: "demo@exemplo.com.br",
  analista: "demo.analista@exemplo.com.br",
  cliente: "demo.cliente@exemplo.com.br",
};

function getServerDemoPassword(): string | null {
  if (process.env.ENABLE_DEMO_LOGIN === "false") {
    return null;
  }
  const password =
    process.env.FISCALDESK_DEMO_PASSWORD?.trim() ||
    process.env.DEMO_DEFAULT_PASSWORD?.trim() ||
    "";
  return password.length >= 6 ? password : null;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Ambiente sem conexão com o Supabase. Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  const headerStore = await headers();
  const clientIp = extractClientIp(headerStore);
  const normalizedEmail = parsed.success ? parsed.data.email.toLowerCase() : null;

  if (clientIp) {
    const ipRate = checkRateLimit(`login:ip:${clientIp}`, 12, 60_000);
    if (!ipRate.allowed) {
      return {
        error: `Muitas tentativas de acesso. Aguarde ${ipRate.retryAfterSeconds}s antes de tentar novamente.`,
      };
    }
  } else {
    const fallbackKey = normalizedEmail ? `login:noip:${normalizedEmail}` : "login:noip:malformed";
    const fallbackRate = checkRateLimit(fallbackKey, 12, 60_000);
    if (!fallbackRate.allowed) {
      return {
        error: `Muitas tentativas de acesso. Aguarde ${fallbackRate.retryAfterSeconds}s antes de tentar novamente.`,
      };
    }
  }

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return { error: firstIssue?.message ?? "Dados de acesso inválidos." };
  }

  const emailRate = checkRateLimit(`login:email:${parsed.data.email.toLowerCase()}`, 8, 300_000);
  if (!emailRate.allowed) {
    return {
      error: `Muitas tentativas para esta conta. Aguarde ${emailRate.retryAfterSeconds}s antes de tentar novamente.`,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      error: "E-mail ou senha inválidos. Verifique suas credenciais e tente novamente.",
    };
  }

  const safeRedirect = sanitizeRedirectPath(formData.get("redirect"));
  redirect(safeRedirect);
}

/**
 * Autentica exclusivamente em contas demonstrativas somente leitura (`is_demo = true`)
 * sem expor credenciais no bundle JavaScript do cliente.
 */
export async function loginDemoPersonaAction(
  rawPersona: unknown,
  rawRedirect?: unknown
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Ambiente sem conexão com o Supabase. Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const demoPassword = getServerDemoPassword();
  if (!demoPassword) {
    return {
      error:
        "O acesso rápido demonstrativo está desabilitado neste ambiente. Configure FISCALDESK_DEMO_PASSWORD no servidor para habilitá-lo.",
    };
  }

  const parsedPersona = demoPersonaSchema.safeParse(rawPersona);
  if (!parsedPersona.success) {
    return { error: "Perfil demonstrativo inválido." };
  }

  const headerStore = await headers();
  const clientIp = extractClientIp(headerStore);
  const rateKey = clientIp ? `demo:ip:${clientIp}` : `demo:persona:${parsedPersona.data}`;
  const rate = checkRateLimit(rateKey, 20, 60_000);
  if (!rate.allowed) {
    return {
      error: `Muitas tentativas de acesso demonstrativo. Aguarde ${rate.retryAfterSeconds}s.`,
    };
  }

  const targetEmail = DEMO_PERSONA_EMAILS[parsedPersona.data];
  const supabase = await createSupabaseServerClient();
  const { data: authData, error } = await supabase.auth.signInWithPassword({
    email: targetEmail,
    password: demoPassword,
  });

  if (error || !authData.user) {
    return {
      error:
        "Não foi possível autenticar este perfil demonstrativo. Verifique se o provisionamento (npm run db:provision e supabase/seed.sql) foi aplicado.",
    };
  }

  // Fail-closed: garante que o perfil autenticado via botão rápido é obrigatoriamente is_demo = true
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_demo")
    .eq("id", authData.user.id)
    .single();

  if (!profile?.is_demo) {
    await supabase.auth.signOut();
    return {
      error: "Perfil demonstrativo bloqueado por segurança: conta não marcada como somente leitura.",
    };
  }

  const safeRedirect = sanitizeRedirectPath(rawRedirect);
  redirect(safeRedirect);
}

export async function logoutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
