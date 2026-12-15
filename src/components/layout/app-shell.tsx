"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Home,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Badge } from "@/components/ui/badge";
import { canAccessRoute, getRoleLabel, type NavRouteKey } from "@/lib/auth/permissions";
import { logoutAction } from "@/features/auth/actions";
import { cn, getInitials } from "@/lib/utils";
import type { Profile } from "@/types/database";

interface NavItem {
  key: NavRouteKey;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: "overview", label: "Visão geral", href: "/", icon: Home },
  { key: "agenda", label: "Agenda fiscal", href: "/agenda", icon: CalendarDays },
  { key: "companies", label: "Empresas", href: "/empresas", icon: Building2 },
  { key: "certificates", label: "Certificados digitais", href: "/certificados", icon: ShieldCheck },
  { key: "documents", label: "Documentos", href: "/documentos", icon: FileText },
  { key: "alerts", label: "Alertas", href: "/alertas", icon: Bell },
  { key: "reports", label: "Relatórios", href: "/relatorios", icon: BarChart3 },
  { key: "users", label: "Usuários e permissões", href: "/usuarios", icon: Users },
  { key: "settings", label: "Configurações", href: "/configuracoes", icon: Settings },
];

interface AppShellProps {
  profile: Profile;
  pendingAlertsCount: number;
  children: React.ReactNode;
}

export function AppShell({ profile, pendingAlertsCount, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState("");

  const visibleItems = React.useMemo(
    () => NAV_ITEMS.filter((item) => canAccessRoute(profile, item.key)),
    [profile]
  );

  const currentItem = React.useMemo(
    () =>
      visibleItems.find((item) =>
        item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
      ) ?? visibleItems[0],
    [pathname, visibleItems]
  );

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      router.push("/agenda");
      return;
    }
    router.push(`/agenda?q=${encodeURIComponent(trimmed)}`);
  }

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-surface-border px-4">
        <Link
          href="/"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded-md"
          onClick={() => isMobile && setMobileOpen(false)}
        >
          <BrandLogo collapsed={!isMobile && collapsed} />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Fechar menu de navegação"
            className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expandir barra lateral" : "Recolher barra lateral"}
            className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav aria-label="Navegação principal" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => isMobile && setMobileOpen(false)}
              title={!isMobile && collapsed ? item.label : undefined}
              className={cn(
                "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
                active
                  ? "bg-brand-700 text-white"
                  : "text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary",
                !isMobile && collapsed && "justify-center px-2"
              )}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                {isMobile || !collapsed ? <span>{item.label}</span> : null}
              </span>
              {item.key === "alerts" && pendingAlertsCount > 0 && (isMobile || !collapsed) ? (
                <span
                  className={cn(
                    "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                    active ? "bg-white/20 text-white" : "bg-red-600 text-white"
                  )}
                >
                  {pendingAlertsCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-surface-border p-3">
        <div
          className={cn(
            "rounded-lg bg-surface-canvas px-3 py-2.5",
            !isMobile && collapsed && "flex flex-col items-center px-1"
          )}
        >
          {isMobile || !collapsed ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-primary">FiscalDesk</span>
                <span className="text-[11px] text-ink-muted tabular-nums">v1.0.0</span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-secondary">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>Sistema online</span>
              </div>
            </>
          ) : (
            <span
              title="FiscalDesk v1.0.0 — Sistema online"
              className="h-2.5 w-2.5 rounded-full bg-emerald-500"
            />
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface-canvas text-ink-primary">
      {/* Sidebar desktop */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-surface-border transition-[width] duration-200 lg:block",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Drawer mobile */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] border-r border-surface-border">
            {sidebarContent(true)}
          </div>
        </div>
      ) : null}

      {/* Coluna principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-surface-border bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu de navegação"
              className="rounded-lg p-2 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-sm sm:flex">
              <Link href="/" className="text-ink-muted hover:text-ink-primary">
                <Home className="h-4 w-4" />
              </Link>
              <span className="text-slate-300">/</span>
              <span className="font-medium text-ink-primary">
                {currentItem?.label ?? "Visão geral"}
              </span>
            </nav>
          </div>

          <form onSubmit={handleSearchSubmit} className="hidden max-w-md flex-1 md:block">
            <label htmlFor="global-search" className="sr-only">
              Buscar por empresa, obrigação ou competência
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                id="global-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por empresa, obrigação ou competência..."
                className="h-9 w-full rounded-lg border border-surface-border bg-surface-canvas pl-9 pr-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
          </form>

          <div className="flex items-center gap-2">
            {canAccessRoute(profile, "alerts") ? (
              <Link
                href="/alertas"
                aria-label="Ver alertas pendentes"
                className="relative rounded-lg p-2 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
              >
                <Bell className="h-4 w-4" />
                {pendingAlertsCount > 0 ? (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white tabular-nums">
                    {pendingAlertsCount}
                  </span>
                ) : null}
              </Link>
            ) : null}

            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-xs font-semibold text-white">
                  {getInitials(profile.nome)}
                </span>
                <span className="hidden text-sm sm:block">
                  <span className="block font-medium leading-tight text-ink-primary">
                    {profile.nome}
                  </span>
                  <span className="block text-xs text-ink-muted">
                    {getRoleLabel(profile.papel, profile.is_demo)}
                  </span>
                </span>
                <ChevronDown className="h-4 w-4 text-ink-muted" />
              </button>

              {userMenuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-xl border border-surface-border bg-white p-2 shadow-card-hover"
                >
                  <div className="border-b border-surface-border px-2.5 py-2">
                    <p className="text-sm font-medium text-ink-primary">{profile.nome}</p>
                    <p className="truncate text-xs text-ink-muted">{profile.email}</p>
                    <div className="mt-2">
                      <Badge tone={profile.is_demo ? "warning" : "brand"}>
                        {getRoleLabel(profile.papel, profile.is_demo)}
                      </Badge>
                    </div>
                  </div>
                  <form action={logoutAction} className="mt-1">
                    <button
                      type="submit"
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sair da conta</span>
                    </button>
                  </form>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {profile.is_demo ? (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 lg:px-6">
            Ambiente demonstrativo em modo somente leitura: alterações administrativas, exclusões e edição de usuários estão bloqueadas no servidor e no banco de dados.
          </div>
        ) : null}

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
