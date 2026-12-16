import { AppShell } from "@/components/layout/app-shell";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { canAccessRoute } from "@/lib/auth/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireAuthenticatedProfile();
  let pendingAlertsCount = 0;

  if (canAccessRoute(profile, "alerts")) {
    const supabase = await createSupabaseServerClient();
    const { count } = await supabase
      .from("alerts")
      .select("id", { count: "exact", head: true })
      .eq("status", "agendado");
    pendingAlertsCount = count ?? 0;
  }

  return (
    <AppShell profile={profile} pendingAlertsCount={pendingAlertsCount}>
      {children}
    </AppShell>
  );
}
