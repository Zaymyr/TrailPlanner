import { normalizeSearchText } from "../../../../components/ui/command-palette-filter";

/**
 * Stable DOM anchor of an organizer form field, derived from its visible label. The dashboard
 * field search (`field-search-index.ts`) targets fields by this anchor, so a field is findable as
 * soon as its wrapper carries `data-organizer-field={organizerFieldAnchor(label)}`.
 */
export const ORGANIZER_FIELD_ATTRIBUTE = "data-organizer-field";

export const organizerFieldAnchor = (label: string): string =>
  normalizeSearchText(label)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
