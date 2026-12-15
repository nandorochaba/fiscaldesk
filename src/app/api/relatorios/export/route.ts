import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { canAccessRoute } from "@/lib/auth/permissions";
import { getCurrentProfile } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";
import { generateReportCsv, isValidReportType } from "@/services/reports";

export const dynamic = "force-dynamic";

const exportQuerySchema = z.object({
  competencia: z
    .string()
    .regex(/^(0[1-9]|1[0-2])\/\d{4}$/, "Competência inválida.")
    .optional(),
  responsavel_id: z.string().uuid("Responsável inválido.").optional(),
  empresa_id: z.string().uuid("Empresa inválida.").optional(),
});

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  if (!canAccessRoute(profile, "reports")) {
    return NextResponse.json(
      { error: "Seu perfil não tem permissão para exportar relatórios." },
      { status: 403 }
    );
  }

  const rate = checkRateLimit(`export:${profile.id}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas exportações em sequência. Aguarde alguns segundos." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const { searchParams } = request.nextUrl;
  const rawType = searchParams.get("tipo") ?? "obrigacoes";
  if (!isValidReportType(rawType)) {
    return NextResponse.json({ error: "Tipo de relatório inválido." }, { status: 400 });
  }

  const parsedFilters = exportQuerySchema.safeParse({
    competencia: searchParams.get("competencia") || undefined,
    responsavel_id: searchParams.get("responsavel_id") || undefined,
    empresa_id: searchParams.get("empresa_id") || undefined,
  });

  if (!parsedFilters.success) {
    return NextResponse.json(
      { error: parsedFilters.error.issues[0]?.message ?? "Parâmetros de filtro inválidos." },
      { status: 400 }
    );
  }

  const { filename, content } = await generateReportCsv(rawType, parsedFilters.data);

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
