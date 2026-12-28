import { notFound } from "next/navigation";

import { getDistanceLandingPage } from "../../../../../lib/race-discovery";
import { CatalogPage } from "../../../_components/CatalogPage";
import { buildLandingMetadata, loadLandingPage } from "../../../catalog-selection";

export const revalidate = 3600;
export const dynamicParams = true;

type PageProps = { params: { category: string; page?: string[] } };

export async function generateStaticParams() {
  return [];
}

const loadPage = ({ category, page }: PageProps["params"]) => loadLandingPage({ distance: getDistanceLandingPage(category)?.filter }, page);

export async function generateMetadata({ params }: PageProps) {
  return buildLandingMetadata(await loadPage(params));
}

export default async function DistanceLandingRoute({ params }: PageProps) {
  const landing = await loadPage(params);
  if (!landing) notFound();
  return <CatalogPage {...landing} />;
}
