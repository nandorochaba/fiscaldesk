const ALLOWED_REDIRECT_PREFIXES = [
  "/",
  "/agenda",
  "/empresas",
  "/certificados",
  "/documentos",
  "/alertas",
  "/relatorios",
  "/usuarios",
  "/configuracoes",
] as const;

const INTERNAL_ORIGIN = "https://fiscaldesk.local";

/**
 * Garante que redirecionamentos pós-login permaneçam estritamente em rotas internas da UI,
 * bloqueando URLs absolutas, protocol-relative (`//`), barras invertidas (`/\`), caracteres
 * de controle e rotas de API (`/api/*`).
 */
export function sanitizeRedirectPath(raw: unknown): string {
  if (typeof raw !== "string") {
    return "/";
  }

  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/";
  }

  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return "/";
  }

  try {
    const parsed = new URL(trimmed, INTERNAL_ORIGIN);
    if (parsed.origin !== INTERNAL_ORIGIN) {
      return "/";
    }

    const pathname = parsed.pathname;
    const isAllowed = ALLOWED_REDIRECT_PREFIXES.some(
      (prefix) => pathname === prefix || (prefix !== "/" && pathname.startsWith(`${prefix}/`))
    );
    if (!isAllowed) {
      return "/";
    }

    return `${pathname}${parsed.search}`;
  } catch {
    return "/";
  }
}
