import { renderSitemapIndexXml, xmlResponse } from "../../lib/public-sitemap";

export const dynamic = "force-static";

/** Sitemap index: the URL declared in robots.txt and submitted to Search Console. */
export function GET() {
  return xmlResponse(renderSitemapIndexXml());
}
