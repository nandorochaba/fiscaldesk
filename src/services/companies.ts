import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidParamSchema } from "@/schemas/common";
import type {
  AuditEvent,
  Certificate,
  Company,
  FiscalDocument,
  Obligation,
  Profile,
  TaxRegime,
} from "@/types/database";

export interface CompanyWithAnalyst extends Company {
  responsavel_nome: string;
}

export interface CompanyListFilters {
  q?: string;
  regime?: TaxRegime | "";
  ativo?: "true" | "false" | "";
  responsavel_id?: string;
  page?: number;
  pageSize?: number;
}

export interface PaginatedCompanies {
  items: CompanyWithAnalyst[];
  total: number;
  page: number;
  pageSize: number;
}

export async function listAnalysts(): Promise<Array<Pick<Profile, "id" | "nome" | "papel">>> {
  const supabase = await createSupabaseServerClient();
  const { data: rpcData, error: rpcError } = await supabase.rpc("list_operational_analysts");

  if (!rpcError && Array.isArray(rpcData)) {
    return rpcData as Array<Pick<Profile, "id" | "nome" | "papel">>;
  }

  // Fallback seguro caso a migration 0006 ainda não tenha sido aplicada no banco
  const { data } = await supabase
    .from("profiles")
    .select("id, nome, papel")
    .in("papel", ["admin", "analista"])
    .eq("is_demo", false)
    .order("nome", { ascending: true });

  return (data ?? []) as Array<Pick<Profile, "id" | "nome" | "papel">>;
}

export async function getAnalystNameMap(): Promise<Map<string, string>> {
  const analysts = await listAnalysts();
  return new Map(analysts.map((a) => [a.id, a.nome]));
}

