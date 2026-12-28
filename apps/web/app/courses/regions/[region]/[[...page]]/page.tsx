import { notFound } from "next/navigation";

import { CatalogPage } from "../../../_components/CatalogPage";
import { buildLandingMetadata, loadLandingPage } from "../../../catalog-selection";

export const revalidate = 3600;
export const dynamicParams = true;

type PageProps = { params: { region: string; page?: string[] } };

export async function generateStaticParams() {
  return [];
}

const loadPage = ({ region, page }: PageProps["params"]) => loadLandingPage({ region }, page);

export async function generateMetadata({ params }: PageProps) {
  return buildLandingMetadata(await loadPage(params));
}

export default async function RegionLandingRoute({ params }: PageProps) {
  const landing = await loadPage(params);
  if (!landing) notFound();
  return <CatalogPage {...landing} />;
}
