/**
 * Public carb calculator routes and the embeddable widget contract.
 *
 * The widget is a plain, crawlable link to the calculator plus a small script. The script
 * mounts the calculator iframe just above that link and never removes it: a link inside an
 * iframe belongs to the framed document, so only the host-page link passes authority.
 * Without the link the script has no mount point and the widget does not render.
 */

export const CARB_CALCULATOR_PATH = "/calculateur-glucides-trail";
export const CARB_CALCULATOR_RESULT_PATH = "/calculateur-glucides-trail/resultat";
export const CARB_CALCULATOR_EMBED_GUIDE_PATH = "/calculateur-glucides-trail/integrer";
export const CARB_CALCULATOR_EMBED_FRAME_PATH = "/embed/calculateur-glucides";
export const CARB_CALCULATOR_EMBED_SCRIPT_PATH = "/embed/calculateur-glucides.js";

/** `data-*` attribute the script looks for on the host-page link. */
export const CARB_CALCULATOR_WIDGET_ATTRIBUTE = "data-pace-yourself-widget";
export const CARB_CALCULATOR_WIDGET_NAME = "calculateur-glucides";

/** `postMessage` type the framed page uses to report its height to the script. */
export const CARB_CALCULATOR_RESIZE_MESSAGE = "pace-yourself:carb-calculator:resize";

export const CARB_CALCULATOR_WIDGET_LINK_TEXT = "Calculateur de glucides trail par Pace Yourself";

export type CarbCalculatorEmbedOptions = {
  /** Catalog brand whose products express the result (`data-marque`). */
  brand?: string | null;
  /** Product slugs chosen by the integrator, one per type at most (`data-produits`). */
  productSlugs?: string[];
};

const escapeAttribute = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function buildCarbCalculatorEmbedSnippet(siteUrl: string, options: CarbCalculatorEmbedOptions = {}): string {
  const origin = new URL(siteUrl).origin;
  const calculatorUrl = new URL(CARB_CALCULATOR_PATH, origin).toString();
  const scriptUrl = new URL(CARB_CALCULATOR_EMBED_SCRIPT_PATH, origin).toString();
  const brand = options.brand?.trim();
  const slugs = brand ? (options.productSlugs ?? []).filter(Boolean) : [];
  const attributes = [
    `href="${calculatorUrl}"`,
    `${CARB_CALCULATOR_WIDGET_ATTRIBUTE}="${CARB_CALCULATOR_WIDGET_NAME}"`,
    ...(brand ? [`data-marque="${escapeAttribute(brand)}"`] : []),
    ...(slugs.length > 0 ? [`data-produits="${escapeAttribute(slugs.join(","))}"`] : []),
  ];

  return [
    `<a ${attributes.join(" ")}>${CARB_CALCULATOR_WIDGET_LINK_TEXT}</a>`,
    `<script src="${scriptUrl}" async></script>`,
  ].join("\n");
}
