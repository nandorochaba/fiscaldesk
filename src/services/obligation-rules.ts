import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ObligationRule } from "@/types/database";

export async function listObligationRules(): Promise<ObligationRule[]> {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase
    .from("obligation_rules")
    .select("*")
    .order("regime_tributario", { ascending: true })
    .order("dia_vencimento", { ascending: true });

  return (data ?? []) as ObligationRule[];
}
