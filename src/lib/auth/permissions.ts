import type { Profile, UserRole } from "@/types/database";

export type AppAction =
  | "companies:read_all"
  | "companies:write"
  | "companies:delete"
  | "obligations:write"
  | "obligations:delete"
  | "certificates:write"
  | "certificates:delete"
  | "documents:write"
  | "alerts:read"
  | "alerts:write"
  | "reports:read"
  | "users:manage"
  | "settings:manage"
  | "rules:manage";

export type NavRouteKey =
  | "overview"
  | "agenda"
  | "companies"
  | "certificates"
  | "documents"
  | "alerts"
  | "reports"
  | "users"
  | "settings";

const ROLE_ACTIONS: Record<UserRole, ReadonlySet<AppAction>> = {
  admin: new Set<AppAction>([
    "companies:read_all",
    "companies:write",
    "companies:delete",
    "obligations:write",
    "obligations:delete",
    "certificates:write",
    "certificates:delete",
    "documents:write",
    "alerts:read",
    "alerts:write",
    "reports:read",
    "users:manage",
    "settings:manage",
    "rules:manage",
  ]),
  analista: new Set<AppAction>([
    "companies:write",
    "obligations:write",
    "certificates:write",
    "documents:write",
    "alerts:read",
    "alerts:write",
    "reports:read",
  ]),
  cliente: new Set<AppAction>([]),
};

const DEMO_BLOCKED_ACTIONS: ReadonlySet<AppAction> = new Set<AppAction>([
  "companies:write",
  "companies:delete",
  "obligations:write",
  "obligations:delete",
  "certificates:write",
  "certificates:delete",
  "documents:write",
  "alerts:write",
  "users:manage",
  "settings:manage",
  "rules:manage",
]);

const ROUTE_ALLOWED_ROLES: Record<NavRouteKey, ReadonlyArray<UserRole>> = {
  overview: ["admin", "analista", "cliente"],
  agenda: ["admin", "analista", "cliente"],
  companies: ["admin", "analista", "cliente"],
  certificates: ["admin", "analista", "cliente"],
  documents: ["admin", "analista", "cliente"],
  alerts: ["admin", "analista"],
  reports: ["admin", "analista"],
  users: ["admin"],
  settings: ["admin"],
};

export function canPerformAction(
  profile: Pick<Profile, "papel" | "is_demo">,
  action: AppAction
): boolean {
  if (profile.is_demo && DEMO_BLOCKED_ACTIONS.has(action)) {
    return false;
  }

  return ROLE_ACTIONS[profile.papel].has(action);
}

export function canAccessRoute(
  profile: Pick<Profile, "papel" | "is_demo">,
  route: NavRouteKey
): boolean {
  if (profile.is_demo && (route === "users" || route === "settings")) {
    return false;
  }

  return ROUTE_ALLOWED_ROLES[route].includes(profile.papel);
}

export function getRoleLabel(role: UserRole, isDemo = false): string {
  if (isDemo) {
    switch (role) {
      case "admin":
        return "Conta Demonstrativa";
      case "analista":
        return "Analista Fiscal (Demo)";
      case "cliente":
        return "Cliente (Demo)";
    }
  }
  switch (role) {
    case "admin":
      return "Administrador";
    case "analista":
      return "Analista Fiscal";
    case "cliente":
      return "Cliente";
  }
}
