/**
 * Splits organizer text into plain text and the links it contains (parking
 * maps, shuttle booking), so a link becomes an action instead of a raw URL.
 * Dependency-free: imported by client components.
 */
export function extractTextLinks(value: string): { text: string; links: string[] } {
  const links = value.match(/https?:\/\/[^\s·]+/g) ?? [];
  const text = links
    .reduce((current, link) => current.replace(link, ""), value)
    .replace(/(\s*·\s*){2,}/g, " · ")
    .replace(/^\s*·\s*|\s*·\s*$/g, "")
    .trim();
  return { text, links };
}
