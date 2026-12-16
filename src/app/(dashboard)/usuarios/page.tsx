import type { Metadata } from "next";
import { Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getRoleLabel } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export const metadata: Metadata = { title: "Usuários e permissões" };

export default async function UsuariosPage() {
  await requireAuthenticatedProfile("users");
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("profiles")
    .select("id, nome, email, papel, empresa_id, is_demo, criado_em, atualizado_em")
    .order("papel", { ascending: true })
    .order("nome", { ascending: true });

  const profiles = (data ?? []) as Profile[];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <Users className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            Usuários e permissões
          </h1>
          <p className="text-sm text-ink-secondary">
            Perfis cadastrados na plataforma e seus respectivos níveis de acesso.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Perfis ativos ({profiles.length})</CardTitle>
          <CardDescription>
            Consulta direta à tabela de perfis com proteção exclusiva para administradores.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border text-xs font-medium uppercase tracking-wide text-ink-muted">
                  <th className="py-2.5 pr-4">Nome</th>
                  <th className="py-2.5 pr-4">E-mail</th>
                  <th className="py-2.5">Perfil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {profiles.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-4 font-medium text-ink-primary">{item.nome}</td>
                    <td className="py-3 pr-4 text-ink-secondary">{item.email}</td>
                    <td className="py-3">
                      <Badge tone={item.is_demo ? "warning" : item.papel === "admin" ? "brand" : "neutral"}>
                        {getRoleLabel(item.papel, item.is_demo)}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {profiles.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-sm text-ink-muted">
                      Nenhum perfil encontrado no banco conectado.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
