import {
  getSitemapEntries,
  parseSitemapSection,
  renderSitemapXml,
  SITEMAP_SECTIONS,
  xmlResponse,
} from "../../../lib/public-sitemap";

// Same window as PUBLIC_RACES_REVALIDATE_SECONDS (a route segment config must be a literal here).
export const revalidate = 900;

export function generateStaticParams() {
  return SITEMAP_SECTIONS.map((section) => ({ section: `${section}.xml` }));
}

/** A failed catalogue read throws: ISR keeps the last good file instead of an empty one. */
export async function GET(_request: Request, { params }: { params: { section: string } }) {
  const section = parseSitemapSection(params.section);
  if (!section) return new Response("Not found", { status: 404 });
  return xmlResponse(renderSitemapXml(await getSitemapEntries(section)));
}
