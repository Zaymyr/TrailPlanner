import pdfParse from "pdf-parse";

export const ORGANIZER_DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;
export const ORGANIZER_DOCUMENT_MAX_COUNT = 8;
export const ORGANIZER_DOCUMENT_MAX_PAGES = 100;

export const ORGANIZER_DOCUMENT_MEDIA_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export type OrganizerDocumentMediaType = (typeof ORGANIZER_DOCUMENT_MEDIA_TYPES)[number];

/**
 * An uploaded import document after local reading. A PDF with a text layer yields its text page by
 * page (cheap to send, and quotes can be checked against it); a scan or an image yields no text and
 * is handed to the model as the raw file (`status: "scanned"`).
 */
export type OrganizerDocumentSource = {
  sourceId: string;
  fileName: string;
  mediaType: OrganizerDocumentMediaType;
  sizeBytes: number;
  pageCount: number | null;
  text: string | null;
  pages: Array<{ page: number; text: string }>;
  status: "text" | "scanned" | "rejected";
  message: string | null;
  data: Buffer;
};

const SUPPORTED_MEDIA_TYPES = new Set<string>(ORGANIZER_DOCUMENT_MEDIA_TYPES);

/** A text layer thinner than this is a scan with a few stray characters, not a readable document. */
const MIN_TEXT_CHARACTERS = 200;
const MIN_TEXT_CHARACTERS_PER_PAGE = 60;

const renderPdfPageText = async (pageData: {
  pageNumber?: number;
  getTextContent: (options: { normalizeWhitespace: boolean; disableCombineTextItems: boolean }) => Promise<{
    items: Array<{ str?: string; transform?: number[] }>;
  }>;
}) => {
  const content = await pageData.getTextContent({ normalizeWhitespace: false, disableCombineTextItems: false });
  let lastY: number | undefined;
  let text = "";
  for (const item of content.items) {
    const currentY = item.transform?.[5];
    if (lastY === undefined || currentY === lastY) text += item.str ?? "";
    else text += `\n${item.str ?? ""}`;
    lastY = currentY;
  }
  return text;
};

type OrganizerDocumentFile = Pick<File, "name" | "size" | "type" | "arrayBuffer">;

export function validateOrganizerDocument(file: Pick<File, "size" | "type">): string | null {
  if (!SUPPORTED_MEDIA_TYPES.has(file.type)) return "Type de document non pris en charge.";
  if (file.size > ORGANIZER_DOCUMENT_MAX_BYTES) return "Le document dépasse la limite de 25 Mo.";
  return null;
}

export async function extractOrganizerDocument(file: OrganizerDocumentFile, sourceId: string): Promise<OrganizerDocumentSource> {
  const data = Buffer.from(await file.arrayBuffer());
  const base = {
    sourceId,
    fileName: file.name,
    mediaType: file.type as OrganizerDocumentMediaType,
    sizeBytes: data.byteLength,
    data,
  };

  if (file.type !== "application/pdf") {
    return { ...base, pageCount: 1, text: null, pages: [], status: "scanned", message: null };
  }

  try {
    const pages: Array<{ page: number; text: string }> = [];
    const parsed = await pdfParse(data, {
      max: ORGANIZER_DOCUMENT_MAX_PAGES,
      pagerender: async (pageData: Parameters<typeof renderPdfPageText>[0]) => {
        const text = await renderPdfPageText(pageData);
        pages.push({ page: pageData.pageNumber ?? pages.length + 1, text });
        return text;
      },
    });
    const normalizedPages = pages
      .map((entry) => ({ ...entry, text: entry.text.trim() }))
      .filter((entry) => entry.text.length > 0);
    const text = parsed.text.trim();
    const pageCount = parsed.numpages;
    const hasTextLayer = text.length >= MIN_TEXT_CHARACTERS &&
      text.length >= MIN_TEXT_CHARACTERS_PER_PAGE * Math.min(pageCount, ORGANIZER_DOCUMENT_MAX_PAGES);
    if (!hasTextLayer) {
      return { ...base, pageCount, text: null, pages: [], status: "scanned", message: null };
    }
    return {
      ...base,
      pageCount,
      text,
      pages: normalizedPages,
      status: "text",
      message: pageCount > ORGANIZER_DOCUMENT_MAX_PAGES
        ? `Seules les ${ORGANIZER_DOCUMENT_MAX_PAGES} premières pages ont été lues.`
        : null,
    };
  } catch {
    return { ...base, pageCount: null, text: null, pages: [], status: "rejected", message: "Impossible de lire ce PDF." };
  }
}
