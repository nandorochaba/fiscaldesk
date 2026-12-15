import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompanyDetailTabs } from "@/features/companies/components/company-detail-tabs";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getCompanyDetail } from "@/services/companies";

export const metadata: Metadata = { title: "Detalhes da empresa" };

export default async function EmpresaDetailPage({
  params,
}: {
  params: { id: string };
}) {
  await requireAuthenticatedProfile("companies");
  const detail = await getCompanyDetail(params.id);

  if (!detail) {
    notFound();
  }

  return <CompanyDetailTabs detail={detail} />;
}
