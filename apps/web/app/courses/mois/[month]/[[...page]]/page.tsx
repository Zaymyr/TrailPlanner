import { notFound } from "next/navigation";

import { CatalogPage } from "../../../_components/CatalogPage";
import { buildLandingMetadata, loadLandingPage } from "../../../catalog-selection";

export const revalidate = 3600;
export const dynamicParams = true;

type PageProps = { params: { month: string; page?: string[] } };

export async function generateStaticParams() {
  return [];
}

// Only formats still to come: a month page disappears once it has passed.
const loadPage = ({ month, page }: PageProps["params"]) => loadLandingPage({ mois: month }, page);

export async function generateMetadata({ params }: PageProps) {
  return buildLandingMetadata(await loadPage(params));
}

export default async function MonthLandingRoute({ params }: PageProps) {
  const landing = await loadPage(params);
  if (!landing) notFound();
  return <CatalogPage {...landing} />;
}
