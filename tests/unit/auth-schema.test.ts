import { describe, expect, it } from "vitest";
import { loginSchema } from "@/schemas/auth";

describe("Validação de autenticação (loginSchema)", () => {
  it("aceita credenciais válidas no domínio demonstrativo", () => {
    const result = loginSchema.safeParse({
      email: "  admin@exemplo.com.br ",
      password: "FiscalDesk@2026",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("admin@exemplo.com.br");
    }
  });

  it("rejeita e-mail inválido", () => {
    const result = loginSchema.safeParse({
      email: "invalido",
      password: "FiscalDesk@2026",
    });

    expect(result.success).toBe(false);
  });

  it("rejeita senha curta", () => {
    const result = loginSchema.safeParse({
      email: "admin@exemplo.com.br",
      password: "123",
    });

    expect(result.success).toBe(false);
  });
});
