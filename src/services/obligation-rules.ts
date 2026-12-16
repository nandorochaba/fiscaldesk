import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ObligationRule } from "@/types/database";

export async function listObligationRules(): Promise<ObligationRule[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("obligation_rules")
    .select("*")
    .order("regime_tributario", { ascending: true })
    .order("dia_vencimento", { ascending: true })
    .limit(200);

  return (data ?? []) as ObligationRule[];
}
