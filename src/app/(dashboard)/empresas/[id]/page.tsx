import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompanyDetailTabs } from "@/features/companies/components/company-detail-tabs";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { uuidParamSchema } from "@/schemas/common";
import { getCompanyDetail } from "@/services/companies";

export const metadata: Metadata = { title: "Detalhes da empresa" };

export default async function EmpresaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAuthenticatedProfile("companies");
  const { id } = await params;

  if (!uuidParamSchema.safeParse(id).success) {
    notFound();
  }

  const detail = await getCompanyDetail(id);

  if (!detail) {
    notFound();
  }

  return <CompanyDetailTabs detail={detail} />;
}
