import type { Metadata } from "next";

import { TOOLS_HUB_PATH } from "../../lib/public-tools";
import { DEFAULT_SOCIAL_IMAGE, DEFAULT_SOCIAL_IMAGE_PATH, SITE_URL } from "../seo";

const toAbsoluteUrl = (path: string) => new URL(path, SITE_URL).toString();

/** Metadata shared by the public tools and their `/outils` page. */
export function buildToolMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: toAbsoluteUrl(path), type: "website", images: [DEFAULT_SOCIAL_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [DEFAULT_SOCIAL_IMAGE_PATH] },
  };
}

const TOOLS_CRUMB = { name: "Outils trail", path: TOOLS_HUB_PATH };

/** `BreadcrumbList` : Accueil, Outils trail, then the page when it is a tool. */
export function buildToolBreadcrumb(tool?: { name: string; path: string }) {
  const crumbs = [{ name: "Accueil", path: "/" }, TOOLS_CRUMB, ...(tool ? [tool] : [])];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: toAbsoluteUrl(crumb.path),
    })),
  };
}

/** `WebApplication` of a free tool, followed by its breadcrumb. */
export function buildToolStructuredData({ name, description, path }: { name: string; description: string; path: string }): object[] {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name,
      description,
      url: toAbsoluteUrl(path),
      applicationCategory: "SportsApplication",
      operatingSystem: "Web",
      inLanguage: "fr",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    },
    buildToolBreadcrumb({ name, path }),
  ];
}
