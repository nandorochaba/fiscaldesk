import { NextResponse, type NextRequest } from "next/server";
import { canAccessRoute } from "@/lib/auth/permissions";
import { getCurrentProfile } from "@/lib/auth/session";
import { generateReportCsv, isValidReportType } from "@/services/reports";

export const dynamic = "force-dynamic";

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

  const { searchParams } = request.nextUrl;
  const rawType = searchParams.get("tipo") ?? "obrigacoes";
  if (!isValidReportType(rawType)) {
    return NextResponse.json({ error: "Tipo de relatório inválido." }, { status: 400 });
  }

  const { filename, content } = await generateReportCsv(rawType, {
    competencia: searchParams.get("competencia") ?? undefined,
    responsavel_id: searchParams.get("responsavel_id") ?? undefined,
    empresa_id: searchParams.get("empresa_id") ?? undefined,
  });

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
