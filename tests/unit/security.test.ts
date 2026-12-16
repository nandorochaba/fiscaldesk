import { describe, expect, it } from "vitest";
import { sanitizeRedirectPath } from "@/lib/auth/redirect";
import { escapeCsvCell } from "@/lib/csv";
import {
  checkRateLimit,
  clearRateLimitBucketsForTest,
  extractClientIp,
  getRateLimitBucketCount,
} from "@/lib/rate-limit";
import { isValidIsoCalendarDate } from "@/schemas/common";
import {
  parseOptionalCompetencia,
  parseOptionalEnum,
  parseOptionalUuid,
  parsePageNumber,
} from "@/schemas/filters";
import { sanitizeSearchTerm } from "@/services/companies";

describe("Controles de segurança aplicacional", () => {
  it("limita requisições consecutivas acima do limite por janela e libera após expiração", () => {
    clearRateLimitBucketsForTest();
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

  it("impõe teto rígido de memória no mapa de buckets sob rajada de chaves distintas", () => {
    clearRateLimitBucketsForTest();
    const now = 2_000_000;
    for (let i = 0; i < 10_250; i += 1) {
      checkRateLimit(`flood:${i}`, 5, 60_000, now);
    }
    expect(getRateLimitBucketCount()).toBeLessThanOrEqual(10_000);
    clearRateLimitBucketsForTest();
  });

  it("extrai IP priorizando cabeçalhos confiáveis e resistindo a spoofing à esquerda em X-Forwarded-For", () => {
    const vercelHeaders = new Headers({
      "x-vercel-forwarded-for": "198.51.100.10",
      "x-forwarded-for": "1.2.3.4, 203.0.113.9",
    });
    expect(extractClientIp(vercelHeaders)).toBe("198.51.100.10");

    const proxyHeaders = new Headers({
      "x-forwarded-for": "10.0.0.99, 203.0.113.42",
    });
    expect(extractClientIp(proxyHeaders)).toBe("203.0.113.42");

    const invalidHeaders = new Headers({
      "x-forwarded-for": "not-an-ip; drop table",
    });
    expect(extractClientIp(invalidHeaders)).toBeNull();
  });

  it("bloqueia Open Redirect por URL absoluta, protocol-relative, barra invertida e rotas de API", () => {
    expect(sanitizeRedirectPath("/agenda?status=atrasada")).toBe("/agenda?status=atrasada");
    expect(sanitizeRedirectPath("/empresas/22222222-2222-4222-8222-222222222201")).toBe(
      "/empresas/22222222-2222-4222-8222-222222222201"
    );
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/\\evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/agenda\\evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/agenda\r\nSet-Cookie: x=1")).toBe("/");
    expect(sanitizeRedirectPath("/api/relatorios/export?tipo=obrigacoes")).toBe("/");
    expect(sanitizeRedirectPath("/rota-inexistente")).toBe("/");
  });

  it("sanitiza caracteres estruturais PostgREST, aspas e curingas ILIKE", () => {
    const raw = '  Alvorada,(id.eq.123)\\"%_*teste  ';
    expect(sanitizeSearchTerm(raw)).toBe("Alvorada id.eq.123 teste");
    expect(sanitizeSearchTerm("a".repeat(150))).toHaveLength(80);
  });

  it("neutraliza CSV injection com espaços iniciais e pipe", () => {
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell("   =HYPERLINK(\"http://x\")")).toBe('"\'   =HYPERLINK(""http://x"")"');
    expect(escapeCsvCell("|calc")).toBe("'|calc");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
  });

  it("valida datas reais de calendário e filtros SSR", () => {
    expect(isValidIsoCalendarDate("2026-02-28")).toBe(true);
    expect(isValidIsoCalendarDate("2024-02-29")).toBe(true);
    expect(isValidIsoCalendarDate("2026-02-29")).toBe(false);
    expect(isValidIsoCalendarDate("2026-02-31")).toBe(false);
    expect(isValidIsoCalendarDate("2026-13-01")).toBe(false);

    expect(parseOptionalUuid("not-a-uuid")).toBe("");
    expect(parseOptionalUuid("11111111-1111-4111-8111-111111111101")).toBe(
      "11111111-1111-4111-8111-111111111101"
    );
    expect(parseOptionalCompetencia("12/2026")).toBe("12/2026");
    expect(parseOptionalCompetencia("99/2026")).toBe("");
    expect(parseOptionalEnum("simples", ["simples", "real"] as const)).toBe("simples");
    expect(parseOptionalEnum("invalido", ["simples", "real"] as const)).toBe("");
    expect(parsePageNumber("-5")).toBe(1);
    expect(parsePageNumber("abc")).toBe(1);
    expect(parsePageNumber("3")).toBe(3);
  });
});