export function sanitizeSearchTerm(raw: string): string {
  return raw
    .trim()
    .replace(/[,()\\"%_*]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export async function listCompanies(filters: CompanyListFilters = {}): Promise<PaginatedCompanies> {
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, filters.pageSize ?? 10));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("companies")
    .select(
      "id, razao_social, cnpj, regime_tributario, segmento, responsavel_id, ativo, criado_em, atualizado_em, responsavel:profiles!companies_responsavel_id_fkey(nome)",
      { count: "exact" }
    );

  if (filters.q && filters.q.trim().length > 0) {
    const term = sanitizeSearchTerm(filters.q);
    if (term.length > 0) {
      query = query.or(
        `razao_social.ilike.%${term}%,cnpj.ilike.%${term}%,segmento.ilike.%${term}%`
      );
    }
  }

  if (filters.regime) {
    query = query.eq("regime_tributario", filters.regime);
  }

  if (filters.ativo === "true") {
    query = query.eq("ativo", true);
  } else if (filters.ativo === "false") {
    query = query.eq("ativo", false);
  }

  if (filters.responsavel_id) {
    query = query.eq("responsavel_id", filters.responsavel_id);
  }

  const [{ data, count }, analystNameMap] = await Promise.all([
    query
      .order("ativo", { ascending: false })
      .order("razao_social", { ascending: true })
      .range(from, to),
    getAnalystNameMap(),
  ]);

  const rows = (data ?? []) as Array<
    Company & { responsavel: { nome: string } | Array<{ nome: string }> | null }
  >;

  const items: CompanyWithAnalyst[] = rows.map((row) => {
    const rel = Array.isArray(row.responsavel) ? row.responsavel[0] : row.responsavel;
    return {
      id: row.id,
      razao_social: row.razao_social,
      cnpj: row.cnpj,
      regime_tributario: row.regime_tributario,
      segmento: row.segmento,
      responsavel_id: row.responsavel_id,
      ativo: row.ativo,
      criado_em: row.criado_em,
      atualizado_em: row.atualizado_em,
      responsavel_nome: rel?.nome ?? analystNameMap.get(row.responsavel_id) ?? "Não atribuído",
    };
  });

  return {
    items,
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function listAllScopedCompanies(): Promise<
  Array<Pick<Company, "id" | "razao_social" | "regime_tributario" | "responsavel_id" | "ativo">>
> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("companies")
    .select("id, razao_social, regime_tributario, responsavel_id, ativo")
    .order("razao_social", { ascending: true })
    .limit(500);

  return (data ?? []) as Array<
    Pick<Company, "id" | "razao_social" | "regime_tributario" | "responsavel_id" | "ativo">
  >;
}

export interface CompanyDetailData {
  company: CompanyWithAnalyst;
  obligations: Obligation[];
  certificates: Certificate[];
  documents: FiscalDocument[];
  auditEvents: Array<AuditEvent & { ator_nome: string }>;
}

export async function getCompanyDetail(companyId: string): Promise<CompanyDetailData | null> {
  const parsedId = uuidParamSchema.safeParse(companyId);
  if (!parsedId.success) {
    return null;
  }

  const supabase = await createSupabaseServerClient();

  const { data: companyRow, error } = await supabase
    .from("companies")
    .select(
      "id, razao_social, cnpj, regime_tributario, segmento, responsavel_id, ativo, criado_em, atualizado_em, responsavel:profiles!companies_responsavel_id_fkey(nome)"
    )
    .eq("id", parsedId.data)
    .single();

  if (error || !companyRow) {
    return null;
  }

  const typedRow = companyRow as Company & {
    responsavel: { nome: string } | Array<{ nome: string }> | null;
  };
  const rel = Array.isArray(typedRow.responsavel) ? typedRow.responsavel[0] : typedRow.responsavel;

  const [obligationsRes, certificatesRes, documentsRes, auditRes, analystNameMap] =
    await Promise.all([
      supabase
        .from("obligations")
        .select("*")
        .eq("empresa_id", parsedId.data)
        .order("vencimento", { ascending: false })
        .limit(500),
      supabase
        .from("certificates")
        .select("*")
        .eq("empresa_id", parsedId.data)
        .order("validade", { ascending: true })
        .limit(200),
      supabase
        .from("documents")
        .select("*")
        .eq("empresa_id", parsedId.data)
        .order("criado_em", { ascending: false })
        .limit(500),
      supabase
        .from("audit_events")
        .select("id, entidade, entidade_id, acao, ator, detalhes, criado_em, actor:profiles(nome)")
        .eq("entidade", "company")
        .eq("entidade_id", parsedId.data)
        .order("criado_em", { ascending: false })
        .limit(20),
      getAnalystNameMap(),
    ]);

  const auditRows = (auditRes.data ?? []) as Array<
    AuditEvent & { actor: { nome: string } | Array<{ nome: string }> | null }
  >;

  return {
    company: {
      id: typedRow.id,
      razao_social: typedRow.razao_social,
      cnpj: typedRow.cnpj,
      regime_tributario: typedRow.regime_tributario,
      segmento: typedRow.segmento,
      responsavel_id: typedRow.responsavel_id,
      ativo: typedRow.ativo,
      criado_em: typedRow.criado_em,
      atualizado_em: typedRow.atualizado_em,
      responsavel_nome: rel?.nome ?? analystNameMap.get(typedRow.responsavel_id) ?? "Não atribuído",
    },
    obligations: (obligationsRes.data ?? []) as Obligation[],
    certificates: (certificatesRes.data ?? []) as Certificate[],
    documents: (documentsRes.data ?? []) as FiscalDocument[],
    auditEvents: auditRows.map((ev) => {
      const actorRel = Array.isArray(ev.actor) ? ev.actor[0] : ev.actor;
      return {
        id: ev.id,
        entidade: ev.entidade,
        entidade_id: ev.entidade_id,
        acao: ev.acao,
        ator: ev.ator,
        detalhes: ev.detalhes,
        criado_em: ev.criado_em,
        ator_nome: actorRel?.nome ?? (ev.ator ? analystNameMap.get(ev.ator) : undefined) ?? "Sistema",
      };
    }),
  };
}
