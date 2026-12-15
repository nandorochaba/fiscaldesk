import { describe, expect, it } from "vitest";
import { canAccessRoute, canPerformAction, getRoleLabel } from "@/lib/auth/permissions";

describe("Regras de permissão por perfil", () => {
  const admin = { papel: "admin" as const, is_demo: false };
  const analista = { papel: "analista" as const, is_demo: false };
  const cliente = { papel: "cliente" as const, is_demo: false };
  const demo = { papel: "admin" as const, is_demo: true };

  it("permite administração completa para o perfil admin real", () => {
    expect(canPerformAction(admin, "companies:read_all")).toBe(true);
    expect(canPerformAction(admin, "companies:delete")).toBe(true);
    expect(canPerformAction(admin, "users:manage")).toBe(true);
    expect(canPerformAction(admin, "settings:manage")).toBe(true);
    expect(canAccessRoute(admin, "users")).toBe(true);
    expect(canAccessRoute(admin, "settings")).toBe(true);
  });

  it("restringe o perfil analista à operação de carteira sem acesso administrativo", () => {
    expect(canPerformAction(analista, "obligations:write")).toBe(true);
    expect(canPerformAction(analista, "certificates:write")).toBe(true);
    expect(canPerformAction(analista, "documents:write")).toBe(true);
    expect(canPerformAction(analista, "companies:read_all")).toBe(false);
    expect(canPerformAction(analista, "companies:delete")).toBe(false);
    expect(canPerformAction(analista, "users:manage")).toBe(false);
    expect(canAccessRoute(analista, "users")).toBe(false);
    expect(canAccessRoute(analista, "settings")).toBe(false);
    expect(canAccessRoute(analista, "alerts")).toBe(true);
  });

  it("mantém o perfil cliente estritamente em modo leitura e sem módulos internos", () => {
    expect(canPerformAction(cliente, "companies:write")).toBe(false);
    expect(canPerformAction(cliente, "obligations:write")).toBe(false);
    expect(canPerformAction(cliente, "documents:write")).toBe(false);
    expect(canAccessRoute(cliente, "overview")).toBe(true);
    expect(canAccessRoute(cliente, "agenda")).toBe(true);
    expect(canAccessRoute(cliente, "companies")).toBe(true);
    expect(canAccessRoute(cliente, "certificates")).toBe(true);
    expect(canAccessRoute(cliente, "documents")).toBe(true);
    expect(canAccessRoute(cliente, "alerts")).toBe(false);
    expect(canAccessRoute(cliente, "reports")).toBe(false);
    expect(canAccessRoute(cliente, "users")).toBe(false);
    expect(canAccessRoute(cliente, "settings")).toBe(false);
  });

  it("bloqueia escrita, exclusão e áreas administrativas para a conta demonstrativa", () => {
    expect(canPerformAction(demo, "companies:read_all")).toBe(true);
    expect(canPerformAction(demo, "reports:read")).toBe(true);
    expect(canPerformAction(demo, "companies:write")).toBe(false);
    expect(canPerformAction(demo, "companies:delete")).toBe(false);
    expect(canPerformAction(demo, "obligations:delete")).toBe(false);
    expect(canPerformAction(demo, "users:manage")).toBe(false);
    expect(canPerformAction(demo, "settings:manage")).toBe(false);
    expect(canPerformAction(demo, "rules:manage")).toBe(false);
    expect(canAccessRoute(demo, "users")).toBe(false);
    expect(canAccessRoute(demo, "settings")).toBe(false);
  });

  it("retorna rótulos legíveis corretos para cada perfil", () => {
    expect(getRoleLabel("admin")).toBe("Administrador");
    expect(getRoleLabel("analista")).toBe("Analista Fiscal");
    expect(getRoleLabel("cliente")).toBe("Cliente");
    expect(getRoleLabel("admin", true)).toBe("Conta Demonstrativa");
  });
});
