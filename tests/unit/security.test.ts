import { describe, expect, it } from "vitest";
import { checkRateLimit } from "@/lib/rate-limit";
import { sanitizeSearchTerm } from "@/services/companies";

describe("Controles de segurança aplicacional", () => {
  it("limita requisições consecutivas acima do limite por janela e libera após expiração", () => {
    const key = `test-rate-${Date.now()}`;
    const start = 1_000_000;

    expect(checkRateLimit(key, 2, 10_000, start).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000, start + 100).allowed).toBe(true);

    const blocked = checkRateLimit(key, 2, 10_000, start + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    const afterWindow = checkRateLimit(key, 2, 10_000, start + 10_500);
    expect(afterWindow.allowed).toBe(true);
  });

  it("sanitiza caracteres estruturais PostgREST e limita comprimento do termo de busca", () => {
    const raw = "  Alvorada,(id.eq.123)\\teste  ";
    expect(sanitizeSearchTerm(raw)).toBe("Alvorada id.eq.123 teste");
    expect(sanitizeSearchTerm("a".repeat(150))).toHaveLength(80);
  });
});
